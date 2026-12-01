import { SELF, env, createExecutionContext } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import { completedFormKey, formContent, itemColumns, ratingKey, reviewedFormKey } from '@pcs/shared';
import app from '../src/index';
import { BASE, uniqueEmail, loginAsAdmin, registerVerifyAndLoginApplicant } from './helpers';
import {
  SYNTHETIC_CHECKLIST, SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE, SYNTHETIC_RICH_CHECKLIST, completeRemainingRequiredSteps, createTestSession, provisionLiveFormSources,
  validSyntheticAnswers, type TestSession,
} from './submissionFixtures';
import { adminApi, clinicianIdForEmail, decide, review } from './workflowFixtures';

// The questionnaire and skills-checklist form types end to end, on the
// synthetic test forms (no PCS document in Git): content served with the form
// list, answers saved as drafts (save/resume), validated on the server against
// the exact source version's content, signed with the answers, required for
// submission, stamped onto the original PDF, reviewed by staff (correction by
// re-signing, separate PCS Representative signoff copy) — never overwriting a
// signed PDF.
//
// The default test environment activates only the Read + Sign form; `on`
// runs the very same Worker with the questionnaire and checklist active too.

const ACTIVE = [SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE, SYNTHETIC_CHECKLIST].join(',');
const on = (path: string, init: RequestInit = {}, extra: Record<string, string | undefined> = {}) =>
  app.fetch(new Request(`${BASE}${path}`, init), { ...env, PCS_FORMS_ACTIVE_FORMS: ACTIVE, ...extra }, createExecutionContext());
const bearer = (token: string) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

type Session = TestSession & { status: string; applicationId?: string | null };
interface ListedForm {
  id: string; type: string; category: string; status: string; editable: boolean;
  content: { kind: string } | null;
  draft: { answers: Record<string, unknown>; explanations: Record<string, string> } | null;
  signature: { answers: Record<string, unknown> | null; explanations: Record<string, string> | null } | null;
  correction: { note: string | null } | null;
}

async function json<T>(res: Response | Promise<Response>): Promise<{ status: number; body: T }> {
  const r = await res;
  return { status: r.status, body: (await r.json()) as T };
}

async function ready(label: string) {
  const { accessToken, email } = await registerVerifyAndLoginApplicant(uniqueEmail(label));
  const created = await createTestSession(accessToken, 'general_rn');
  const session = await completeRemainingRequiredSteps(accessToken, { ...created, packetId: 'general_rn' }, { except: ['pcs_forms'] });
  await provisionLiveFormSources();
  return { accessToken, email, session };
}

const list = (token: string, sessionId: string) => json<{ forms: ListedForm[] }>(on(`/api/sessions/${sessionId}/forms`, { headers: bearer(token) }));
const formOf = (forms: ListedForm[], id: string) => forms.find((f) => f.id === id);

function sign(token: string, session: TestSession, formId: string, body: Record<string, unknown> = {}) {
  return on(`/api/sessions/${session.sessionId}/forms/${formId}/signature`, {
    method: 'PUT', headers: bearer(token),
    body: JSON.stringify({ revision: session.revision, sourceVersion: formId === SYNTHETIC_FORM ? 2 : 1, acknowledged: true, typedSignature: 'Jane Doe', ...validSyntheticAnswers(formId), ...body }),
  });
}

function saveDraft(token: string, session: TestSession, formId: string, body: Record<string, unknown>) {
  return on(`/api/sessions/${session.sessionId}/forms/${formId}/draft`, {
    method: 'PUT', headers: bearer(token), body: JSON.stringify({ revision: session.revision, sourceVersion: 1, ...body }),
  });
}

async function signAll(token: string, session: TestSession): Promise<Session> {
  let current = session as Session;
  for (const id of [SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE, SYNTHETIC_CHECKLIST]) {
    const res = await json<Session>(sign(token, current, id));
    if (res.status !== 200) throw new Error(`signing ${id}: ${res.status} ${JSON.stringify(res.body)}`);
    current = res.body;
  }
  return current;
}

async function submitted(label: string) {
  const ready_ = await ready(label);
  const signed = await signAll(ready_.accessToken, ready_.session);
  const res = await json<{ applicationId: string }>(on(`/api/sessions/${signed.sessionId}/submit`, { method: 'POST', headers: bearer(ready_.accessToken), body: JSON.stringify({ revision: signed.revision }) }));
  if (res.status !== 200 && res.status !== 201) throw new Error(`submit: ${res.status} ${JSON.stringify(res.body)}`);
  const session = (await json<Session>(on(`/api/sessions/${signed.sessionId}`, { headers: bearer(ready_.accessToken) }))).body;
  return { ...ready_, session, applicationId: res.body.applicationId };
}

async function objectBytes(key: string): Promise<Uint8Array> {
  const object = await env.UPLOADS_BUCKET.get(key);
  if (!object) throw new Error(`nothing stored at ${key}`);
  return new Uint8Array(await object.arrayBuffer());
}

const formDocs = async (applicationId: string, formId: string) =>
  (await env.DB.prepare(`SELECT object_key, superseded_at FROM application_documents WHERE application_id = ? AND doc_type = ? ORDER BY id`).bind(applicationId, `form:${formId}`).all<{ object_key: string; superseded_at: string | null }>()).results;

