import { SELF, env, createExecutionContext } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import { completedFormKey, formSourceKey, getOnboardingForm } from '@pcs/shared';
import app from '../src/index';
import { BASE, uniqueEmail, loginAsAdmin, registerVerifyAndLoginApplicant } from './helpers';
import {
  SYNTHETIC_FORM, completePacketExceptReview, makeHistoricalApplication, provisionLiveFormSources, syntheticFormBytes,
} from './submissionFixtures';
import { adminApi, clinicianIdForEmail } from './workflowFixtures';
import { putOnce } from '../src/services/writeOnce';

// Recovery of signed PDFs is decided by what each application was required to
// carry WHEN IT WAS SUBMITTED (the record frozen in its snapshot), on the
// exact source version signed — never by today's registry, active forms or
// PCS Forms switch — and a historical application is never newly blocked.

const VERIFICATIONS = ['background_check', 'reference_verification', 'i9_verification', 'w4_verification'] as const;
const form = getOnboardingForm(SYNTHETIC_FORM);
const V1_SHA = form?.previousSources?.find((s) => s.version === 1)?.sha256 ?? '';
const V2_SHA = form?.source?.sha256 ?? '';

type Detail = { missingArtifacts: { key: string; label: string; problem?: string }[]; recoverableArtifacts: { key: string; label: string }[]; artifactRequirementsRecorded: boolean; documents: { id: number; completedForm: { formId: string; sourceVersion: number } | null }[] };
type Repair = { result?: string; error?: string; outcomes: { key: string; status: string; problem?: string }[]; missingArtifacts: { key: string }[]; recoverableArtifacts: { key: string }[] };

type Fetcher = (path: string, init?: RequestInit) => Response | Promise<Response>;

/** The app with different environment settings (e.g. PCS Forms off). */
const withEnv = (vars: Record<string, string | undefined>): Fetcher => (path: string, init: RequestInit = {}) =>
  app.fetch(new Request(`${BASE}${path}`, init), { ...env, ...vars }, createExecutionContext());
const off = withEnv({ PCS_FORMS_ENABLED: undefined });
const on: Fetcher = (path: string, init: RequestInit = {}) => SELF.fetch(`${BASE}${path}`, init);
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;

async function submitted(label: string, fetcher: Fetcher = on) {
  const { accessToken, email } = await registerVerifyAndLoginApplicant(uniqueEmail(label));
  const session = await completePacketExceptReview(accessToken, 'icu_rn');
  const res = await fetcher(`/api/sessions/${session.sessionId}/submit`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: session.revision }) });
  expect(res.status).toBe(201);
  const { applicationId } = await json<{ applicationId: string }>(res);
  return { accessToken, email, applicationId };
}

async function snapshotOf(applicationId: string): Promise<Record<string, unknown>> {
  const row = await env.DB.prepare('SELECT payload_json FROM applications WHERE application_id = ?').bind(applicationId).first<{ payload_json: string }>();
  return JSON.parse(row?.payload_json ?? '{}');
}

/** Removes a stored signed form as if its storage had failed after submission (no object, no record). */
async function loseCompletedForm(applicationId: string, version: number) {
  await env.UPLOADS_BUCKET.delete(completedFormKey(applicationId, SYNTHETIC_FORM, version, 1));
  await env.DB.prepare(`DELETE FROM application_documents WHERE application_id = ? AND doc_type = 'form:synthetic_read_sign'`).bind(applicationId).run();
}

/** Rewrites the application as one signed on version 1 of the form (version 2 being current now) — signature and record alike. */
async function signedOnVersion1(applicationId: string) {
  const snapshot = await snapshotOf(applicationId);
  const pcsForms = snapshot.pcsForms as Record<string, Record<string, unknown>>;
  pcsForms[SYNTHETIC_FORM] = { ...pcsForms[SYNTHETIC_FORM], sourceVersion: 1, sourceSha256: V1_SHA };
  const record = snapshot.submissionRecord as { requiredArtifacts: Record<string, unknown>[] };
  record.requiredArtifacts = record.requiredArtifacts.map((a) => (a.kind === 'pcs_form' ? { ...a, sourceVersion: 1, sourceSha256: V1_SHA } : a));
  await env.DB.prepare('UPDATE applications SET payload_json = ? WHERE application_id = ?').bind(JSON.stringify(snapshot), applicationId).run();
  await loseCompletedForm(applicationId, 2);
}

