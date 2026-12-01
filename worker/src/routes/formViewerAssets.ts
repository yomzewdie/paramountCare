import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { loadPdfjsAsset } from '../services/formViewer';

// GET /form-viewer/pdfjs/:version/:file — the pinned pdf.js library and decoder files
// the in-app form viewer loads (services/formViewer.ts). Public library code
// only: no applicant data, and nothing else is reachable here — an unknown
// file, another version, or a file that no longer matches its pinned
// fingerprint is simply not found.
export const formViewerAssets = new Hono<AppEnv>();

formViewerAssets.get('/pdfjs/:version/:file', async (c) => {
  const asset = await loadPdfjsAsset(c.env.UPLOADS_BUCKET, c.req.param('version'), c.req.param('file'));
  if (!asset) return c.json({ error: 'Not found' }, 404);
  return new Response(asset.bytes, {
    headers: {
      'Content-Type': asset.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
});