describe('the form list', () => {
  it('serves each form\'s content for its source version, by category, with nothing answered or preselected', async () => {
    const { accessToken, session } = await ready('qc-list');
    const { status, body } = await list(accessToken, session.sessionId);
    expect(status).toBe(200);
    expect(body.forms.map((f) => f.id)).toEqual([SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE, SYNTHETIC_CHECKLIST]);
    expect(formOf(body.forms, SYNTHETIC_FORM)).toMatchObject({ type: 'READ_SIGN', content: null });
    expect(formOf(body.forms, SYNTHETIC_QUESTIONNAIRE)).toMatchObject({ type: 'QUESTIONNAIRE', category: 'general', content: { kind: 'questionnaire' }, draft: null, signature: null, status: 'not_started', editable: true });
    expect(formOf(body.forms, SYNTHETIC_CHECKLIST)).toMatchObject({ type: 'SKILLS_CHECKLIST', category: 'skills_checklist', content: { kind: 'skills_checklist' }, draft: null });
    expect(JSON.stringify(body)).not.toMatch(/forms\/sources\//);
  });
});

describe('save and resume', () => {
  it('keeps only recognised answers and applicable follow-ups, never completes anything, and comes back with the list', async () => {
    const { accessToken, session } = await ready('qc-draft');
    const saved = await json<Session>(saveDraft(accessToken, session, SYNTHETIC_QUESTIONNAIRE, {
      answers: { used_before: 'no', shift: 'dawn', colors: ['blue', 'purple'], unknown_q: 'yes' },
      explanations: { used_before_describe: 'should be dropped — the answer is No', other: 'x' },
    }));
    expect(saved.status).toBe(200);
    expect(saved.body.stepStates.pcs_forms).toBe('in_progress');
    const drafts = saved.body.formData.pcsFormDrafts as Record<string, { answers: unknown; explanations?: unknown }>;
    expect(drafts[SYNTHETIC_QUESTIONNAIRE].answers).toEqual({ used_before: 'no', colors: ['blue'] });
    expect(drafts[SYNTHETIC_QUESTIONNAIRE].explanations ?? {}).toEqual({});

    // Resume: the list returns the draft; the checklist draft is separate.
    const next = await json<Session>(saveDraft(accessToken, saved.body, SYNTHETIC_CHECKLIST, { answers: { a01: '2', a02: '9', zz: '1' } }));
    expect(next.status).toBe(200);
    const { body } = await list(accessToken, session.sessionId);
    expect(formOf(body.forms, SYNTHETIC_QUESTIONNAIRE)?.draft?.answers).toEqual({ used_before: 'no', colors: ['blue'] });
    expect(formOf(body.forms, SYNTHETIC_CHECKLIST)?.draft?.answers).toEqual({ a01: '2' });
    expect(formOf(body.forms, SYNTHETIC_CHECKLIST)?.status).toBe('not_started');
  });

  it('is guarded like any change: a stale revision or source version conflicts; a Read + Sign form has no drafts', async () => {
    const { accessToken, session } = await ready('qc-draft-guard');
    const first = await json<Session>(saveDraft(accessToken, session, SYNTHETIC_CHECKLIST, { answers: { a01: '1' } }));
    expect(first.status).toBe(200);
    expect((await saveDraft(accessToken, session, SYNTHETIC_CHECKLIST, { answers: { a01: '2' } })).status).toBe(409);
    expect((await saveDraft(accessToken, first.body, SYNTHETIC_CHECKLIST, { sourceVersion: 2, answers: {} })).status).toBe(409);
    expect((await saveDraft(accessToken, first.body, SYNTHETIC_FORM, { answers: {} })).status).toBe(404);
    // A drafts key sent through the generic session PATCH is ignored (server-owned).
    const patched = await json<Session>(on(`/api/sessions/${session.sessionId}`, { method: 'PATCH', headers: bearer(accessToken), body: JSON.stringify({ revision: first.body.revision, formData: { pcsFormDrafts: { [SYNTHETIC_CHECKLIST]: { sourceVersion: 1, answers: { a01: '0' }, savedAt: 'x' } } } }) }));
    expect((patched.body.formData.pcsFormDrafts as Record<string, { answers: unknown }>)[SYNTHETIC_CHECKLIST].answers).toEqual({ a01: '1' });
  });
});

describe('signing a questionnaire', () => {
  it('requires every required answer and each follow-up its answer calls for', async () => {
    const { accessToken, session } = await ready('qc-q-validate');
    const missing = await json<{ fieldErrors: Record<string, string> }>(sign(accessToken, session, SYNTHETIC_QUESTIONNAIRE, { answers: {}, explanations: {} }));
    expect(missing.status).toBe(422);
    expect(Object.keys(missing.body.fieldErrors).sort()).toEqual(['shift', 'used_before']);

    const noFollowUp = await json<{ fieldErrors: Record<string, string> }>(sign(accessToken, session, SYNTHETIC_QUESTIONNAIRE, { answers: { used_before: 'yes', shift: 'night' }, explanations: { used_before_describe: '   ' } }));
    expect(noFollowUp.status).toBe(422);
    expect(Object.keys(noFollowUp.body.fieldErrors)).toEqual(['used_before_describe']);

    // A value the question doesn't offer is not an answer.
    const invalid = await json<{ fieldErrors: Record<string, string> }>(sign(accessToken, session, SYNTHETIC_QUESTIONNAIRE, { answers: { used_before: 'maybe', shift: 'night' } }));
    expect(Object.keys(invalid.body.fieldErrors)).toEqual(['used_before']);

    // "No" needs no follow-up; the optional multi-select may be left empty.
    const ok = await json<Session>(sign(accessToken, session, SYNTHETIC_QUESTIONNAIRE, { answers: { used_before: 'no', shift: 'night' }, explanations: { used_before_describe: 'ignored' } }));
    expect(ok.status).toBe(200);
    const sig = (ok.body.formData.pcsForms as Record<string, Record<string, unknown>>)[SYNTHETIC_QUESTIONNAIRE];
    expect(sig).toMatchObject({ sourceVersion: 1, acknowledged: true, typedSignature: 'Jane Doe', answers: { used_before: 'no', shift: 'night' }, explanations: {} });
  });

  it('records the answers with the signature, clears the draft, and completes the step once every form is signed', async () => {
    const { accessToken, session } = await ready('qc-q-sign');
    const drafted = await json<Session>(saveDraft(accessToken, session, SYNTHETIC_QUESTIONNAIRE, { answers: { used_before: 'yes' } }));
    const q = await json<Session>(sign(accessToken, drafted.body, SYNTHETIC_QUESTIONNAIRE));
    expect(q.status).toBe(200);
    expect((q.body.formData.pcsFormDrafts as Record<string, unknown>)[SYNTHETIC_QUESTIONNAIRE]).toBeUndefined();
    expect((q.body.formData.pcsForms as Record<string, { answers: unknown; explanations: unknown }>)[SYNTHETIC_QUESTIONNAIRE]).toMatchObject(validSyntheticAnswers(SYNTHETIC_QUESTIONNAIRE));
    expect(q.body.stepStates.pcs_forms).toBe('in_progress');
    const all = await signAll(accessToken, q.body);
    expect(all.stepStates.pcs_forms).toBe('completed');
    const { body } = await list(accessToken, session.sessionId);
    expect(body.forms.every((f) => f.status === 'signed')).toBe(true);
  });

  it('answers sent through the session PATCH can never stand in for a signature', async () => {
    const { accessToken, session } = await ready('qc-q-forge');
    const forged = await json<Session>(on(`/api/sessions/${session.sessionId}`, {
      method: 'PATCH', headers: bearer(accessToken),
      body: JSON.stringify({ revision: session.revision, formData: { pcsForms: { [SYNTHETIC_QUESTIONNAIRE]: { sourceVersion: 1, acknowledged: true, typedSignature: 'X', answers: {} } } } }),
    }));
    expect((forged.body.formData.pcsForms as Record<string, unknown> | undefined)?.[SYNTHETIC_QUESTIONNAIRE]).toBeUndefined();
  });
});

describe('signing a skills checklist', () => {
  it('requires a rating for every skill, from the source\'s own scale only', async () => {
    const { accessToken, session } = await ready('qc-c-validate');
    const partial = await json<{ fieldErrors: Record<string, string> }>(sign(accessToken, session, SYNTHETIC_CHECKLIST, { answers: { a01: '0', a02: '3', b01: '2' } }));
    expect(partial.status).toBe(422);
    expect(Object.keys(partial.body.fieldErrors).sort()).toEqual(['a02', 'a03', 'b02', 'b03']);
    const ok = await json<Session>(sign(accessToken, session, SYNTHETIC_CHECKLIST));
    expect(ok.status).toBe(200);
    expect((ok.body.formData.pcsForms as Record<string, { answers: unknown }>)[SYNTHETIC_CHECKLIST].answers).toEqual(validSyntheticAnswers(SYNTHETIC_CHECKLIST).answers);
  });
});

describe('submission', () => {
  it('requires every active form signed, and stores one completed PDF per form, recorded in the submission', async () => {
    // One applicant: refused while any active form is unsigned (nothing committed), then submitted once all are.
    const r = await ready('qc-submit');
    const submitNow = (revision: number) => on(`/api/sessions/${r.session.sessionId}/submit`, { method: 'POST', headers: bearer(r.accessToken), body: JSON.stringify({ revision }) });
    const appsBefore = (await env.DB.prepare('SELECT COUNT(*) AS n FROM applications').first<{ n: number }>())?.n ?? 0;
    let current = (await json<Session>(sign(r.accessToken, r.session, SYNTHETIC_FORM))).body;
    expect((await submitNow(current.revision)).status).toBe(422);
    current = (await json<Session>(sign(r.accessToken, current, SYNTHETIC_QUESTIONNAIRE))).body;
    expect((await submitNow(current.revision)).status).toBe(422);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM applications').first<{ n: number }>())?.n ?? 0).toBe(appsBefore);
    expect((await env.DB.prepare(`SELECT COUNT(*) AS n FROM application_documents WHERE doc_type LIKE 'form:%' AND object_key LIKE ?`).bind(`%${r.session.sessionId}%`).first<{ n: number }>())?.n ?? 0).toBe(0);

    current = (await json<Session>(sign(r.accessToken, current, SYNTHETIC_CHECKLIST))).body;
    const done = await json<{ applicationId: string }>(submitNow(current.revision));
    expect(done.status).toBe(201);
    const { applicationId } = done.body;
    for (const id of [SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE, SYNTHETIC_CHECKLIST]) {
      const docs = await formDocs(applicationId, id);
      expect(docs).toEqual([{ object_key: completedFormKey(applicationId, id, id === SYNTHETIC_FORM ? 2 : 1, 1), superseded_at: null }]);
      expect(await env.UPLOADS_BUCKET.head(docs[0].object_key)).not.toBeNull();
    }
    const payload = JSON.parse((await env.DB.prepare('SELECT payload_json FROM applications WHERE application_id = ?').bind(applicationId).first<{ payload_json: string }>())?.payload_json ?? '{}');
    expect(payload.submissionRecord.requiredArtifacts.filter((a: { kind: string }) => a.kind === 'pcs_form').map((a: { formId: string }) => a.formId)).toEqual([SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE, SYNTHETIC_CHECKLIST]);
  });

  it('after submission a form can\'t be changed - until a correction is requested on it', async () => {
    const { accessToken, session } = await submitted('qc-after');
    expect((await sign(accessToken, session, SYNTHETIC_CHECKLIST)).status).toBe(409);
    expect((await saveDraft(accessToken, session, SYNTHETIC_CHECKLIST, { answers: {} })).status).toBe(409);
    const { body } = await list(accessToken, session.sessionId);
    expect(body.forms.every((f) => !f.editable && f.status === 'signed')).toBe(true);
  });
});

describe('staff review of a skills checklist', () => {
  it('is an optional review requirement on the completed PDF; a correction is answered by re-signing - a new revision, the earlier kept', async () => {
    const { accessToken, email, session, applicationId } = await submitted('qc-correct');
    const cookie = await loginAsAdmin();
    const clinicianId = await clinicianIdForEmail(email);
    const api = adminApi(cookie);
    const detail = await api.ok(api.get(`/${clinicianId}`));
    const req = `form:${SYNTHETIC_CHECKLIST}`;
    expect(review(detail, req)).toMatchObject({ required: false, status: 'pending', hasFiles: true });
    expect(review(detail, req).files).toHaveLength(1);
    // A questionnaire or Read + Sign form isn't reviewed that way.
    expect(detail.documentReviews.requirements.map((r) => r.requirement)).not.toContain(`form:${SYNTHETIC_QUESTIONNAIRE}`);

    await decide(cookie, clinicianId, req, 'needs_correction', 'Please re-check section B.');
    const listed = formOf((await list(accessToken, session.sessionId)).body.forms, SYNTHETIC_CHECKLIST);
    expect(listed).toMatchObject({ editable: true, correction: { note: 'Please re-check section B.' } });
    // Only the form under correction opens up.
    expect((await sign(accessToken, session, SYNTHETIC_QUESTIONNAIRE)).status).toBe(409);

    const resigned = await json<Session>(sign(accessToken, session, SYNTHETIC_CHECKLIST, { answers: { ...validSyntheticAnswers(SYNTHETIC_CHECKLIST).answers as object, b01: '0' } }));
    expect(resigned.status).toBe(200);
    expect(resigned.body.status).toBe('submitted');
    const docs = await formDocs(applicationId, SYNTHETIC_CHECKLIST);
    expect(docs.map((d) => d.object_key)).toEqual([completedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 1), completedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 2)]);
    expect(docs[0].superseded_at).not.toBeNull();
    expect(docs[1].superseded_at).toBeNull();
    expect(await env.UPLOADS_BUCKET.head(docs[0].object_key)).not.toBeNull();

    const after = review(await api.ok(api.get(`/${clinicianId}`)), req);
    expect(after).toMatchObject({ status: 'pending', correctionOpen: true });
    expect(after.files).toHaveLength(1);
  });

  it('review requirements come from the submission record, never from session data changed afterwards', async () => {
    const { email, session } = await submitted('qc-review-immutable');
    const cookie = await loginAsAdmin();
    const clinicianId = await clinicianIdForEmail(email);
    const api = adminApi(cookie);
    const req = `form:${SYNTHETIC_CHECKLIST}`;
    // Strip the checklist signature from the session (as a later write could) — the review stays, from the record.
    const row = await env.DB.prepare('SELECT form_data_json FROM onboarding_sessions WHERE session_id = ?').bind(session.sessionId).first<{ form_data_json: string }>();
    const formData = JSON.parse(row?.form_data_json ?? '{}');
    delete formData.pcsForms[SYNTHETIC_CHECKLIST];
    await env.DB.prepare('UPDATE onboarding_sessions SET form_data_json = ? WHERE session_id = ?').bind(JSON.stringify(formData), session.sessionId).run();
    expect(review(await api.ok(api.get(`/${clinicianId}`)), req)).toMatchObject({ required: false, hasFiles: true });
    // The clinician list counts it from the application's own completed PDFs.
    const list = await (await SELF.fetch(`${BASE}/api/admin/clinicians?pageSize=100`, { headers: { cookie } })).json() as { data: { clinicianId: string; documentReview: { pending: number } | null }[] };
    expect(list.data.find((c) => c.clinicianId === `clinician:${clinicianId}`)?.documentReview?.pending).toBeGreaterThanOrEqual(1);
  });

  it('a PCS Representative signoff is a separate write-once copy of the current revision; the applicant\'s PDF is untouched', async () => {
    const { applicationId } = await submitted('qc-signoff');
    const cookie = await loginAsAdmin();
    const signoff = (formId: string, body: Record<string, unknown>, headers: Record<string, string> = { cookie }) =>
      SELF.fetch(`${BASE}/api/admin/application/${applicationId}/forms/${formId}/signoff`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

    const applicantKey = completedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 1);
    const before = await objectBytes(applicantKey);

    expect((await signoff(SYNTHETIC_CHECKLIST, { revision: 1, reviewerName: '  ' })).status).toBe(422);
    expect((await signoff(SYNTHETIC_QUESTIONNAIRE, { revision: 1, reviewerName: 'Pat Staff' })).status).toBe(404);
    expect((await signoff(SYNTHETIC_CHECKLIST, { revision: 7, reviewerName: 'Pat Staff' })).status).toBe(404);
    // Staff only.
    expect((await signoff(SYNTHETIC_CHECKLIST, { revision: 1, reviewerName: 'Pat Staff' }, {})).status).toBe(401);

    const ok = await json<{ reviewedForm: { revision: number }; reviewerDate: string }>(signoff(SYNTHETIC_CHECKLIST, { revision: 1, reviewerName: 'Pat Staff' }));
    expect(ok.status).toBe(201);
    expect(ok.body.reviewedForm.revision).toBe(1);
    const key = reviewedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 1);
    expect(await env.UPLOADS_BUCKET.head(key)).not.toBeNull();
    expect((await signoff(SYNTHETIC_CHECKLIST, { revision: 1, reviewerName: 'Someone Else' })).status).toBe(409);

    const after = await objectBytes(applicantKey);
    expect(after).toEqual(before);

    const detail = await json<{ documents: { reviewedForm: { formId: string; revision: number } | null; completedForm: unknown }[]; formResponses: { formId: string; answers: Record<string, unknown> }[]; auditLogs: { action: string; metadata: Record<string, unknown> }[] }>(
      SELF.fetch(`${BASE}/api/admin/application/${applicationId}`, { headers: { cookie } }),
    );
    expect(detail.body.documents.filter((d) => d.reviewedForm)).toEqual([expect.objectContaining({ reviewedForm: expect.objectContaining({ formId: SYNTHETIC_CHECKLIST, revision: 1 }), completedForm: null })]);
    expect(detail.body.formResponses.map((r) => r.formId).sort()).toEqual([SYNTHETIC_QUESTIONNAIRE, SYNTHETIC_CHECKLIST].sort());
    expect(detail.body.formResponses.find((r) => r.formId === SYNTHETIC_CHECKLIST)?.answers).toEqual(validSyntheticAnswers(SYNTHETIC_CHECKLIST).answers);
    expect(detail.body.auditLogs.find((l) => l.action === 'pcs_form_reviewed')?.metadata).toMatchObject({ formId: SYNTHETIC_CHECKLIST, revision: 1, reviewerName: 'Pat Staff' });
    expect(JSON.stringify(detail.body)).not.toMatch(/forms\/(reviewed|completed)\//);
  });

  it('an applicant token can\'t sign off', async () => {
    const { accessToken, applicationId } = await submitted('qc-signoff-applicant');
    const res = await SELF.fetch(`${BASE}/api/admin/application/${applicationId}/forms/${SYNTHETIC_CHECKLIST}/signoff`, { method: 'POST', headers: bearer(accessToken), body: JSON.stringify({ revision: 1, reviewerName: 'Me' }) });
    expect(res.status).toBe(403);
  });

  it('two signoffs at once produce one copy', async () => {
    const { applicationId } = await submitted('qc-signoff-race');
    const cookie = await loginAsAdmin();
    const go = () => SELF.fetch(`${BASE}/api/admin/application/${applicationId}/forms/${SYNTHETIC_CHECKLIST}/signoff`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: 1, reviewerName: 'Pat Staff' }) });
    const statuses = (await Promise.all([go(), go()])).map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);
    const rows = await env.DB.prepare(`SELECT COUNT(*) AS n FROM application_documents WHERE application_id = ? AND doc_type = ?`).bind(applicationId, `form-review:${SYNTHETIC_CHECKLIST}`).first<{ n: number }>();
    expect(rows?.n).toBe(1);
  });
});