const repair = (cookie: string, applicationId: string, fetcher: Fetcher = on) =>
  fetcher(`/api/admin/application/${applicationId}/artifacts/repair`, { method: 'POST', headers: { cookie } });

describe('the submission record', () => {
  it('freezes the signed artifacts required at submission — the I-9, the W-4 and each signed form with its exact version and fingerprint', async () => {
    const { applicationId } = await submitted('rec-frozen');
    expect((await snapshotOf(applicationId)).submissionRecord).toEqual({
      requiredArtifacts: [{ kind: 'i9' }, { kind: 'w4' }, { kind: 'pcs_form', formId: SYNTHETIC_FORM, sourceVersion: 2, sourceSha256: V2_SHA }],
    });
  });

  it('with PCS Forms off at submission, no form is recorded — and switching it on later never adds one', async () => {
    const { applicationId } = await submitted('rec-off-then-on', off);
    expect((await snapshotOf(applicationId)).submissionRecord).toEqual({ requiredArtifacts: [{ kind: 'i9' }, { kind: 'w4' }] });
    const cookie = await loginAsAdmin();
    const detail = await json<Detail>(on(`/api/admin/application/${applicationId}`, { headers: { cookie } }));
    expect(detail.missingArtifacts).toEqual([]);
    const result = await json<Repair>(repair(cookie, applicationId));
    expect(result.outcomes.map((o) => o.key)).toEqual(['i9', 'w4']);
  });
});

describe('recovery uses what was required at submission, whatever is switched on now', () => {
  it('a required signed form stays required with PCS Forms off, and Admin can still recover it', async () => {
    const { applicationId } = await submitted('rec-disabled');
    await loseCompletedForm(applicationId, 2);
    const cookie = await loginAsAdmin();
    expect((await json<Detail>(off(`/api/admin/application/${applicationId}`, { headers: { cookie } }))).missingArtifacts.map((m) => m.key)).toEqual([`pcs_form:${SYNTHETIC_FORM}`]);
    expect(await json<Repair>(repair(cookie, applicationId, off))).toMatchObject({ result: 'repaired', missingArtifacts: [] });
  });

  it('narrowing the active forms changes nothing for an application already submitted', async () => {
    const { applicationId } = await submitted('rec-narrowed');
    await loseCompletedForm(applicationId, 2);
    const cookie = await loginAsAdmin();
    const narrowed = withEnv({ PCS_FORMS_ACTIVE_FORMS: 'fingernail_policy' });
    expect((await json<Detail>(narrowed(`/api/admin/application/${applicationId}`, { headers: { cookie } }))).missingArtifacts).toHaveLength(1);
    expect(await json<Repair>(repair(cookie, applicationId, narrowed))).toMatchObject({ result: 'repaired' });
  });
});

