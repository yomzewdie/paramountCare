import { SELF, env } from 'cloudflare:test';
import { describe, it, expect, beforeAll } from 'vitest';
import {
  ONBOARDING_FORMS, POSITION_OPTIONS, SPECIALTY_CODES_BY_POSITION, assignOnboardingForms, completedFormKey, formSourceKey,
  getOnboardingForm, parseCompletedFormKey, type OnboardingFormDefinition,
} from '@pcs/shared';
import { BASE, loginAsAdmin, registerVerifyAndLoginApplicant, uniqueEmail } from './helpers';
import { SYNTHETIC_FORM, createTestSession, patch, syntheticFormBytes, submittedSession, type TestSession } from './submissionFixtures';
import { employmentApplication } from './clinicianFixtures';
import { renderCompletedForm } from '../src/services/formPdf';
import { formLayout } from '../src/services/formLayouts';
import { persistCompletedForm, nextCompletedFormRevision } from '../src/services/completedForms';
import { sha256Hex } from '../src/services/formSources';

// PCS onboarding forms foundation: the versioned registry, assignment,
// private source access, write-once completed forms and their Admin record.

const form = (id: string): OnboardingFormDefinition => {
  const f = getOnboardingForm(id);
  if (!f) throw new Error(`no form ${id}`);
  return f;
};
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('the form registry', () => {
  it('covers every source once: 48 unique PDFs, ids unique, duplicates are byte-identical copies listed on one form', () => {
    const ids = ONBOARDING_FORMS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    // The PCS documents (the synthetic test form is not one).
    const sources = ONBOARDING_FORMS.filter((f) => !f.testOnly).flatMap((f) => (f.source ? [f.source] : []));
    expect(sources).toHaveLength(48);
    expect(new Set(sources.map((s) => s.sha256)).size).toBe(48);
    expect(sources.reduce((n, s) => n + 1 + s.duplicates.length, 0)).toBe(54);
    for (const s of sources) {
      expect(s.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(s.version).toBe(1);
    }
    expect(ONBOARDING_FORMS.filter((f) => f.testOnly).map((f) => f.id)).toEqual(['synthetic_read_sign', 'synthetic_questionnaire', 'synthetic_skills_checklist', 'synthetic_rich_checklist']);
  });

  it('every package names real positions, and specialties each position can actually choose', () => {
    const positions = POSITION_OPTIONS.map((o) => o.value);
    for (const f of ONBOARDING_FORMS) {
      if (f.appliesTo.positions === 'all') { expect(f.appliesTo.specialties).toBeUndefined(); continue; }
      for (const p of f.appliesTo.positions) {
        expect(positions).toContain(p);
        for (const s of f.appliesTo.specialties ?? []) expect(SPECIALTY_CODES_BY_POSITION[p]).toContain(s);
      }
    }
  });

  it('existing features keep their own artifact; Social Security Card is named as such and has no generated wrapper', () => {
    expect(form('i9')).toMatchObject({ type: 'EXISTING_FEATURE', existingArtifact: 'generated', source: null });
    expect(form('w4')).toMatchObject({ existingArtifact: 'generated' });
    expect(form('social_security_card')).toMatchObject({ title: 'Social Security Card', existingArtifact: 'upload', source: null });
    expect(form('drivers_license').existingArtifact).toBe('upload');
    expect(form('direct_deposit').existingArtifact).toBe('missing_source');
  });

  it('source keys are versioned; completed keys are per application, form, version and revision', () => {
    expect(formSourceKey(form('fingernail_policy'))).toBe('forms/sources/fingernail_policy/v1.pdf');
    expect(formSourceKey(form('i9'))).toBeNull();
    const key = completedFormKey('PCS-1', 'fingernail_policy', 1, 2);
    expect(key).toBe('forms/completed/PCS-1/fingernail_policy/v1/r2.pdf');
    expect(parseCompletedFormKey('PCS-1', key)).toEqual({ formId: 'fingernail_policy', sourceVersion: 1, revision: 2 });
  });

  it('a completed key is read back only for this application and a registered form', () => {
    expect(parseCompletedFormKey('PCS-2', 'forms/completed/PCS-1/fingernail_policy/v1/r1.pdf')).toBeNull();
    expect(parseCompletedFormKey('PCS-1', 'forms/completed/PCS-1/not_a_form/v1/r1.pdf')).toBeNull();
    expect(parseCompletedFormKey('PCS-1', 'forms/completed/PCS-1/../PCS-2/fingernail_policy/v1/r1.pdf')).toBeNull();
    expect(parseCompletedFormKey('PCS-1', 'forms/completed/PCS-1/fingernail_policy/v0/r1.pdf')).toBeNull();
    expect(() => completedFormKey('PCS-1', '../x', 1, 1)).toThrow();
  });
});

describe('assignment', () => {
  const ids = (position: string, specialties: string[]) => assignOnboardingForms({ positionApplied: position, specialtyPreference: specialties });
  const packageIds = (a: ReturnType<typeof ids>) => a.forms.filter((f) => f.category === 'job_description' || f.category === 'skills_checklist').map((f) => f.id);

  it('RN + ICU: the general forms plus the ICU Job Description and Skills Checklist', () => {
    const a = ids('RN', ['icu']);
    expect(packageIds(a)).toEqual(['job_description_icu', 'skills_checklist_icu']);
    expect(a.forms.map((f) => f.id)).toEqual(expect.arrayContaining(['pcs_application', 'fingernail_policy', 'tb_questionnaire', 'i9', 'w4']));
    expect(a.specialties).toEqual(['icu']);
  });

  it('general forms are never duplicated per specialty', () => {
    const a = ids('RN', ['med_surg']);
    expect(a.forms.filter((f) => f.id === 'fingernail_policy')).toHaveLength(1);
    expect(packageIds(a)).toEqual(['job_description_med_surg', 'skills_checklist_med_surg']);
    // The same specialty for an LVN: the RN-worded forms are held for LVN, so nothing is assigned (the package is reported unavailable — specialtyPackageCoverage).
    const lvn = ids('LVN', ['med_surg']);
    expect(packageIds(lvn)).toEqual([]);
    expect(lvn.missingSources).toEqual({});
  });

  it('several specialties: every selected specialty\'s catalogued package, general forms once', () => {
    const a = ids('RN', ['med_surg', 'icu', 'er']);
    expect(a.specialties).toEqual(['med_surg', 'icu', 'er']);
    expect(packageIds(a).sort()).toEqual(['job_description_er', 'job_description_icu', 'job_description_med_surg', 'skills_checklist_er', 'skills_checklist_icu', 'skills_checklist_med_surg']);
    expect(a.forms.filter((f) => f.id === 'fingernail_policy')).toHaveLength(1);
  });

  it('a CNA always gets the CNA package; a specialty with no source reports what is missing', () => {
    expect(packageIds(ids('CNA', []))).toEqual(['job_description_cna', 'skills_checklist_cna']);
    expect(ids('Tech', ['ct_tech']).missingSources).toEqual({ ct_tech: ['job_description'] });
    expect(ids('RN', ['sds']).missingSources).toEqual({ sds: ['job_description', 'skills_checklist'] });
  });

  it('a specialty selection kept from another position is not active', () => {
    expect(packageIds(ids('Tech', ['icu']))).toEqual([]);
  });
});

describe('applicant access to assigned forms', () => {
  let token: string;
  let session: TestSession;
  beforeAll(async () => {
    ({ accessToken: token } = await registerVerifyAndLoginApplicant(uniqueEmail('forms-applicant')));
    session = await createTestSession(token, 'general_rn');
    const res = await patch(token, session.sessionId, session.revision, { formData: { employmentApplication: employmentApplication('RN', ['icu']) } });
    expect(res.status).toBe(200);
    session = (await res.json()) as TestSession;
  });
  const source = (t: string, sessionId: string, formId: string) => SELF.fetch(`${BASE}/api/sessions/${sessionId}/forms/${formId}/source`, { headers: auth(t) });

  it('lists only the LIVE assigned forms, with version, status and exact wording — never a storage key', async () => {
    const res = await SELF.fetch(`${BASE}/api/sessions/${session.sessionId}/forms`, { headers: auth(token) });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toMatch(/forms\/sources|forms\/completed|sha256/);
    const body = JSON.parse(text) as { specialtyPackages: unknown[]; unavailableSpecialtiesNotice: string | null; forms: { id: string; status: string; acknowledgement: string; source: { version: number } | null }[] };
    // Specialty packages are switched off here: no coverage, no notice.
    expect(body.specialtyPackages).toEqual([]);
    expect(body.unavailableSpecialtiesNotice).toBeNull();
    // The ICU Job Description and Skills Checklist are assigned but not live yet: never shown.
    expect(body.forms.map((f) => f.id)).toEqual([SYNTHETIC_FORM]);
    expect(body.forms[0]).toMatchObject({ status: 'not_started', source: { version: 2 } });
    expect(body.forms[0].acknowledgement).toBe('I have read and understand this synthetic test form.');
  });

  it('serves an assigned source privately once it is in storage, and only the registered bytes', async () => {
    const key = formSourceKey(form(SYNTHETIC_FORM));
    if (!key) throw new Error('no key');
    await env.UPLOADS_BUCKET.delete(key);
    expect((await source(token, session.sessionId, SYNTHETIC_FORM)).status).toBe(503);

    await env.UPLOADS_BUCKET.put(key, syntheticFormBytes(), { httpMetadata: { contentType: 'application/pdf' } });
    const res = await source(token, session.sessionId, SYNTHETIC_FORM);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('content-disposition')).toMatch(/^inline/);
    expect(await sha256Hex(new Uint8Array(await res.arrayBuffer()))).toBe(form(SYNTHETIC_FORM).source?.sha256);
  });

  it('a source replaced in place under the same version is refused, never served', async () => {
    const key = formSourceKey(form(SYNTHETIC_FORM));
    if (!key) throw new Error('no key');
    const tampered = syntheticFormBytes();
    tampered[tampered.length - 10] ^= 0xff;
    await env.UPLOADS_BUCKET.put(key, tampered);
    expect((await source(token, session.sessionId, SYNTHETIC_FORM)).status).toBe(503);
    await env.UPLOADS_BUCKET.put(key, syntheticFormBytes());
  });

  it('an unassigned or not-yet-live form, an unknown id, or a feature without a source is not found', async () => {
    // job_description_icu is assigned to this applicant but not live: not served either.
    for (const formId of ['job_description_er', 'skills_checklist_cna', 'job_description_icu', 'not_a_form', '..%2F..%2Fforms', 'i9']) {
      expect((await source(token, session.sessionId, formId)).status).toBe(404);
    }
  });

  it("another applicant's session is not found; no sign-in is 401; an admin is refused as not an applicant", async () => {
    const { accessToken: other } = await registerVerifyAndLoginApplicant(uniqueEmail('forms-other'));
    expect((await source(other, session.sessionId, SYNTHETIC_FORM)).status).toBe(404);
    expect((await SELF.fetch(`${BASE}/api/sessions/${session.sessionId}/forms`, { headers: auth(other) })).status).toBe(404);
    expect((await SELF.fetch(`${BASE}/api/sessions/${session.sessionId}/forms/synthetic_read_sign/source`)).status).toBe(401);
    const cookie = await loginAsAdmin();
    expect((await SELF.fetch(`${BASE}/api/sessions/${session.sessionId}/forms`, { headers: { cookie } })).status).toBe(403);
  });
});

