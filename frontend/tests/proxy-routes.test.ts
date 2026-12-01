import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { jsonResponse, mockCookies, stubFetch } from './helpers';

let cookieJar: Record<string, string> = {};
vi.mock('next/headers', () => ({ cookies: async () => mockCookies(cookieJar).cookies() }));

process.env.WORKER_API_BASE_URL = 'https://worker.test';

import { GET as getDocument } from '@/app/api/admin/documents/[applicationId]/[documentId]/route';
import { GET as previewDocument } from '@/app/api/admin/documents/[applicationId]/[documentId]/preview/route';
import { GET as downloadSessionDocument } from '@/app/api/admin/sessions/[sessionId]/documents/[uploadId]/route';
import { GET as previewSessionDocument } from '@/app/api/admin/sessions/[sessionId]/documents/[uploadId]/preview/route';
import { GET as getW4 } from '@/app/api/admin/w4-pdf/[applicationId]/route';
import { GET as getI9 } from '@/app/api/admin/i9-pdf/[applicationId]/route';
import { GET as listInvites, POST as createInvite } from '@/app/api/admin/invites/route';
import { POST as resendInvite } from '@/app/api/admin/invites/[id]/resend/route';
import { POST as revokeInvite } from '@/app/api/admin/invites/[id]/revoke/route';
import { POST as uploadVerifiedLicense } from '@/app/api/admin/verified-license/[applicationId]/route';
import { POST as signOffForm } from '@/app/api/admin/forms/[applicationId]/[formId]/signoff/route';
import { PUT as replaceVerifiedLicense, DELETE as removeVerifiedLicense } from '@/app/api/admin/verified-license/[applicationId]/[documentId]/route';

beforeEach(() => {
  cookieJar = { admin_token: 'admin-jwt-value' };
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const p = <T,>(v: T) => ({ params: Promise.resolve(v) });
const post = (url: string, init: { body?: unknown; headers?: Record<string, string> } = {}) =>
  new NextRequest(`http://localhost:3000${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', host: 'localhost:3000', ...init.headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

describe('protected downloads', () => {
  it('generic document download: forwards only application + numeric document id, with the admin cookie', async () => {
    const f = stubFetch(() => new Response('file-bytes', { headers: { 'content-type': 'image/jpeg', 'content-disposition': 'attachment; filename="check.jpg"' } }));
    const res = await getDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: '42' }));

    expect(res.status).toBe(200);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://worker.test/api/admin/application/APP-1/documents/42/download');
    expect((init!.headers as Record<string, string>).cookie).toBe('admin_token=admin-jwt-value');
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    expect(res.headers.get('content-disposition')).toContain('check.jpg');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await res.text()).toBe('file-bytes');
  });

  it('rejects a non-numeric document id without calling the Worker (no arbitrary key/path)', async () => {
    const f = stubFetch(() => new Response('x'));
    for (const bad of ['abc', '1/../2', 'uploads/2026/x.pdf', '1.5', '']) {
      const res = await getDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: bad }));
      expect(res.status).toBe(400);
    }
    expect(f).not.toHaveBeenCalled();
  });

  it('URL-encodes the application id so it cannot alter the upstream path', async () => {
    const f = stubFetch(() => new Response('x'));
    await getDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: '../../auth/logout-all', documentId: '1' }));
    expect(f.mock.calls[0][0]).toBe('https://worker.test/api/admin/application/..%2F..%2Fauth%2Flogout-all/documents/1/download');
  });

  it.each([
    ['W-4', getW4, '/api/admin/application/APP-1/w4-pdf'],
    ['I-9', getI9, '/api/admin/application/APP-1/i9-pdf'],
  ] as const)('%s download is proxied privately with no-store', async (_name, handler, upstreamPath) => {
    const f = stubFetch(() => new Response('%PDF-1.7', { headers: { 'content-type': 'application/pdf' } }));
    const res = await handler(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1' }));
    expect(res.status).toBe(200);
    expect(f.mock.calls[0][0]).toBe(`https://worker.test${upstreamPath}`);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('content-disposition')).toMatch(/^attachment/);
  });

  it.each([
    ['document', () => getDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'A', documentId: '1' }))],
    ['W-4', () => getW4(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'A' }))],
    ['I-9', () => getI9(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'A' }))],
  ])('%s download without an admin cookie is 401 and never reaches the Worker', async (_n, call) => {
    cookieJar = {};
    const f = stubFetch(() => new Response('x'));
    expect((await call()).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it('relays only the Worker\'s short error string, never a raw upstream body', async () => {
    stubFetch(() => jsonResponse({ error: 'Signed W-4 PDF not found for this application', stack: 'internal-detail' }, 404));
    const res = await getW4(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'A' }));
    expect(res.status).toBe(404);
    const text = await res.text();
    expect(text).toContain('Signed W-4 PDF not found');
    expect(text).not.toContain('internal-detail');
  });

  it('a Worker 403 (non-admin token) is passed through as 403', async () => {
    stubFetch(() => jsonResponse({ error: 'Forbidden' }, 403));
    expect((await getI9(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'A' }))).status).toBe(403);
  });
});

