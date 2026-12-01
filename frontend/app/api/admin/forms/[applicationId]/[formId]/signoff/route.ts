import { NextRequest } from 'next/server';
import { isCrossOrigin, jsonError, proxyAdminJson } from '@/lib/admin-proxy';

// Records a PCS Representative signoff of a completed skills checklist (Worker
// POST /api/admin/application/:id/forms/:formId/signoff). The Worker authorizes
// the admin, writes a separate write-once signoff copy and audits it.
export async function POST(req: NextRequest, { params }: { params: Promise<{ applicationId: string; formId: string }> }) {
  if (isCrossOrigin(req)) return jsonError('Forbidden', 403);
  const { applicationId, formId } = await params;
  const body = (await req.json().catch(() => null)) as { revision?: unknown; reviewerName?: unknown } | null;
  if (!body || typeof body.revision !== 'number' || typeof body.reviewerName !== 'string') return jsonError('Invalid request', 400);
  return proxyAdminJson(`/api/admin/application/${encodeURIComponent(applicationId)}/forms/${encodeURIComponent(formId)}/signoff`, {
    method: 'POST', body: { revision: body.revision, reviewerName: body.reviewerName },
  });
}