describe('the JCAHO Guidelines Review replaces the in-app acknowledgement step', () => {
  it('while it is active, the old step is not asked for; the handbook is viewable but never signed', async () => {
    const { accessToken } = await registerVerifyAndLoginApplicant(uniqueEmail('qc-jcaho'));
    const created = await createTestSession(accessToken, 'general_rn');
    const extra = { PCS_FORMS_ACTIVE_FORMS: 'jcaho_guidelines_review,jcaho_orientation_handbook' };
    // The app derives its steps from the shared packet and these features (stepsInForce drops jcaho_review — see requiredDocuments.spec).
    const session = await json<Session & { features: { pcsForms: { formIds: string[] } } }>(on(`/api/sessions/${created.sessionId}`, { headers: bearer(accessToken) }, extra));
    expect([...session.body.features.pcsForms.formIds].sort()).toEqual(['jcaho_guidelines_review', 'jcaho_orientation_handbook']);
    expect(session.body.stepStates.jcaho_review).toBeUndefined();

    const handbook = await on(`/api/sessions/${created.sessionId}/forms/jcaho_orientation_handbook/signature`, {
      method: 'PUT', headers: bearer(accessToken), body: JSON.stringify({ revision: created.revision, sourceVersion: 1, acknowledged: true, typedSignature: 'Jane Doe' }),
    }, extra);
    expect(handbook.status).toBe(404);
    const listed = await json<{ forms: { id: string; type: string; relatedForms: string[] }[] }>(on(`/api/sessions/${created.sessionId}/forms`, { headers: bearer(accessToken) }, extra));
    expect(listed.body.forms.map((f) => [f.id, f.type])).toEqual(expect.arrayContaining([['jcaho_orientation_handbook', 'HANDBOOK'], ['jcaho_guidelines_review', 'READ_SIGN']]));
    expect(listed.body.forms.find((f) => f.id === 'jcaho_guidelines_review')?.relatedForms).toEqual(['jcaho_orientation_handbook']);
  });
});