describe('a signature on an earlier source version', () => {
  it('is recovered on that version — its own source and layout — though a newer version is current', async () => {
    const { applicationId } = await submitted('rec-v1');
    await provisionLiveFormSources();
    await signedOnVersion1(applicationId);
    const cookie = await loginAsAdmin();
    const before = await json<Detail>(on(`/api/admin/application/${applicationId}`, { headers: { cookie } }));
    expect(before.missingArtifacts).toEqual([{ key: `pcs_form:${SYNTHETIC_FORM}`, label: 'Signed Synthetic Read + Sign Test Form (version 1)' }]);

    expect(await json<Repair>(repair(cookie, applicationId))).toMatchObject({ result: 'repaired', missingArtifacts: [] });
    expect(await env.UPLOADS_BUCKET.head(completedFormKey(applicationId, SYNTHETIC_FORM, 1, 1))).not.toBeNull();
    expect(await env.UPLOADS_BUCKET.head(completedFormKey(applicationId, SYNTHETIC_FORM, 2, 1))).toBeNull();
    const after = await json<Detail>(on(`/api/admin/application/${applicationId}`, { headers: { cookie } }));
    expect(after.documents.filter((d) => d.completedForm).map((d) => d.completedForm)).toEqual([expect.objectContaining({ formId: SYNTHETIC_FORM, sourceVersion: 1 })]);
  });

  it('fails safely, naming the exact problem, when that version\'s source is missing or altered — nothing newer is substituted', async () => {
    const { applicationId } = await submitted('rec-v1-missing');
    await signedOnVersion1(applicationId);
    const v1Key = formSourceKey(form ?? { id: SYNTHETIC_FORM, source: null }, 1) ?? '';
    const cookie = await loginAsAdmin();

    await env.UPLOADS_BUCKET.delete(v1Key);
    const missing = await repair(cookie, applicationId);
    expect(missing.status).toBe(502);
    expect((await json<Repair>(missing)).outcomes.find((o) => o.key.startsWith('pcs_form'))).toEqual({
      key: `pcs_form:${SYNTHETIC_FORM}`, status: 'failed', problem: 'The source PDF for version 1 of the Synthetic Read + Sign Test Form is missing from storage.',
    });

    await env.UPLOADS_BUCKET.put(v1Key, syntheticFormBytes(2)); // the wrong bytes under version 1
    const altered = await json<Repair>(repair(cookie, applicationId));
    expect(altered.outcomes.find((o) => o.key.startsWith('pcs_form'))?.problem).toBe('The stored source PDF for version 1 of the Synthetic Read + Sign Test Form does not match its registered fingerprint.');
    expect(await env.UPLOADS_BUCKET.head(completedFormKey(applicationId, SYNTHETIC_FORM, 1, 1))).toBeNull();
    expect(await env.UPLOADS_BUCKET.head(completedFormKey(applicationId, SYNTHETIC_FORM, 2, 1))).toBeNull();
    // Still shown as missing, and still blocking.
    expect((await json<Detail>(on(`/api/admin/application/${applicationId}`, { headers: { cookie } }))).missingArtifacts).toHaveLength(1);
  });

  it('a record whose version the registry no longer knows is reported, not guessed at', async () => {
    const { applicationId } = await submitted('rec-unknown-version');
    const snapshot = await snapshotOf(applicationId);
    (snapshot.submissionRecord as { requiredArtifacts: Record<string, unknown>[] }).requiredArtifacts.push({ kind: 'pcs_form', formId: SYNTHETIC_FORM, sourceVersion: 9, sourceSha256: V1_SHA });
    await env.DB.prepare('UPDATE applications SET payload_json = ? WHERE application_id = ?').bind(JSON.stringify(snapshot), applicationId).run();
    const cookie = await loginAsAdmin();
    const detail = await json<Detail>(on(`/api/admin/application/${applicationId}`, { headers: { cookie } }));
    expect(detail.missingArtifacts).toEqual([{ key: `pcs_form:${SYNTHETIC_FORM}`, label: 'Signed Synthetic Read + Sign Test Form (version 9)', problem: 'Version 9 of the Synthetic Read + Sign Test Form is not in the form registry.' }]);
  });
});

