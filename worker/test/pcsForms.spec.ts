import { SELF, env } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import { completedFormKey, formSourceKey, getOnboardingForm } from '@pcs/shared';
import pdfjsMain from 'pdfjs-dist/build/pdf.min.mjs?raw';
import { BASE, uniqueEmail, loginAsAdmin, registerVerifyAndLoginApplicant } from './helpers';
import {
  SYNTHETIC_FORM, completePacketExceptReview, completeRemainingRequiredSteps, createTestSession, syntheticFormBytes, patch, provisionLiveFormSources,
  signForm, submit, type TestSession,
} from './submissionFixtures';
import { adminApi, clinicianIdForEmail } from './workflowFixtures';
import { PDFJS_VERSION, VIEWER_OPEN_TIMEOUT_MS, pdfjsAssetKey } from '../src/services/formViewer';

// A live Read + Sign form end to end (the synthetic test form standing in for the Fingernail Policy): assigned to every applicant, viewed as
// the original PDF, signed (exact source version, server time, applicant's
// own date), required for submission, generated as a signed PDF at
// submission — atomically, once, never overwritten — and never demanded of
// an application submitted before it existed.

const VERIFICATIONS = ['background_check', 'reference_verification', 'i9_verification', 'w4_verification'] as const;
const FINGERNAIL = SYNTHETIC_FORM; // the one form active in the test environment
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
type Session = TestSession & { status: string; completionPercent: number | null };

async function json<T>(res: Response | Promise<Response>): Promise<{ status: number; body: T }> {
  const r = await res;
  return { status: r.status, body: (await r.json()) as T };
}

/** Everything except the PCS Forms step done. */
async function readyButUnsigned(label: string) {
  const { accessToken, email } = await registerVerifyAndLoginApplicant(uniqueEmail(label));
  const created = await createTestSession(accessToken, 'general_rn');
  const session = await completeRemainingRequiredSteps(accessToken, { ...created, packetId: 'general_rn' }, { except: ['pcs_forms'] });
  await provisionLiveFormSources();
  return { accessToken, email, session };
}

const countFormRows = async (applicationId: string) =>
  (await env.DB.prepare(`SELECT COUNT(*) AS n FROM application_documents WHERE application_id = ? AND doc_type = 'form:synthetic_read_sign'`).bind(applicationId).first<{ n: number }>())?.n ?? 0;