describe('completed forms: write-once storage and the Admin record', () => {
  let applicationId: string;
  let otherApplicationId: string;
  let cookie: string;
  const activeForm = form(SYNTHETIC_FORM);
  const layout = formLayout(SYNTHETIC_FORM, 2);

  async function render(name: string) {
    if (!layout) throw new Error('no layout');
    return renderCompletedForm(syntheticFormBytes(), layout, {
      values: { applicantName: name, signedDate: '11/30/2026' },
      signature: { typedName: name },
      certification: { applicantName: name, signedAt: 'Nov 30, 2026', formTitle: activeForm.title, sourceVersion: 2, sourceSha256: activeForm.source?.sha256 ?? '' },
    });
  }

  beforeAll(async () => {
    cookie = await loginAsAdmin();
    const a = await registerVerifyAndLoginApplicant(uniqueEmail('forms-completed'));
    applicationId = (await submittedSession(a.accessToken)).applicationId;
    const b = await registerVerifyAndLoginApplicant(uniqueEmail('forms-completed-other'));
    otherApplicationId = (await submittedSession(b.accessToken)).applicationId;
  });

  it('submission recorded revision 1; a retry never overwrites it; a later revision supersedes it and both stay on record — by name and version, never the key', async () => {
    // The signed form was generated at submission.
    expect(await nextCompletedFormRevision(env.DB, applicationId, activeForm)).toBe(2);
    const r1 = await env.UPLOADS_BUCKET.get(completedFormKey(applicationId, SYNTHETIC_FORM, 2, 1));
    if (!r1) throw new Error('revision 1 missing from storage');
    const signedHash = await sha256Hex(new Uint8Array(await r1.arrayBuffer()));
    expect(await persistCompletedForm(env, { applicationId, form: activeForm, sourceVersion: 2, revision: 1, pdfBytes: await render('Someone Else'), now: '2026-11-30T21:00:00.000Z' }))
      .toMatchObject({ ok: true, created: false });
    const after = await env.UPLOADS_BUCKET.get(completedFormKey(applicationId, SYNTHETIC_FORM, 2, 1));
    if (!after) throw new Error('revision 1 vanished');
    expect(await sha256Hex(new Uint8Array(await after.arrayBuffer()))).toBe(signedHash);

    expect(await persistCompletedForm(env, { applicationId, form: activeForm, sourceVersion: 2, revision: 2, pdfBytes: await render('Jane Applicant'), now: '2026-12-01T20:00:00.000Z' }))
      .toMatchObject({ ok: true, created: true });

    const res = await SELF.fetch(`${BASE}/api/admin/application/${applicationId}`, { headers: { cookie } });
    const text = await res.text();
    expect(text).not.toContain('forms/completed');
    const detail = JSON.parse(text) as { documents: { id: number; supersededAt: string | null; completedForm: { formId: string; title: string; sourceVersion: number; revision: number } | null }[] };
    const completed = detail.documents.filter((d) => d.completedForm);
    expect(completed.map((d) => [d.completedForm?.revision, d.supersededAt !== null])).toEqual([[1, true], [2, false]]);
    expect(completed[0].completedForm).toMatchObject({ formId: SYNTHETIC_FORM, title: 'Synthetic Read + Sign Test Form', sourceVersion: 2 });
    const preview = await SELF.fetch(`${BASE}/api/admin/application/${applicationId}/documents/${completed[0].id}/preview`, { headers: { cookie } });
    expect(preview.status).toBe(200);
    expect(preview.headers.get('content-type')).toBe('application/pdf');
    // Read to the end: an unread R2-backed body would outlive the test's isolated storage.
    expect((await preview.arrayBuffer()).byteLength).toBeGreaterThan(1000);
    // Not reachable through another application.
    const elsewhere = await SELF.fetch(`${BASE}/api/admin/application/${otherApplicationId}/documents/${completed[0].id}/preview`, { headers: { cookie } });
    expect(elsewhere.status).toBe(404);
    await elsewhere.arrayBuffer();
  });

  it("another application's detail lists only its own signed form", async () => {
    const own = (await (await SELF.fetch(`${BASE}/api/admin/application/${applicationId}`, { headers: { cookie } })).json()) as { documents: { id: number; completedForm: unknown }[] };
    const other = (await (await SELF.fetch(`${BASE}/api/admin/application/${otherApplicationId}`, { headers: { cookie } })).json()) as { documents: { id: number; completedForm: unknown }[] };
    const ownIds = own.documents.filter((d) => d.completedForm).map((d) => d.id);
    const otherForms = other.documents.filter((d) => d.completedForm);
    expect(otherForms).toHaveLength(1);
    expect(ownIds).not.toContain(otherForms[0].id);
  });

  it('the registry is staff-only and carries no storage keys', async () => {
    const res = await SELF.fetch(`${BASE}/api/admin/forms`, { headers: { cookie } });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toMatch(/forms\/sources\/|forms\/completed\//);
    expect((JSON.parse(text) as { forms: unknown[] }).forms).toHaveLength(ONBOARDING_FORMS.length);
    expect((await SELF.fetch(`${BASE}/api/admin/forms`)).status).toBe(401);
    const { accessToken } = await registerVerifyAndLoginApplicant(uniqueEmail('forms-registry'));
    expect((await SELF.fetch(`${BASE}/api/admin/forms`, { headers: auth(accessToken) })).status).toBe(403);
  });
});
