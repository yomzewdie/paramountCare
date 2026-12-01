import { SELF, env, createExecutionContext } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import { ONBOARDING_FORMS, completedFormKey, parsePcsFormsActivation } from '@pcs/shared';
import app from '../src/index';
import { BASE, uniqueEmail, loginAsAdmin, registerVerifyAndLoginApplicant } from './helpers';
import {
  SYNTHETIC_FORM, makeHistoricalApplication, completePacketExceptReview, completeRemainingRequiredSteps, createTestSession, provisionLiveFormSources, signForm, submit, type TestSession,
} from './submissionFixtures';
import { seedApplication } from './clinicianFixtures';
import { adminApi, clinicianIdForEmail, loginAsSuperAdmin } from './workflowFixtures';

// PCS Forms is switched on per environment by the Worker (PCS_FORMS_ENABLED),
// never by the app; and a signed PDF that failed to store after submission
// is visible to Admin, blocks clearance, and is repairable without the
// applicant — once, without ever overwriting what was signed.
//
// The suites run with PCS Forms ON (vitest.config.mts). `off` below runs the
// very same app with it OFF, as a deployed environment does by default.

const FINGERNAIL = SYNTHETIC_FORM; // the one form active in the test environment
const PRODUCT_FORM = 'fingernail_policy';
const VERIFICATIONS = ['background_check', 'reference_verification', 'i9_verification', 'w4_verification'] as const;
type Session = TestSession & { status: string; completionPercent: number | null; features?: { pcsForms: { enabled: boolean; formIds: string[]; specialtyPackages?: boolean } } };

/** The app with PCS Forms switched off (the variable unset, as by default). */
async function off(path: string, init: RequestInit = {}): Promise<Response> {
  return app.fetch(new Request(`${BASE}${path}`, init), { ...env, PCS_FORMS_ENABLED: undefined }, createExecutionContext());
}
const bearer = (token: string) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });
const readJson = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;

async function everythingButForms(label: string) {
  const { accessToken, email } = await registerVerifyAndLoginApplicant(uniqueEmail(label));
  const created = await createTestSession(accessToken, 'general_rn');
  const session = await completeRemainingRequiredSteps(accessToken, { ...created, packetId: 'general_rn' }, { except: ['pcs_forms'] });
  await provisionLiveFormSources();
  return { accessToken, email, session };
}

const formRows = async (applicationId: string) =>
  (await env.DB.prepare(`SELECT COUNT(*) AS n FROM application_documents WHERE application_id = ? AND doc_type = 'form:synthetic_read_sign'`).bind(applicationId).first<{ n: number }>())?.n ?? 0;

describe('the PCS_FORMS_ENABLED setting', () => {
  it('is off unless exactly "true"; an allowlist only narrows the live forms', () => {
    const OFF = { enabled: false, formIds: [], specialtyPackages: false };
    for (const value of [undefined, null, '', 'false', '0', 'yes', 'enabled']) expect(parsePcsFormsActivation(value)).toEqual(OFF);
    // Every live general form; position/specialty packages only with their own switch.
    const GENERAL = [PRODUCT_FORM, 'jcaho_orientation_handbook', 'jcaho_guidelines_review', 'latex_allergy_assessment'];
    const on = (formIds: string[], specialtyPackages = false) => ({ enabled: true, formIds, specialtyPackages });
    expect(sorted(parsePcsFormsActivation('true'))).toEqual(on([...GENERAL].sort()));
    expect(sorted(parsePcsFormsActivation(' TRUE '))).toEqual(on([...GENERAL].sort()));
    expect(parsePcsFormsActivation('true', 'fingernail_policy, unknown')).toEqual(on([PRODUCT_FORM]));
    // Every live package form (the specialty Job Descriptions and Skills Checklists brought online).
    const PACKAGES = ONBOARDING_FORMS.filter((f) => f.live && !f.testOnly && f.appliesTo.specialties).map((f) => f.id);
    expect(PACKAGES).toEqual(expect.arrayContaining(['job_description_icu', 'skills_checklist_icu', 'job_description_cna', 'skills_checklist_rrt']));
    expect(sorted(parsePcsFormsActivation('true', null, { specialtyEnabledVar: 'true' }))).toEqual(on([...GENERAL, ...PACKAGES].sort(), true));
    // Allowlisting a package form does nothing while packages are off.
    expect(parsePcsFormsActivation('true', 'skills_checklist_icu')).toEqual(on([]));
    expect(parsePcsFormsActivation('true', 'skills_checklist_icu', { specialtyEnabledVar: 'false' })).toEqual(on([]));
    // The synthetic test form is never active unless the caller is the test environment.
    expect(parsePcsFormsActivation('true', 'synthetic_read_sign')).toEqual(on([]));
    expect(parsePcsFormsActivation('true', 'synthetic_read_sign', { includeTestForms: true })).toEqual(on([FINGERNAIL]));
    // A form that isn't live can't be switched on by configuration (TB awaits PCS clarification).
    expect(parsePcsFormsActivation('true', 'tb_questionnaire')).toEqual(on([]));
  });
});