describe('document preview proxy', () => {
  it('forwards application + numeric document id with the admin cookie, keeping the inline disposition', async () => {
    const f = stubFetch(() => new Response('pdf-bytes', { headers: { 'content-type': 'application/pdf', 'content-disposition': 'inline; filename="cpr.pdf"' } }));
    const res = await previewDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: '42' }));

    expect(res.status).toBe(200);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://worker.test/api/admin/application/APP-1/documents/42/preview');
    expect((init!.headers as Record<string, string>).cookie).toBe('admin_token=admin-jwt-value');
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('content-disposition')).toBe('inline; filename="cpr.pdf"');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await res.text()).toBe('pdf-bytes');
  });

  it('passes a rendered Word preview through with the Worker\'s sandbox policy', async () => {
    const csp = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; form-action 'none'; frame-ancestors 'self'";
    stubFetch(() => new Response('<!doctype html><p>Jane</p>', { headers: { 'content-type': 'text/html; charset=utf-8', 'content-disposition': 'inline; filename="resume.docx"', 'content-security-policy': csp } }));
    const res = await previewDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: '5' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(res.headers.get('content-security-policy')).toBe(csp);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await res.text()).toBe('<!doctype html><p>Jane</p>');
  });

  it('never serves HTML without a sandbox policy, even if the upstream header is missing', async () => {
    stubFetch(() => new Response('<p>x</p>', { headers: { 'content-type': 'text/html' } }));
    const res = await previewDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: '5' }));
    expect(res.headers.get('content-security-policy')).toMatch(/^sandbox;.*default-src 'none'/);
    stubFetch(() => new Response('pdf', { headers: { 'content-type': 'application/pdf' } }));
    const pdf = await previewDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: '5' }));
    expect(pdf.headers.get('content-security-policy')).toBeNull();
  });

  it('relays an unreadable Word document (422) with only its short message', async () => {
    stubFetch(() => jsonResponse({ error: 'This Word document could not be displayed. Download the original to open it.' }, 422));
    const res = await previewDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: '5' }));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: 'This Word document could not be displayed. Download the original to open it.' });
  });

  it('relays the Worker refusing to preview a file type (415), with only its short message', async () => {
    stubFetch(() => jsonResponse({ error: 'Preview is not available for this file type.' }, 415));
    const res = await previewDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: '5' }));
    expect(res.status).toBe(415);
    expect(await res.json()).toEqual({ error: 'Preview is not available for this file type.' });
  });

  it('rejects a non-numeric document id, and needs the admin cookie, without calling the Worker', async () => {
    const f = stubFetch(() => new Response('x'));
    for (const bad of ['abc', '1/../2', 'uploads/2026/x.pdf', '']) {
      expect((await previewDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: bad }))).status).toBe(400);
    }
    cookieJar = {};
    expect((await previewDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: 'APP-1', documentId: '1' }))).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it('URL-encodes the application id so it cannot alter the upstream path', async () => {
    const f = stubFetch(() => new Response('x', { headers: { 'content-type': 'image/png' } }));
    await previewDocument(new NextRequest('http://localhost:3000/x'), p({ applicationId: '../../auth/logout-all', documentId: '1' }));
    expect(f.mock.calls[0][0]).toBe('https://worker.test/api/admin/application/..%2F..%2Fauth%2Flogout-all/documents/1/preview');
  });
});