describe('signing a live Read + Sign form', () => {
  it('records the reviewed source version and fingerprint, the server time and the applicant\'s own date, and completes the step', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-sign');
    expect(session.stepStates.pcs_forms).toBeUndefined();
    const before = await json<Session>(SELF.fetch(`${BASE}/api/sessions/${session.sessionId}`, { headers: auth(accessToken) }));

    const signed = await json<Session>(signForm(accessToken, session, FINGERNAIL, { typedSignature: '  Jane Q Doe  ' }, { 'X-Client-Time-Zone': 'America/New_York' }));
    expect(signed.status).toBe(200);
    const sig = (signed.body.formData.pcsForms as Record<string, Record<string, unknown>>)[FINGERNAIL];
    const form = getOnboardingForm(FINGERNAIL);
    expect(sig).toMatchObject({ sourceVersion: 2, sourceSha256: form?.source?.sha256, acknowledged: true, typedSignature: 'Jane Q Doe' });
    expect(Math.abs(Date.parse(String(sig.signedAt)) - Date.now())).toBeLessThan(60_000);
    expect(sig.signedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(signed.body.stepStates.pcs_forms).toBe('completed');
    // It counts toward overall completion.
    expect(signed.body.completionPercent).toBeGreaterThan(before.body.completionPercent ?? 0);

    const list = await json<{ forms: { id: string; status: string; signature: { typedSignature: string } | null }[] }>(SELF.fetch(`${BASE}/api/sessions/${session.sessionId}/forms`, { headers: auth(accessToken) }));
    expect(list.body.forms).toEqual([expect.objectContaining({ id: FINGERNAIL, status: 'signed', signature: expect.objectContaining({ typedSignature: 'Jane Q Doe' }) })]);
  });

  it('requires the acknowledgement and a typed signature', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-sign-invalid');
    expect((await signForm(accessToken, session, FINGERNAIL, { typedSignature: '   ' })).status).toBe(422);
    expect((await signForm(accessToken, session, FINGERNAIL, { acknowledged: false })).status).toBe(422);
    expect((await signForm(accessToken, session, FINGERNAIL, { acknowledged: undefined })).status).toBe(422);
    expect((await signForm(accessToken, session, FINGERNAIL, { typedSignature: 'x'.repeat(201) })).status).toBe(422);
  });

  it('only the current source version can be signed, and only a source that is present and intact', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-sign-version');
    const stale = await json<{ reason: string; currentVersion: number }>(signForm(accessToken, session, FINGERNAIL, { sourceVersion: 1 }));
    expect(stale).toEqual({ status: 409, body: expect.objectContaining({ reason: 'source_changed', currentVersion: 2 }) });

    const key = formSourceKey(getOnboardingForm(FINGERNAIL) ?? { id: FINGERNAIL, source: null });
    if (!key) throw new Error('no key');
    const tampered = syntheticFormBytes();
    tampered[tampered.length - 20] ^= 0xff;
    await env.UPLOADS_BUCKET.put(key, tampered);
    expect((await signForm(accessToken, session, FINGERNAIL)).status).toBe(503);
    await env.UPLOADS_BUCKET.delete(key);
    expect((await signForm(accessToken, session, FINGERNAIL)).status).toBe(503);
  });

  it('a form that is not live, not assigned, or unknown cannot be signed; nor another applicant\'s; no sign-in is 401; an admin is 403', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-sign-authz');
    for (const formId of ['job_description_med_surg', 'tb_questionnaire', 'job_description_icu', 'not_a_form', 'i9']) {
      expect((await signForm(accessToken, session, formId)).status).toBe(404);
    }
    const { accessToken: other } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-sign-other'));
    expect((await signForm(other, session, FINGERNAIL)).status).toBe(404);
    const url = `${BASE}/api/sessions/${session.sessionId}/forms/${FINGERNAIL}/signature`;
    expect((await SELF.fetch(url, { method: 'PUT', body: '{}' })).status).toBe(401);
    expect((await SELF.fetch(url, { method: 'PUT', body: '{}', headers: { cookie: await loginAsAdmin() } })).status).toBe(403);
  });

  it('a stale revision is a conflict, never a lost update', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-sign-stale');
    expect((await signForm(accessToken, { ...session, revision: session.revision - 1 }, FINGERNAIL)).status).toBe(409);
  });

  it('the generic save can neither forge a signature nor mark the step complete', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-forge');
    const form = getOnboardingForm(FINGERNAIL);
    const forged = { [FINGERNAIL]: { sourceVersion: 2, sourceSha256: form?.source?.sha256, acknowledged: true, typedSignature: 'Forged', signedAt: '2020-01-01T00:00:00.000Z', signedDate: '2020-01-01' } };
    // The step state and the signatures are the server's: sent anyway, both are ignored.
    const res = await json<Session>(patch(accessToken, session.sessionId, session.revision, {
      formData: { ...session.formData, pcsForms: forged }, stepStates: { ...session.stepStates, pcs_forms: 'completed' },
    }));
    expect(res.status).toBe(200);
    expect(res.body.formData.pcsForms).toBeUndefined();
    expect(res.body.stepStates.pcs_forms).toBeUndefined();
    expect((await submit(accessToken, session.sessionId, res.body.revision)).status).toBe(422);
    const sneaky = await json<Session>(patch(accessToken, session.sessionId, res.body.revision, { formData: { ...session.formData, pcsForms: forged } }));
    expect(sneaky.status).toBe(200);
    expect(sneaky.body.formData.pcsForms).toBeUndefined();
    expect(sneaky.body.stepStates.pcs_forms).toBeUndefined();
  });
});