const sorted = (a: { enabled: boolean; formIds: readonly string[]; specialtyPackages: boolean }) => ({ ...a, formIds: [...a.formIds].sort() });

describe('with PCS Forms off (the default)', () => {
  it('nothing about PCS Forms is required or offered, and an applicant — on any app build — submits without it', async () => {
    const { accessToken, session } = await everythingButForms('pcs-off-submit');
    const mine = await readJson<Session>(off(`/api/sessions/${session.sessionId}`, { headers: bearer(accessToken) }));
    expect(mine.features?.pcsForms).toEqual({ enabled: false, formIds: [], specialtyPackages: false });
    expect(mine.completionPercent).toBe(100);
    expect(await readJson<{ enabled: boolean; forms: unknown[] }>(off(`/api/sessions/${session.sessionId}/forms`, { headers: bearer(accessToken) })))
      .toMatchObject({ enabled: false, forms: [] });
    for (const path of [`forms/${FINGERNAIL}/viewer`, `forms/${FINGERNAIL}/source`]) {
      expect((await off(`/api/sessions/${session.sessionId}/${path}`, { headers: bearer(accessToken) })).status).toBe(404);
    }
    const sign = await off(`/api/sessions/${session.sessionId}/forms/${FINGERNAIL}/signature`, {
      method: 'PUT', headers: bearer(accessToken), body: JSON.stringify({ revision: session.revision, sourceVersion: 1, acknowledged: true, typedSignature: 'Jane Doe' }),
    });
    expect(sign.status).toBe(404);

    // An older build's save: full step states without pcs_forms, no signatures.
    const saved = await off(`/api/sessions/${session.sessionId}`, {
      method: 'PATCH', headers: bearer(accessToken), body: JSON.stringify({ revision: session.revision, stepStates: session.stepStates, formData: session.formData }),
    });
    expect(saved.status).toBe(200);
    const { revision } = await readJson<Session>(saved);
    const submitted = await off(`/api/sessions/${session.sessionId}/submit`, { method: 'POST', headers: bearer(accessToken), body: JSON.stringify({ revision }) });
    expect(submitted.status).toBe(201);
    const { applicationId } = await readJson<{ applicationId: string }>(submitted);
    expect(await formRows(applicationId)).toBe(0);
    // Nothing is reported missing for it, either.
    const cookie = await loginAsAdmin();
    const detail = await readJson<{ missingArtifacts: unknown[] }>(off(`/api/admin/application/${applicationId}`, { headers: { cookie } }));
    expect(detail.missingArtifacts).toEqual([]);
  });

  it('a signed PDF already stored stays in Admin, viewable', async () => {
    const { accessToken } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-off-admin'));
    const session = await completePacketExceptReview(accessToken, 'icu_rn');
    const { applicationId } = await readJson<{ applicationId: string }>(submit(accessToken, session.sessionId, session.revision));
    const cookie = await loginAsAdmin();
    const detail = await readJson<{ documents: { id: number; completedForm: { formId: string } | null }[] }>(off(`/api/admin/application/${applicationId}`, { headers: { cookie } }));
    const doc = detail.documents.find((d) => d.completedForm?.formId === FINGERNAIL);
    expect(doc).toBeDefined();
    const preview = await off(`/api/admin/application/${applicationId}/documents/${doc?.id}/preview`, { headers: { cookie } });
    expect(preview.status).toBe(200);
    await preview.arrayBuffer();
  });
});

