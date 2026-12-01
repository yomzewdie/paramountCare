import { NextRequest } from 'next/server';
import { isCrossOrigin, jsonError, proxyAdminJson } from '@/lib/admin-proxy';

// Generates an application's missing signed PDFs (Worker POST
// /api/admin/application/:id/artifacts/repair). The Worker authorizes the
// admin and runs the same idempotent, write-once repair an applicant retry would.
export async function POST(req: NextRequest, { params }: { params: Promise<{ applicationId: string }> }) {
  if (isCrossOrigin(req)) return jsonError('Forbidden', 403);
  const { applicationId } = await params;
  return proxyAdminJson(`/api/admin/application/${encodeURIComponent(applicationId)}/artifacts/repair`, { method: 'POST' });
}