describe('submission with a live Read + Sign form', () => {
  it('is refused while the form is unsigned', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-submit-unsigned');
    const res = await json<{ incompleteSteps: { id: string }[] }>(submit(accessToken, session.sessionId, session.revision));
    expect(res.status).toBe(422);
    expect(res.body.incompleteSteps.map((s) => s.id)).toEqual(['pcs_forms']);
  });

  it('is refused when the signature is for a different source than the current one', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-submit-resign');
    const signed = (await signForm(accessToken, session, FINGERNAIL).then((r) => r.json())) as Session;
    // As if PCS had since published a new revision of the form.
    const row = await env.DB.prepare('SELECT form_data_json FROM onboarding_sessions WHERE session_id = ?').bind(session.sessionId).first<{ form_data_json: string }>();
    const formData = JSON.parse(row?.form_data_json ?? '{}');
    formData.pcsForms[FINGERNAIL].sourceSha256 = '0'.repeat(64);
    await env.DB.prepare('UPDATE onboarding_sessions SET form_data_json = ? WHERE session_id = ?').bind(JSON.stringify(formData), session.sessionId).run();
    const res = await json<{ incompleteSteps: { id: string }[] }>(submit(accessToken, session.sessionId, signed.revision));
    expect(res.body.incompleteSteps.map((s) => s.id)).toEqual(['pcs_forms']);
    const list = await json<{ forms: { status: string }[] }>(SELF.fetch(`${BASE}/api/sessions/${session.sessionId}/forms`, { headers: auth(accessToken) }));
    expect(list.body.forms[0].status).toBe('needs_resign');
  });

  it('a signed-PDF generation failure commits nothing: no application, no completed form, session still active and editable', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-submit-fail');
    const signed = (await signForm(accessToken, session, FINGERNAIL).then((r) => r.json())) as Session;
    const key = formSourceKey(getOnboardingForm(FINGERNAIL) ?? { id: FINGERNAIL, source: null });
    if (!key) throw new Error('no key');
    await env.UPLOADS_BUCKET.delete(key);

    const res = await submit(accessToken, session.sessionId, signed.revision);
    expect(res.status).toBe(500);
    expect(((await res.json()) as { error: string }).error).toMatch(/Nothing was submitted/);
    const row = await env.DB.prepare('SELECT status, application_id FROM onboarding_sessions WHERE session_id = ?').bind(session.sessionId).first<{ status: string; application_id: string | null }>();
    expect(row).toEqual({ status: 'active', application_id: null });
    expect((await env.DB.prepare(`SELECT COUNT(*) AS n FROM application_documents WHERE doc_type = 'form:synthetic_read_sign' AND object_key LIKE ?`).bind('%').first<{ n: number }>())?.n ?? 0).toBe(0);

    // Once the source is back, the same submission goes through.
    await provisionLiveFormSources();
    expect((await submit(accessToken, session.sessionId, signed.revision)).status).toBe(201);
  });

  it('generates the signed PDF once; retries never duplicate it; a lost record is repaired from the stored, unchanged object', async () => {
    const { accessToken } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-idempotent'));
    const session = await completePacketExceptReview(accessToken, 'general_rn');
    const first = await json<{ applicationId: string }>(submit(accessToken, session.sessionId, session.revision));
    expect(first.status).toBe(201);
    const { applicationId } = first.body;
    expect(await countFormRows(applicationId)).toBe(1);
    const key = completedFormKey(applicationId, FINGERNAIL, 2, 1);
    const original = await env.UPLOADS_BUCKET.get(key);
    if (!original) throw new Error('signed PDF missing');
    const originalBytes = new Uint8Array(await original.arrayBuffer());
    expect(new TextDecoder().decode(originalBytes.slice(0, 5))).toBe('%PDF-');

    for (let i = 0; i < 2; i++) expect((await submit(accessToken, session.sessionId, session.revision)).status).toBe(200);
    expect(await countFormRows(applicationId)).toBe(1);

    // The database record is lost; the object survives. A retry restores the record and leaves the object as signed.
    await env.DB.prepare(`DELETE FROM application_documents WHERE application_id = ? AND doc_type = 'form:synthetic_read_sign'`).bind(applicationId).run();
    expect((await submit(accessToken, session.sessionId, session.revision)).status).toBe(200);
    expect(await countFormRows(applicationId)).toBe(1);
    const kept = await env.UPLOADS_BUCKET.get(key);
    if (!kept) throw new Error('signed PDF vanished');
    expect(Array.from(new Uint8Array(await kept.arrayBuffer()))).toEqual(Array.from(originalBytes));
  });

  it('after submission the form is locked', async () => {
    const { accessToken } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-locked'));
    const session = await completePacketExceptReview(accessToken, 'icu_rn');
    expect((await submit(accessToken, session.sessionId, session.revision)).status).toBe(201);
    const latest = (await (await SELF.fetch(`${BASE}/api/sessions/${session.sessionId}`, { headers: auth(accessToken) })).json()) as Session;
    expect((await signForm(accessToken, latest, FINGERNAIL, { typedSignature: 'Changed Mind' })).status).toBe(409);
  });

  it('Admin sees the signed form under Completed PCS forms and views it through the protected routes', async () => {
    const { accessToken } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-admin'));
    const session = await completePacketExceptReview(accessToken, 'icu_rn');
    const { applicationId } = (await (await submit(accessToken, session.sessionId, session.revision)).json()) as { applicationId: string };
    const cookie = await loginAsAdmin();
    const detailText = await (await SELF.fetch(`${BASE}/api/admin/application/${applicationId}`, { headers: { cookie } })).text();
    expect(detailText).not.toMatch(/forms\/completed|forms\/sources/);
    const doc = (JSON.parse(detailText) as { documents: { id: number; uploadedAt: string; completedForm: { title: string; sourceVersion: number; revision: number } | null }[] }).documents.find((d) => d.completedForm);
    expect(doc?.completedForm).toMatchObject({ title: 'Synthetic Read + Sign Test Form', sourceVersion: 2, revision: 1 });
    for (const kind of ['preview', 'download'] as const) {
      const res = await SELF.fetch(`${BASE}/api/admin/application/${applicationId}/documents/${doc?.id}/${kind}`, { headers: { cookie } });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('application/pdf');
      await res.arrayBuffer();
      expect((await SELF.fetch(`${BASE}/api/admin/application/${applicationId}/documents/${doc?.id}/${kind}`, { headers: auth(accessToken) })).status).toBe(403);
    }
  });
});