describe('switching PCS Forms off and on again', () => {
  it('keeps every signature: off hides the step without touching it, on resumes exactly where the applicant was', async () => {
    const { accessToken, session } = await everythingButForms('pcs-toggle');
    const signed = await readJson<Session>(signForm(accessToken, session, FINGERNAIL));
    expect(signed.stepStates.pcs_forms).toBe('completed');

    // Off: the step isn't part of the application, but nothing is removed — even through an unrelated save.
    const hidden = await readJson<Session>(off(`/api/sessions/${session.sessionId}`, { headers: bearer(accessToken) }));
    expect(hidden.features?.pcsForms.enabled).toBe(false);
    const saved = await readJson<Session>(off(`/api/sessions/${session.sessionId}`, {
      method: 'PATCH', headers: bearer(accessToken), body: JSON.stringify({ revision: hidden.revision, stepStates: { ...hidden.stepStates, pcs_forms: 'not_started' }, formData: { ...hidden.formData, pcsForms: {} } }),
    }));
    expect(saved.stepStates.pcs_forms).toBe('completed');
    expect((saved.formData.pcsForms as Record<string, unknown>)[FINGERNAIL]).toEqual((signed.formData.pcsForms as Record<string, unknown>)[FINGERNAIL]);

    // On again: still signed, still complete, and it submits with its signed PDF.
    const list = await readJson<{ forms: { id: string; status: string }[] }>(SELF.fetch(`${BASE}/api/sessions/${session.sessionId}/forms`, { headers: bearer(accessToken) }));
    expect(list.forms).toEqual([expect.objectContaining({ id: FINGERNAIL, status: 'signed' })]);
    const res = await submit(accessToken, session.sessionId, saved.revision);
    expect(res.status).toBe(201);
    expect(await formRows((await readJson<{ applicationId: string }>(res)).applicationId)).toBe(1);
  });
});