describe('position / specialty packages', () => {
  const specialtyOn = { PCS_FORMS_ACTIVE_FORMS: `${ACTIVE},job_description_icu,skills_checklist_icu`, PCS_FORMS_SPECIALTY_ENABLED: 'true' };

  async function withSpecialties(label: string, specialtyPreference: string[]) {
    const r = await ready(label);
    const current = (await json<Session>(on(`/api/sessions/${r.session.sessionId}`, { headers: bearer(r.accessToken) }))).body;
    const app_ = (current.formData.employmentApplication ?? {}) as Record<string, unknown>;
    const patched = await json<Session>(on(`/api/sessions/${r.session.sessionId}`, {
      method: 'PATCH', headers: bearer(r.accessToken),
      body: JSON.stringify({ revision: current.revision, formData: { ...current.formData, employmentApplication: { ...app_, positionApplied: 'RN', specialtyPreference } } }),
    }));
    if (patched.status !== 200) throw new Error(`patch: ${patched.status} ${JSON.stringify(patched.body)}`);
    return { ...r, session: patched.body };
  }

  it('off (the default): no package is assigned, whatever the applicant chose', async () => {
    const { accessToken, session } = await withSpecialties('qc-spec-off', ['icu']);
    const { body } = await json<{ assignmentIssue: unknown; forms: { id: string }[] }>(on(`/api/sessions/${session.sessionId}/forms`, { headers: bearer(accessToken) }, { PCS_FORMS_ACTIVE_FORMS: `${ACTIVE},job_description_icu,skills_checklist_icu` }));
    expect(body.assignmentIssue).toBeNull();
    expect(body.forms.map((f) => f.id)).not.toContain('skills_checklist_icu');
  });

  const specialtyOnMany = { PCS_FORMS_ACTIVE_FORMS: `${ACTIVE},job_description_icu,skills_checklist_icu,job_description_or,skills_checklist_or`, PCS_FORMS_SPECIALTY_ENABLED: 'true' };
  type FormsBody = {
    assignmentIssue: { code: string } | null; unavailableSpecialtiesNotice: string | null; forms: ListedForm[];
    specialtyPackages: { specialty: string; label: string; status: string; formIds: string[]; reason: string | null }[];
  };
  const forms = (token: string, sessionId: string, extra: Record<string, string | undefined> = specialtyOnMany) =>
    json<FormsBody>(on(`/api/sessions/${sessionId}/forms`, { headers: bearer(token) }, extra));

  async function setSpecialties(token: string, session: TestSession, specialtyPreference: string[]): Promise<Session> {
    const current = (await json<Session>(on(`/api/sessions/${session.sessionId}`, { headers: bearer(token) }))).body;
    const app_ = (current.formData.employmentApplication ?? {}) as Record<string, unknown>;
    const res = await json<Session>(on(`/api/sessions/${session.sessionId}`, {
      method: 'PATCH', headers: bearer(token),
      body: JSON.stringify({ revision: current.revision, formData: { ...current.formData, employmentApplication: { ...app_, specialtyPreference } } }),
    }));
    if (res.status !== 200) throw new Error(`patch: ${res.status}`);
    return res.body;
  }

  it('on: a single specialty gets its package', async () => {
    const single = await withSpecialties('qc-spec-one', ['icu']);
    const one = await json<{ assignmentIssue: unknown; forms: { id: string; category: string }[] }>(on(`/api/sessions/${single.session.sessionId}/forms`, { headers: bearer(single.accessToken) }, specialtyOn));
    expect(one.body.assignmentIssue).toBeNull();
    expect(one.body.forms.filter((f) => f.category !== 'general').map((f) => f.id).sort()).toEqual(['job_description_icu', 'skills_checklist_icu', SYNTHETIC_CHECKLIST].sort());
  });

  it('on: several specialties get every available package; an unavailable one is reported once, as information, and the step still needs every assigned form', async () => {
    const several = await withSpecialties('qc-spec-many', ['icu', 'er', 'or']);
    const { body } = await forms(several.accessToken, several.session.sessionId);
    expect(body.assignmentIssue).toBeNull();
    const ids = body.forms.map((f) => f.id);
    for (const id of ['job_description_icu', 'skills_checklist_icu', 'job_description_or', 'skills_checklist_or']) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(body.specialtyPackages.map((p) => [p.label, p.status, p.reason])).toEqual([['ICU', 'assigned', null], ['ER', 'unavailable', 'not_live'], ['OR', 'assigned', null]]);
    expect(body.unavailableSpecialtiesNotice).toMatch(/^The specialty forms for ER aren't available in the app yet/);
    expect(JSON.stringify(body)).not.toMatch(/recruiter/i);

    // Signing only the general forms leaves the step incomplete: ICU and OR are required.
    let current = several.session as Session;
    for (const id of [SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE, SYNTHETIC_CHECKLIST]) {
      const res = await json<Session>(on(`/api/sessions/${current.sessionId}/forms/${id}/signature`, {
        method: 'PUT', headers: bearer(several.accessToken),
        body: JSON.stringify({ revision: current.revision, sourceVersion: id === SYNTHETIC_FORM ? 2 : 1, acknowledged: true, typedSignature: 'Jane Doe', ...validSyntheticAnswers(id) }),
      }, specialtyOnMany));
      expect(res.status).toBe(200);
      current = res.body;
    }
    expect(current.stepStates.pcs_forms).toBe('in_progress');
    const submit = await on(`/api/sessions/${current.sessionId}/submit`, { method: 'POST', headers: bearer(several.accessToken), body: JSON.stringify({ revision: current.revision }) }, specialtyOnMany);
    expect(submit.status).toBe(422);
  });

  it('removing a specialty takes its forms out; re-selecting it before submission brings back the saved draft', async () => {
    const r = await withSpecialties('qc-spec-change', ['icu', 'or']);
    const content = formContent('skills_checklist_icu', 1);
    if (content?.kind !== 'skills_checklist') throw new Error('ICU checklist content missing');
    const firstItem = content.sections[0].items[0];
    const key = ratingKey(firstItem.id, itemColumns(content, firstItem)[0]);
    const saved = await json<Session>(on(`/api/sessions/${r.session.sessionId}/forms/skills_checklist_icu/draft`, {
      method: 'PUT', headers: bearer(r.accessToken), body: JSON.stringify({ revision: r.session.revision, sourceVersion: 1, answers: { [key]: content.ratingScale[1].value } }),
    }, specialtyOnMany));
    expect(saved.status).toBe(200);

    let session = await setSpecialties(r.accessToken, saved.body, ['or']);
    let listed = await forms(r.accessToken, session.sessionId);
    expect(listed.body.forms.map((f) => f.id)).not.toContain('skills_checklist_icu');
    expect(listed.body.forms.map((f) => f.id)).toContain('skills_checklist_or');
    // While not selected, the ICU checklist is simply not one of the applicant's forms.
    expect((await on(`/api/sessions/${session.sessionId}/forms/skills_checklist_icu/draft`, {
      method: 'PUT', headers: bearer(r.accessToken), body: JSON.stringify({ revision: session.revision, sourceVersion: 1, answers: {} }),
    }, specialtyOnMany)).status).toBe(404);

    session = await setSpecialties(r.accessToken, session, ['icu', 'or']);
    listed = await forms(r.accessToken, session.sessionId);
    expect(listed.body.forms.find((f) => f.id === 'skills_checklist_icu')?.draft?.answers).toEqual({ [key]: content.ratingScale[1].value });
  });

  it('an applicant whose only specialty is unavailable completes the available forms and submits; the gap is frozen in the record and shown to Admin', async () => {
    const r = await withSpecialties('qc-spec-unavailable', ['er']);
    let current = r.session as Session;
    for (const id of [SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE, SYNTHETIC_CHECKLIST]) {
      const res = await json<Session>(on(`/api/sessions/${current.sessionId}/forms/${id}/signature`, {
        method: 'PUT', headers: bearer(r.accessToken),
        body: JSON.stringify({ revision: current.revision, sourceVersion: id === SYNTHETIC_FORM ? 2 : 1, acknowledged: true, typedSignature: 'Jane Doe', ...validSyntheticAnswers(id) }),
      }, specialtyOnMany));
      expect(res.status).toBe(200);
      current = res.body;
    }
    expect(current.stepStates.pcs_forms).toBe('completed');
    const sub = await json<{ applicationId: string }>(on(`/api/sessions/${current.sessionId}/submit`, { method: 'POST', headers: bearer(r.accessToken), body: JSON.stringify({ revision: current.revision }) }, specialtyOnMany));
    expect(sub.status, JSON.stringify(sub.body)).toBe(201);
    const applicationId = sub.body.applicationId;
    const payload = JSON.parse((await env.DB.prepare('SELECT payload_json FROM applications WHERE application_id = ?').bind(applicationId).first<{ payload_json: string }>())?.payload_json ?? '{}');
    expect(payload.submissionRecord.specialtyCoverage).toEqual([{ specialty: 'er', status: 'unavailable', formIds: [], reason: 'not_live' }]);
    expect(payload.submissionRecord.requiredArtifacts.map((a: { formId?: string }) => a.formId).filter(Boolean).sort()).toEqual([SYNTHETIC_CHECKLIST, SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE].sort());

    // After submission: exactly what was recorded, whatever the configuration or selection is now.
    expect((await setSpecialties(r.accessToken, current, ['icu', 'or']).catch((e: Error) => e)) instanceof Error).toBe(true);
    for (const extra of [specialtyOnMany, { PCS_FORMS_SPECIALTY_ENABLED: 'false' }]) {
      const after = await forms(r.accessToken, current.sessionId, extra);
      expect(after.body.specialtyPackages).toEqual([{ specialty: 'er', label: 'ER', status: 'unavailable', formIds: [], reason: 'not_live' }]);
      expect(after.body.unavailableSpecialtiesNotice).toBeNull();
      expect(after.body.forms.map((f) => f.id).sort()).toEqual([SYNTHETIC_CHECKLIST, SYNTHETIC_FORM, SYNTHETIC_QUESTIONNAIRE].sort());
    }

    const cookie = await loginAsAdmin();
    const detail = await json<{ specialtyCoverage: unknown }>(SELF.fetch(`${BASE}/api/admin/application/${applicationId}`, { headers: { cookie } }));
    expect(detail.body.specialtyCoverage).toEqual([{ specialty: 'er', label: 'ER', status: 'unavailable', forms: [], reason: 'not_live', reasonLabel: 'Source not yet approved for use' }]);
  });
});

describe('integration: corrections, signoffs and recovery together', () => {
  const signoff = (applicationId: string, cookie: string, formId: string, revision: number) =>
    SELF.fetch(`${BASE}/api/admin/application/${applicationId}/forms/${formId}/signoff`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ revision, reviewerName: 'Pat Staff' }) });

  it('a correction after a signoff keeps the earlier signoff and applicant copy; the new revision is signed off on its own', async () => {
    const { accessToken, email, session, applicationId } = await submitted('qc-signoff-then-correct');
    const cookie = await loginAsAdmin();
    const clinicianId = await clinicianIdForEmail(email);
    expect((await signoff(applicationId, cookie, SYNTHETIC_CHECKLIST, 1)).status).toBe(201);
    const r1Bytes = await objectBytes(completedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 1));
    const signoff1Bytes = await objectBytes(reviewedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 1));

    await decide(cookie, clinicianId, `form:${SYNTHETIC_CHECKLIST}`, 'needs_correction', 'Re-rate section B.');
    expect((await sign(accessToken, session, SYNTHETIC_CHECKLIST, { answers: { ...validSyntheticAnswers(SYNTHETIC_CHECKLIST).answers as object, b03: '2' } })).status).toBe(200);

    // The superseded revision can no longer be signed off; the new one can, once.
    expect((await signoff(applicationId, cookie, SYNTHETIC_CHECKLIST, 1)).status).toBe(409);
    expect((await signoff(applicationId, cookie, SYNTHETIC_CHECKLIST, 2)).status).toBe(201);
    expect((await signoff(applicationId, cookie, SYNTHETIC_CHECKLIST, 2)).status).toBe(409);
    // Nothing earlier was overwritten.
    expect(await objectBytes(completedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 1))).toEqual(r1Bytes);
    expect(await objectBytes(reviewedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 1))).toEqual(signoff1Bytes);
    const reviewed = await env.DB.prepare(`SELECT object_key, superseded_at FROM application_documents WHERE application_id = ? AND doc_type = ? ORDER BY id`).bind(applicationId, `form-review:${SYNTHETIC_CHECKLIST}`).all<{ object_key: string; superseded_at: string | null }>();
    expect(reviewed.results.map((r) => r.object_key)).toEqual([reviewedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 1), reviewedFormKey(applicationId, SYNTHETIC_CHECKLIST, 1, 2)]);
    // The correction touched only that form.
    expect((await formDocs(applicationId, SYNTHETIC_QUESTIONNAIRE)).length).toBe(1);
    const audit = await env.DB.prepare(`SELECT action FROM audit_logs WHERE application_id = ? ORDER BY id`).bind(applicationId).all<{ action: string }>();
    expect(audit.results.filter((a) => a.action === 'pcs_form_reviewed')).toHaveLength(2);
  });

  it('Admin recovers a missing multi-column / Yes-No / text-table checklist PDF from the record — flags aside, no applicant retry, one copy under concurrency', async () => {
    const extra = { PCS_FORMS_ACTIVE_FORMS: `${ACTIVE},${SYNTHETIC_RICH_CHECKLIST}` };
    const r = await ready('qc-rich-recover');
    let current = await signAll(r.accessToken, r.session);
    const rich = await json<Session>(on(`/api/sessions/${current.sessionId}/forms/${SYNTHETIC_RICH_CHECKLIST}/signature`, {
      method: 'PUT', headers: bearer(r.accessToken),
      body: JSON.stringify({ revision: current.revision, sourceVersion: 2, acknowledged: true, typedSignature: 'Jane Doe', ...validSyntheticAnswers(SYNTHETIC_RICH_CHECKLIST) }),
    }, extra));
    expect(rich.status).toBe(200);
    current = rich.body;
    const sub = await json<{ applicationId: string }>(on(`/api/sessions/${current.sessionId}/submit`, { method: 'POST', headers: bearer(r.accessToken), body: JSON.stringify({ revision: current.revision }) }, extra));
    const applicationId = sub.body.applicationId;
    const key = completedFormKey(applicationId, SYNTHETIC_RICH_CHECKLIST, 2, 1);
    const original = await objectBytes(key);

    // Lost after submission (both the object and its row).
    await env.UPLOADS_BUCKET.delete(key);
    await env.DB.prepare('DELETE FROM application_documents WHERE object_key = ?').bind(key).run();
    const cookie = await loginAsAdmin();
    const detail = await json<{ missingArtifacts: { key: string }[] }>(SELF.fetch(`${BASE}/api/admin/application/${applicationId}`, { headers: { cookie } }));
    expect(detail.body.missingArtifacts.map((m) => m.key)).toEqual([`pcs_form:${SYNTHETIC_RICH_CHECKLIST}`]);

    // Two concurrent repairs from the default environment (the rich form isn't even active there).
    const repair = () => SELF.fetch(`${BASE}/api/admin/application/${applicationId}/artifacts/repair`, { method: 'POST', headers: { cookie } });
    const results = await Promise.all([repair(), repair()]);
    expect(results.every((x) => x.status === 200)).toBe(true);
    expect((await formDocs(applicationId, SYNTHETIC_RICH_CHECKLIST)).map((d) => d.object_key)).toEqual([key]);
    const recovered = await objectBytes(key);
    expect(recovered.byteLength).toBeGreaterThan(0);
    // Same version, same answers, same signature: only the pdf-lib save metadata may differ.
    expect(Math.abs(recovered.byteLength - original.byteLength)).toBeLessThan(64);
    const payload = JSON.parse((await env.DB.prepare('SELECT payload_json FROM applications WHERE application_id = ?').bind(applicationId).first<{ payload_json: string }>())?.payload_json ?? '{}');
    expect(payload.submissionRecord.requiredArtifacts.find((a: { formId?: string }) => a.formId === SYNTHETIC_RICH_CHECKLIST)).toMatchObject({ sourceVersion: 2 });
    expect(payload.pcsForms?.[SYNTHETIC_RICH_CHECKLIST]?.answers ?? payload.pcsForms?.[SYNTHETIC_RICH_CHECKLIST]).toBeDefined();
  });
});