describe('applications submitted before the PCS Forms step existed', () => {
  it('stay 100% complete and clearable, are never asked to sign, and nothing in them is rewritten', async () => {
    const cookie = await loginAsAdmin();
    const api = adminApi(cookie);
    const { accessToken, email } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-historical'));
    const s = await completePacketExceptReview(accessToken, 'icu_rn');
    const { applicationId } = (await (await submit(accessToken, s.sessionId, s.revision)).json()) as { applicationId: string };
    const clinicianId = await clinicianIdForEmail(email);

    // As stored before the step existed: no signature, no step state, no completed form.
    const row = await env.DB.prepare('SELECT form_data_json, step_states_json FROM onboarding_sessions WHERE session_id = ?').bind(s.sessionId).first<{ form_data_json: string; step_states_json: string }>();
    const formData = JSON.parse(row?.form_data_json ?? '{}');
    delete formData.pcsForms;
    const stepStates = JSON.parse(row?.step_states_json ?? '{}');
    delete stepStates.pcs_forms;
    const historicalForm = JSON.stringify(formData);
    const historicalSteps = JSON.stringify(stepStates);
    await env.DB.prepare('UPDATE onboarding_sessions SET form_data_json = ?, step_states_json = ? WHERE session_id = ?').bind(historicalForm, historicalSteps, s.sessionId).run();
    await env.DB.prepare(`DELETE FROM application_documents WHERE application_id = ? AND doc_type LIKE 'form:%'`).bind(applicationId).run();
    // …and its immutable snapshot has no submission record or signatures either.
    const app = await env.DB.prepare('SELECT payload_json FROM applications WHERE application_id = ?').bind(applicationId).first<{ payload_json: string }>();
    const snapshot = JSON.parse(app?.payload_json ?? '{}');
    delete snapshot.submissionRecord;
    delete snapshot.pcsForms;
    await env.DB.prepare('UPDATE applications SET payload_json = ? WHERE application_id = ?').bind(JSON.stringify(snapshot), applicationId).run();

    const mine = (await (await SELF.fetch(`${BASE}/api/sessions/${s.sessionId}`, { headers: auth(accessToken) })).json()) as Session;
    expect(mine.completionPercent).toBe(100);
    // A retry into the submitted session generates nothing for it.
    expect((await submit(accessToken, s.sessionId, mine.revision)).status).toBe(200);
    expect(await countFormRows(applicationId)).toBe(0);

    let detail = await api.ok(api.get(`/${clinicianId}`));
    for (const req of detail.documentReviews.requirements.filter((r) => r.required)) {
      detail = await api.ok(api.put(`/${clinicianId}/document-reviews/${req.requirement}`, { status: 'accepted', expectedUpdatedAt: req.updatedAt }));
    }
    for (const kind of VERIFICATIONS) detail = await api.ok(api.put(`/${clinicianId}/verifications/${kind}`, { status: 'complete' }));
    expect(detail.clearance.ready).toBe(true);

    const after = await env.DB.prepare('SELECT form_data_json, step_states_json FROM onboarding_sessions WHERE session_id = ?').bind(s.sessionId).first<{ form_data_json: string; step_states_json: string }>();
    expect(after).toEqual({ form_data_json: historicalForm, step_states_json: historicalSteps });
  });

  it('an in-progress applicant who had finished everything else must now sign', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-in-progress');
    const res = await json<Session>(SELF.fetch(`${BASE}/api/sessions/${session.sessionId}`, { headers: auth(accessToken) }));
    expect(res.body.completionPercent).toBeLessThan(100);
    expect((await submit(accessToken, session.sessionId, session.revision)).status).toBe(422);
  });
});