describe('a signed PDF that failed to store after submission', () => {
  /** Submits, then removes the stored signed form as if its storage had failed (no object, no record). */
  async function submittedMissingForm(label: string) {
    const { accessToken, email } = await registerVerifyAndLoginApplicant(uniqueEmail(label));
    const session = await completePacketExceptReview(accessToken, 'icu_rn');
    const { applicationId } = await readJson<{ applicationId: string }>(submit(accessToken, session.sessionId, session.revision));
    await env.UPLOADS_BUCKET.delete(completedFormKey(applicationId, FINGERNAIL, 2, 1));
    await env.DB.prepare(`DELETE FROM application_documents WHERE application_id = ? AND doc_type = 'form:synthetic_read_sign'`).bind(applicationId).run();
    return { accessToken, email, applicationId };
  }

  it('is shown to Admin, blocks clearance (no override), and is repaired by Admin once — never duplicated or overwritten', async () => {
    const { email, applicationId } = await submittedMissingForm('pcs-missing');
    const cookie = await loginAsAdmin();
    const detail = await readJson<{ missingArtifacts: { key: string; label: string }[] }>(SELF.fetch(`${BASE}/api/admin/application/${applicationId}`, { headers: { cookie } }));
    expect(detail.missingArtifacts).toEqual([{ key: 'pcs_form:synthetic_read_sign', label: 'Signed Synthetic Read + Sign Test Form (version 2)' }]);

    // Everything else ready: clearance still waits for the signed form, and a super admin can't override it.
    const clinicianId = await clinicianIdForEmail(email);
    const api = adminApi(cookie);
    let workflow = await api.ok(api.get(`/${clinicianId}`));
    for (const req of workflow.documentReviews.requirements.filter((r) => r.required)) {
      workflow = await api.ok(api.put(`/${clinicianId}/document-reviews/${req.requirement}`, { status: 'accepted', expectedUpdatedAt: req.updatedAt }));
    }
    for (const kind of VERIFICATIONS) workflow = await api.ok(api.put(`/${clinicianId}/verifications/${kind}`, { status: 'complete' }));
    expect(workflow.clearance.ready).toBe(false);
    expect(workflow.clearance.checklist.find((i) => i.key === 'signed_forms')).toMatchObject({ met: false, detail: ['Signed Synthetic Read + Sign Test Form (version 2)'] });
    const superApi = adminApi(await loginAsSuperAdmin());
    const refused = await superApi.post(`/${clinicianId}/clearance`, { override: true, reason: 'Testing' });
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as { error: string }).error).toMatch(/signed forms generated is required, and can't be overridden/);

    // Admin repairs it — the applicant never came back.
    const repaired = await readJson<{ result: string; missingArtifacts: unknown[] }>(SELF.fetch(`${BASE}/api/admin/application/${applicationId}/artifacts/repair`, { method: 'POST', headers: { cookie } }));
    expect(repaired).toMatchObject({ result: 'repaired', missingArtifacts: [] });
    expect(await formRows(applicationId)).toBe(1);
    const stored = await env.UPLOADS_BUCKET.get(completedFormKey(applicationId, FINGERNAIL, 2, 1));
    if (!stored) throw new Error('signed PDF not stored');
    const bytes = new Uint8Array(await stored.arrayBuffer());

    // Again: nothing to do, nothing duplicated, nothing overwritten.
    expect(await readJson<{ result: string }>(SELF.fetch(`${BASE}/api/admin/application/${applicationId}/artifacts/repair`, { method: 'POST', headers: { cookie } })))
      .toMatchObject({ result: 'unchanged' });
    expect(await formRows(applicationId)).toBe(1);
    const again = await env.UPLOADS_BUCKET.get(completedFormKey(applicationId, FINGERNAIL, 2, 1));
    if (!again) throw new Error('signed PDF vanished');
    expect(Array.from(new Uint8Array(await again.arrayBuffer()))).toEqual(Array.from(bytes));

    workflow = await api.ok(api.get(`/${clinicianId}`));
    expect(workflow.clearance.checklist.find((i) => i.key === 'signed_forms')?.met).toBe(true);
    expect(workflow.clearance.ready).toBe(true);
  });

  it('an applicant retry repairs it the same way; a repair that still fails is reported, not hidden', async () => {
    const { accessToken, applicationId } = await submittedMissingForm('pcs-missing-retry');
    const cookie = await loginAsAdmin();
    // The source is unavailable: the repair can't run yet, and says so.
    const sourceKey = 'forms/sources/synthetic_read_sign/v2.pdf';
    await env.UPLOADS_BUCKET.delete(sourceKey);
    const failed = await SELF.fetch(`${BASE}/api/admin/application/${applicationId}/artifacts/repair`, { method: 'POST', headers: { cookie } });
    expect(failed.status).toBe(502);
    expect((await readJson<{ missingArtifacts: { key: string }[] }>(failed)).missingArtifacts.map((m) => m.key)).toEqual(['pcs_form:synthetic_read_sign']);

    await provisionLiveFormSources();
    const session = await env.DB.prepare('SELECT session_id, revision FROM onboarding_sessions WHERE application_id = ?').bind(applicationId).first<{ session_id: string; revision: number }>();
    expect((await submit(accessToken, session?.session_id ?? '', session?.revision ?? 0)).status).toBe(200);
    expect(await formRows(applicationId)).toBe(1);
  });

  it('the same visibility and repair cover the signed I-9 and W-4', async () => {
    const { accessToken } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-missing-i9'));
    const session = await completePacketExceptReview(accessToken, 'icu_rn');
    const { applicationId } = await readJson<{ applicationId: string }>(submit(accessToken, session.sessionId, session.revision));
    await env.UPLOADS_BUCKET.delete(`i9/${applicationId}/i9-section1-signed.pdf`);
    await env.DB.prepare('DELETE FROM application_documents WHERE application_id = ? AND object_key = ?').bind(applicationId, `i9/${applicationId}/i9-section1-signed.pdf`).run();
    const cookie = await loginAsAdmin();
    expect((await readJson<{ missingArtifacts: { key: string }[] }>(SELF.fetch(`${BASE}/api/admin/application/${applicationId}`, { headers: { cookie } }))).missingArtifacts)
      .toEqual([{ key: 'i9', label: 'Signed I-9 (Section 1)' }]);
    expect(await readJson<{ result: string; missingArtifacts: unknown[] }>(SELF.fetch(`${BASE}/api/admin/application/${applicationId}/artifacts/repair`, { method: 'POST', headers: { cookie } })))
      .toMatchObject({ result: 'repaired', missingArtifacts: [] });
  });

  it('repair is staff-only; an unknown application is not found; a historical web application has nothing to generate', async () => {
    const cookie = await loginAsAdmin();
    const { accessToken } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-repair-authz'));
    const url = (id: string) => `${BASE}/api/admin/application/${id}/artifacts/repair`;
    expect((await SELF.fetch(url('PCS-NOPE'), { method: 'POST' })).status).toBe(401);
    expect((await SELF.fetch(url('PCS-NOPE'), { method: 'POST', headers: bearer(accessToken) })).status).toBe(403);
    expect((await SELF.fetch(url('PCS-NOPE'), { method: 'POST', headers: { cookie } })).status).toBe(404);
    const legacy = await seedApplication({ firstName: 'Old', lastName: 'Web', email: uniqueEmail('legacy'), submittedAt: '2025-06-01T12:00:00.000Z' });
    expect((await SELF.fetch(url(legacy), { method: 'POST', headers: { cookie } })).status).toBe(409);
    expect((await readJson<{ missingArtifacts: unknown[] }>(SELF.fetch(`${BASE}/api/admin/application/${legacy}`, { headers: { cookie } }))).missingArtifacts).toEqual([]);
  });

  it('an application submitted before PCS Forms existed is never reported missing a signed form', async () => {
    const { accessToken } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-historical-artifacts'));
    const session = await completePacketExceptReview(accessToken, 'icu_rn');
    const { applicationId } = await readJson<{ applicationId: string }>(submit(accessToken, session.sessionId, session.revision));
    await makeHistoricalApplication(applicationId);
    const cookie = await loginAsAdmin();
    expect((await readJson<{ missingArtifacts: unknown[] }>(SELF.fetch(`${BASE}/api/admin/application/${applicationId}`, { headers: { cookie } }))).missingArtifacts).toEqual([]);
  });
});