describe('historical applications (submitted before signed artifacts were recorded)', () => {
  async function makeClearable(cookie: string, clinicianId: number) {
    const api = adminApi(cookie);
    let workflow = await api.ok(api.get(`/${clinicianId}`));
    for (const req of workflow.documentReviews.requirements.filter((r) => r.required)) {
      workflow = await api.ok(api.put(`/${clinicianId}/document-reviews/${req.requirement}`, { status: 'accepted', expectedUpdatedAt: req.updatedAt }));
    }
    for (const kind of VERIFICATIONS) workflow = await api.ok(api.put(`/${clinicianId}/verifications/${kind}`, { status: 'complete' }));
    return workflow;
  }

  it('get no new clearance blocker for a missing W-4; it is offered for recovery from the original signed data', async () => {
    const { email, applicationId } = await submitted('rec-legacy-w4');
    await makeHistoricalApplication(applicationId);
    await env.UPLOADS_BUCKET.delete(`w4/${applicationId}/w4-2026-signed.pdf`);
    await env.DB.prepare('DELETE FROM application_documents WHERE application_id = ? AND object_key = ?').bind(applicationId, `w4/${applicationId}/w4-2026-signed.pdf`).run();

    const cookie = await loginAsAdmin();
    const detail = await json<Detail>(on(`/api/admin/application/${applicationId}`, { headers: { cookie } }));
    expect(detail).toMatchObject({ artifactRequirementsRecorded: false, missingArtifacts: [], recoverableArtifacts: [{ key: 'w4', label: 'Signed W-4' }] });
    const workflow = await makeClearable(cookie, await clinicianIdForEmail(email));
    expect(workflow.clearance.checklist.find((i) => i.key === 'signed_forms')?.met).toBe(true);
    expect(workflow.clearance.ready).toBe(true);

    expect(await json<Repair>(repair(cookie, applicationId))).toMatchObject({ result: 'repaired', recoverableArtifacts: [] });
  });

  it('never have a document fabricated from unsigned data', async () => {
    const { applicationId } = await submitted('rec-legacy-unsigned');
    await makeHistoricalApplication(applicationId);
    const row = await env.DB.prepare('SELECT form_data_json FROM onboarding_sessions WHERE application_id = ?').bind(applicationId).first<{ form_data_json: string }>();
    const formData = JSON.parse(row?.form_data_json ?? '{}');
    formData.w4Data = { ...formData.w4Data, typedSignature: '' };
    await env.DB.prepare('UPDATE onboarding_sessions SET form_data_json = ? WHERE application_id = ?').bind(JSON.stringify(formData), applicationId).run();
    await env.UPLOADS_BUCKET.delete(`w4/${applicationId}/w4-2026-signed.pdf`);
    await env.DB.prepare('DELETE FROM application_documents WHERE application_id = ? AND object_key = ?').bind(applicationId, `w4/${applicationId}/w4-2026-signed.pdf`).run();
    const cookie = await loginAsAdmin();
    expect((await json<Detail>(on(`/api/admin/application/${applicationId}`, { headers: { cookie } }))).recoverableArtifacts).toEqual([]);
    expect((await json<Repair>(repair(cookie, applicationId))).outcomes.map((o) => o.key)).toEqual(['i9']);
    expect(await env.UPLOADS_BUCKET.head(`w4/${applicationId}/w4-2026-signed.pdf`)).toBeNull();
  });

  it('a new application missing a required signed I-9 is blocked until it is recovered', async () => {
    const { email, applicationId } = await submitted('rec-new-i9');
    await env.UPLOADS_BUCKET.delete(`i9/${applicationId}/i9-section1-signed.pdf`);
    await env.DB.prepare('DELETE FROM application_documents WHERE application_id = ? AND object_key = ?').bind(applicationId, `i9/${applicationId}/i9-section1-signed.pdf`).run();
    const cookie = await loginAsAdmin();
    let workflow = await makeClearable(cookie, await clinicianIdForEmail(email));
    expect(workflow.clearance.checklist.find((i) => i.key === 'signed_forms')).toMatchObject({ met: false, detail: ['Signed I-9 (Section 1)'] });
    await repair(cookie, applicationId);
    workflow = await adminApi(cookie).ok(adminApi(cookie).get(`/${await clinicianIdForEmail(email)}`));
    expect(workflow.clearance.ready).toBe(true);
  });
});

describe('concurrent recovery', () => {
  it('storage itself refuses a second write: the first stored object is kept, unchanged', async () => {
    const key = `test/write-once/${uniqueEmail('k')}`;
    expect(await putOnce(env.UPLOADS_BUCKET, key, new Uint8Array([1, 2, 3]), 'application/pdf')).toEqual({ size: 3, created: true });
    expect(await putOnce(env.UPLOADS_BUCKET, key, new Uint8Array([9, 9, 9, 9]), 'application/pdf')).toEqual({ size: 3, created: false });
    const obj = await env.UPLOADS_BUCKET.get(key);
    if (!obj) throw new Error('object missing');
    expect(Array.from(new Uint8Array(await obj.arrayBuffer()))).toEqual([1, 2, 3]);
  });

  it('simultaneous repair requests produce one signed form, one record, and never overwrite', async () => {
    const { applicationId } = await submitted('rec-concurrent');
    await loseCompletedForm(applicationId, 2);
    const cookie = await loginAsAdmin();
    const results = await Promise.all([1, 2, 3].map(() => repair(cookie, applicationId)));
    for (const r of results) expect(r.status).toBe(200);
    const rows = await env.DB.prepare(`SELECT file_size FROM application_documents WHERE application_id = ? AND doc_type = 'form:synthetic_read_sign'`).bind(applicationId).all<{ file_size: number }>();
    expect(rows.results).toHaveLength(1);
    const obj = await env.UPLOADS_BUCKET.head(completedFormKey(applicationId, SYNTHETIC_FORM, 2, 1));
    expect(obj?.size).toBe(rows.results[0].file_size);
    expect((await json<Repair>(repair(cookie, applicationId))).result).toBe('unchanged');
  });
});