describe('the in-app viewer', () => {
  it('serves the signed-in applicant a self-contained page embedding exactly the assigned source, under a strict policy', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-viewer');
    const res = await SELF.fetch(`${BASE}/api/sessions/${session.sessionId}/forms/${FINGERNAIL}/viewer`, { headers: auth(accessToken) });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'none'");
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9]+'/);
    expect(csp).toContain("frame-ancestors 'none'");
    const html = await res.text();
    const b64 = /<script id="pdf-data" type="application\/octet-stream">([A-Za-z0-9+/=]+)<\/script>/.exec(html)?.[1] ?? '';
    expect(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))).toEqual(syntheticFormBytes());
    expect(html).toContain(`/form-viewer/pdfjs/${PDFJS_VERSION}/pdf.min.mjs`);
    expect(html).toContain('"formId":"synthetic_read_sign","sourceVersion":2');
    // Scanned pages need pdf.js's own decoders (same origin, pinned); every page is
    // checked (drawn once, not blank where it paints an image) before "loaded".
    expect(html).toContain(`wasmUrl: '/form-viewer/pdfjs/${PDFJS_VERSION}/'`);
    expect(html).toContain('getOperatorList');
    expect(html).toContain('IntersectionObserver');
    // Memory on a phone (real-device UAT: the 73-page scanned handbook left a
    // blank white view on iPhone — ~2.2 GB held in WebKit): every page's decoded
    // images are released once it is drawn or checked; the embedded copy is dropped.
    expect(html.match(/page\.cleanup\(\)/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    expect(html).toContain("dataEl.remove()");
    // Never an endless blank: a loading indicator, a visible page check, an open guard that reports an error.
    expect(html).toContain('class="spinner"');
    expect(html).toContain("'Checking page ' + (i + 1) + ' of '");
    expect(html).toContain(`setTimeout(() => fail('timeout'), ${VIEWER_OPEN_TIMEOUT_MS})`);
    expect(VIEWER_OPEN_TIMEOUT_MS).toBe(60_000);
    // Every page is checked for blankness (not only pages that paint an image).
    expect(html).toContain("came out blank");
    // Layout (real-device UAT): each page fills the width proportionally (never
    // stretched or cropped), with even margins; drawn at the screen's density and
    // re-drawn sharper after a pinch zoom, capped in size.
    expect(html).toContain("box.style.aspectRatio = base.width + ' / ' + base.height");
    expect(html).toContain('width: calc(100% - 20px)');
    expect(html).toContain('const MAX_CANVAS_WIDTH = 2048');
    expect(html).toContain("window.visualViewport.addEventListener('resize', sharpen)");
    expect(csp).toContain("'wasm-unsafe-eval'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(html).not.toMatch(/https?:\/\/|forms\/sources|forms\/completed/);
  });

  it('is not found for a form that is not live or not assigned, or for another applicant', async () => {
    const { accessToken, session } = await readyButUnsigned('pcs-viewer-authz');
    const url = (formId: string) => `${BASE}/api/sessions/${session.sessionId}/forms/${formId}/viewer`;
    expect((await SELF.fetch(url('job_description_med_surg'), { headers: auth(accessToken) })).status).toBe(404);
    const { accessToken: other } = await registerVerifyAndLoginApplicant(uniqueEmail('pcs-viewer-other'));
    expect((await SELF.fetch(url(FINGERNAIL), { headers: auth(other) })).status).toBe(404);
    expect((await SELF.fetch(url(FINGERNAIL))).status).toBe(401);
  });

  it('serves only the pinned pdf.js build, publicly cacheable; anything else or an altered copy is not found', async () => {
    const path = (version: string, file: string) => `${BASE}/form-viewer/pdfjs/${version}/${file}`;
    expect((await SELF.fetch(path(PDFJS_VERSION, 'pdf.min.mjs'))).status).toBe(404); // not provisioned yet
    const bytes = new TextEncoder().encode(pdfjsMain);
    await env.UPLOADS_BUCKET.put(pdfjsAssetKey('pdf.min.mjs'), bytes);
    const ok = await SELF.fetch(path(PDFJS_VERSION, 'pdf.min.mjs'));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(ok.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect((await ok.arrayBuffer()).byteLength).toBe(bytes.byteLength);
    for (const [version, file] of [['5.0.0', 'pdf.min.mjs'], [PDFJS_VERSION, 'pdf.mjs'], [PDFJS_VERSION, '..%2F..%2Fforms%2Fsources'], [PDFJS_VERSION, 'pdf.worker.min.mjs']]) {
      expect((await SELF.fetch(path(version, file))).status).toBe(404);
    }
    await env.UPLOADS_BUCKET.put(pdfjsAssetKey('pdf.min.mjs'), new TextEncoder().encode('alert(1)'));
    expect((await SELF.fetch(path(PDFJS_VERSION, 'pdf.min.mjs'))).status).toBe(404);
  });
});