describe('in-progress session document proxies', () => {
  it.each([
    ['preview', previewSessionDocument, 'preview', 'inline; filename="cpr.png"'],
    ['download', downloadSessionDocument, 'download', 'attachment; filename="cpr.png"'],
  ] as const)('%s forwards session + numeric upload id with the admin cookie', async (_label, handler, upstreamPath, disposition) => {
    const f = stubFetch(() => new Response('png-bytes', { headers: { 'content-type': 'image/png', 'content-disposition': disposition } }));
    const res = await handler(new NextRequest('http://localhost:3000/x'), p({ sessionId: 'sess-1', uploadId: '7' }));

    expect(res.status).toBe(200);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe(`https://worker.test/api/admin/sessions/sess-1/documents/7/${upstreamPath}`);
    expect((init!.headers as Record<string, string>).cookie).toBe('admin_token=admin-jwt-value');
    expect(res.headers.get('content-disposition')).toBe(disposition);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await res.text()).toBe('png-bytes');
  });

  it('relays a 415 for a file that cannot be previewed and a 404 for one this session does not have', async () => {
    stubFetch(() => jsonResponse({ error: 'Preview is not available for this file type.' }, 415));
    expect((await previewSessionDocument(new NextRequest('http://localhost:3000/x'), p({ sessionId: 's', uploadId: '1' }))).status).toBe(415);
    stubFetch(() => jsonResponse({ error: 'Document not found for this onboarding session' }, 404));
    const res = await downloadSessionDocument(new NextRequest('http://localhost:3000/x'), p({ sessionId: 's', uploadId: '1' }));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Document not found for this onboarding session' });
  });

  it('rejects a non-numeric upload id or a missing admin cookie without calling the Worker, and encodes the session id', async () => {
    const f = stubFetch(() => new Response('x', { headers: { 'content-type': 'application/pdf' } }));
    for (const handler of [previewSessionDocument, downloadSessionDocument]) {
      for (const bad of ['abc', '1/../2', 'uploads/1/x.pdf', '']) {
        expect((await handler(new NextRequest('http://localhost:3000/x'), p({ sessionId: 's', uploadId: bad }))).status).toBe(400);
      }
    }
    expect(f).not.toHaveBeenCalled();
    await downloadSessionDocument(new NextRequest('http://localhost:3000/x'), p({ sessionId: '../../auth/logout-all', uploadId: '1' }));
    expect(f.mock.calls[0][0]).toBe('https://worker.test/api/admin/sessions/..%2F..%2Fauth%2Flogout-all/documents/1/download');
    cookieJar = {};
    expect((await previewSessionDocument(new NextRequest('http://localhost:3000/x'), p({ sessionId: 's', uploadId: '1' }))).status).toBe(401);
  });
});

describe('invitation proxy routes', () => {
  it('GET list forwards pagination only, with the admin cookie', async () => {
    const f = stubFetch(() => jsonResponse({ data: [], pagination: { page: 1, pageSize: 50, total: 0, totalPages: 0 } }));
    const res = await listInvites(new NextRequest('http://localhost:3000/api/admin/invites?pageSize=50&page=2&evil=1&email=x'));
    expect(res.status).toBe(200);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://worker.test/api/admin/invites?page=2&pageSize=50');
    expect((init!.headers as Record<string, string>).cookie).toBe('admin_token=admin-jwt-value');
  });

  it('POST create forwards {email} and passes emailDelivery "sent" through', async () => {
    const f = stubFetch(() => jsonResponse({ id: 1, email: 'a@example.com', status: 'pending', emailDelivery: 'sent' }, 201));
    const res = await createInvite(post('/api/admin/invites', { body: { email: ' a@example.com ', extra: 'ignored' } }));
    expect(res.status).toBe(201);
    expect((await res.json()).emailDelivery).toBe('sent');
    expect(JSON.parse(String(f.mock.calls[0][1]!.body))).toEqual({ email: 'a@example.com' });
  });

  it('POST create passes emailDelivery "failed" through (invitation preserved)', async () => {
    stubFetch(() => jsonResponse({ id: 2, email: 'b@example.com', status: 'pending', emailDelivery: 'failed' }, 201));
    const res = await createInvite(post('/api/admin/invites', { body: { email: 'b@example.com' } }));
    expect(res.status).toBe(201);
    expect((await res.json()).emailDelivery).toBe('failed');
  });

  it('POST create validates input locally: non-JSON content type → 415, missing email → 422', async () => {
    const f = stubFetch(() => jsonResponse({}, 201));
    const wrongType = new NextRequest('http://localhost:3000/api/admin/invites', {
      method: 'POST', headers: { 'Content-Type': 'text/plain', host: 'localhost:3000' }, body: 'email=a@example.com',
    });
    expect((await createInvite(wrongType)).status).toBe(415);
    expect((await createInvite(post('/api/admin/invites', { body: {} }))).status).toBe(422);
    expect(f).not.toHaveBeenCalled();
  });

  it('POST create relays the Worker\'s conflict message (duplicate outstanding invite)', async () => {
    stubFetch(() => jsonResponse({ error: 'An outstanding invitation already exists for this email — use resend instead', inviteId: 9 }, 409));
    const res = await createInvite(post('/api/admin/invites', { body: { email: 'a@example.com' } }));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toContain('use resend instead');
  });

  it('resend and revoke proxy to the right Worker path', async () => {
    const f = stubFetch(() => jsonResponse({ id: 5, status: 'pending', email: 'a@example.com', emailDelivery: 'sent' }));
    expect((await resendInvite(post('/api/admin/invites/5/resend'), p({ id: '5' }))).status).toBe(200);
    expect(f.mock.calls[0][0]).toBe('https://worker.test/api/admin/invites/5/resend');

    stubFetch(() => jsonResponse({ id: 5, status: 'revoked' }));
    const g = stubFetch(() => jsonResponse({ id: 5, status: 'revoked' }));
    expect((await revokeInvite(post('/api/admin/invites/5/revoke'), p({ id: '5' }))).status).toBe(200);
    expect(g.mock.calls[0][0]).toBe('https://worker.test/api/admin/invites/5/revoke');
  });

  it('rejects a non-numeric invitation id without calling the Worker', async () => {
    const f = stubFetch(() => jsonResponse({}));
    expect((await resendInvite(post('/x'), p({ id: '5/../../x' }))).status).toBe(400);
    expect((await revokeInvite(post('/x'), p({ id: 'abc' }))).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });

  it('state-changing routes reject cross-origin requests', async () => {
    const f = stubFetch(() => jsonResponse({}));
    const evil = { Origin: 'https://evil.example' };
    expect((await createInvite(post('/api/admin/invites', { body: { email: 'a@example.com' }, headers: evil }))).status).toBe(403);
    expect((await resendInvite(post('/x', { headers: evil }), p({ id: '1' }))).status).toBe(403);
    expect((await revokeInvite(post('/x', { headers: evil }), p({ id: '1' }))).status).toBe(403);
    expect(f).not.toHaveBeenCalled();
  });

  it('accepts a same-origin request', async () => {
    stubFetch(() => jsonResponse({ id: 1, emailDelivery: 'sent' }));
    const ok = { Origin: 'http://localhost:3000' };
    expect((await resendInvite(post('/x', { headers: ok }), p({ id: '1' }))).status).toBe(200);
  });

  it('all invitation routes are 401 without an admin cookie and never reach the Worker', async () => {
    cookieJar = {};
    const f = stubFetch(() => jsonResponse({}));
    expect((await listInvites(new NextRequest('http://localhost:3000/api/admin/invites'))).status).toBe(401);
    expect((await createInvite(post('/api/admin/invites', { body: { email: 'a@example.com' } }))).status).toBe(401);
    expect((await resendInvite(post('/x'), p({ id: '1' }))).status).toBe(401);
    expect((await revokeInvite(post('/x'), p({ id: '1' }))).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it('a network failure to the Worker is reported as 502 with a generic message', async () => {
    stubFetch(() => { throw new Error('connect ECONNREFUSED 10.0.0.1:443'); });
    const res = await listInvites(new NextRequest('http://localhost:3000/api/admin/invites'));
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('10.0.0.1');
  });
});

describe('Verified License upload proxy', () => {
  const body = () => {
    const form = new FormData();
    form.append('file', new File(['x'], 'v.pdf', { type: 'application/pdf' }));
    return form;
  };
  const upload = (headers: Record<string, string> = {}) =>
    new NextRequest('http://localhost:3000/api/admin/verified-license/APP-1', { method: 'POST', body: body(), headers });
  const params = Promise.resolve({ applicationId: 'APP-1' });

  it('forwards the file to the Worker as the signed-in admin', async () => {
    const f = stubFetch(() => jsonResponse({ docType: 'verified_license' }, 201));
    const res = await uploadVerifiedLicense(upload(), { params });
    expect(res.status).toBe(201);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/api/admin/application/APP-1/verified-license');
    expect((init.headers as Record<string, string>).cookie).toContain('admin_token=');
    expect((init.headers as Record<string, string>)['Content-Type']).toContain('multipart/form-data');
  });

  it('rejects a cross-origin request, and never reaches the Worker', async () => {
    const f = stubFetch(() => jsonResponse({}));
    expect((await uploadVerifiedLicense(upload({ Origin: 'https://evil.example' }), { params })).status).toBe(403);
    expect(f).not.toHaveBeenCalled();
  });

  it('is 401 without an admin cookie', async () => {
    cookieJar = {};
    const f = stubFetch(() => jsonResponse({}));
    expect((await uploadVerifiedLicense(upload(), { params })).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it('relays only the Worker error message', async () => {
    stubFetch(() => jsonResponse({ error: 'A verified license must be a PDF, JPG, or PNG file.', detail: 'secret' }, 415));
    const res = await uploadVerifiedLicense(upload(), { params });
    expect(res.status).toBe(415);
    expect(await res.text()).not.toContain('secret');
  });

  describe('replace and remove', () => {
    const docParams = (documentId = '7') => ({ params: Promise.resolve({ applicationId: 'APP-1', documentId }) });
    const replaceReq = (headers: Record<string, string> = {}) =>
      new NextRequest('http://localhost:3000/api/admin/verified-license/APP-1/7', { method: 'PUT', body: body(), headers });
    const removeReq = (headers: Record<string, string> = {}) =>
      new NextRequest('http://localhost:3000/api/admin/verified-license/APP-1/7', { method: 'DELETE', headers });

    it('forwards a replacement as PUT and a removal as DELETE, by document id', async () => {
      const f = stubFetch(() => jsonResponse({ success: true }));
      expect((await replaceVerifiedLicense(replaceReq(), docParams())).status).toBe(200);
      expect((await removeVerifiedLicense(removeReq(), docParams())).status).toBe(200);
      const calls = f.mock.calls as unknown as [string, RequestInit][];
      expect(calls[0][0]).toContain('/api/admin/application/APP-1/verified-license/7');
      expect(calls[0][1].method).toBe('PUT');
      expect(calls[1][1].method).toBe('DELETE');
    });

    it('rejects cross-origin requests and non-numeric ids without reaching the Worker', async () => {
      const f = stubFetch(() => jsonResponse({}));
      const evil = { Origin: 'https://evil.example' };
      expect((await replaceVerifiedLicense(replaceReq(evil), docParams())).status).toBe(403);
      expect((await removeVerifiedLicense(removeReq(evil), docParams())).status).toBe(403);
      expect((await removeVerifiedLicense(removeReq(), docParams('../7'))).status).toBe(400);
      expect(f).not.toHaveBeenCalled();
    });

    it('is 401 without an admin cookie', async () => {
      cookieJar = {};
      const f = stubFetch(() => jsonResponse({}));
      expect((await replaceVerifiedLicense(replaceReq(), docParams())).status).toBe(401);
      expect((await removeVerifiedLicense(removeReq(), docParams())).status).toBe(401);
      expect(f).not.toHaveBeenCalled();
    });
  });
});

describe('PCS Representative signoff proxy', () => {
  it('forwards only the revision and name to the encoded Worker path, with the admin cookie', async () => {
    const f = stubFetch(() => jsonResponse({ reviewedForm: { formId: 'skills_checklist_icu', revision: 1 } }, 201));
    const res = await signOffForm(post('/x', { body: { revision: 1, reviewerName: 'Pat Staff', extra: 'dropped' } }), p({ applicationId: 'PCS/1', formId: 'skills_checklist_icu' }));
    expect(res.status).toBe(201);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://worker.test/api/admin/application/PCS%2F1/forms/skills_checklist_icu/signoff');
    expect(JSON.parse(String(init!.body))).toEqual({ revision: 1, reviewerName: 'Pat Staff' });
    expect((init!.headers as Record<string, string>).cookie).toBe('admin_token=admin-jwt-value');
  });

  it('rejects a malformed body, a cross-origin request or a missing admin cookie without calling the Worker', async () => {
    const f = stubFetch(() => jsonResponse({}));
    expect((await signOffForm(post('/x', { body: { revision: '1', reviewerName: 'x' } }), p({ applicationId: 'A', formId: 'f' }))).status).toBe(400);
    expect((await signOffForm(post('/x', { body: { revision: 1, reviewerName: 'x' }, headers: { Origin: 'https://evil.example' } }), p({ applicationId: 'A', formId: 'f' }))).status).toBe(403);
    cookieJar = {};
    expect((await signOffForm(post('/x', { body: { revision: 1, reviewerName: 'x' } }), p({ applicationId: 'A', formId: 'f' }))).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it('relays the Worker\'s conflict (already signed off)', async () => {
    stubFetch(() => jsonResponse({ error: 'This copy has already been signed off.' }, 409));
    const res = await signOffForm(post('/x', { body: { revision: 1, reviewerName: 'Pat' } }), p({ applicationId: 'A', formId: 'skills_checklist_icu' }));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('This copy has already been signed off.');
  });
});
