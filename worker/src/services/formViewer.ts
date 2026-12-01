import { sha256Hex } from './formSources';

// ── In-app viewing of an original PCS source PDF ─────────────────────────────
//
// The mobile app shows a source PDF in its existing WebView. iOS can render a
// PDF natively but Android's WebView cannot, so both use the same page: a
// small viewer this Worker serves to the signed-in applicant, with the
// assigned PDF embedded in it, rendered by pdf.js (Mozilla, Apache-2.0)
// served from this same origin — no third-party viewer, no public document
// URL, nothing fetched from anywhere else (the content policy forbids it).
//
// The pdf.js library files themselves are public code with nothing about
// any applicant in them; ops puts them in the private bucket like the I-9
// template, and they are served only if they hash to the exact build pinned
// here (the version the Worker's own tests use).

export const PDFJS_VERSION = '5.7.284';

// The library, and the image decoders pdf.js loads for scanned documents
// (JBIG2, JPEG 2000, colour profiles) with their no-WebAssembly fallbacks —
// without these a scanned page's image silently fails to decode.
// `dir` is where each file sits in the pdfjs-dist package.
export const PDFJS_FILES: Readonly<Record<string, { sha256: string; dir: 'build' | 'wasm'; contentType: string }>> = {
  'pdf.min.mjs': { sha256: 'b0fc97331dc1fc03c4a381ebdd88f751a4d12de4ec97fa1faf18bb37721a4b5b', dir: 'build', contentType: 'text/javascript; charset=utf-8' },
  'pdf.worker.min.mjs': { sha256: '52fadd5b81b6abd1eb665bab0c3749a8ad6a293fcb6ee9d9e0309f29d4f82619', dir: 'build', contentType: 'text/javascript; charset=utf-8' },
  'jbig2.wasm': { sha256: 'e6bee67724a7b5436fe8162638e3708cfc8d52b6342db69a49715e30ff27cfdc', dir: 'wasm', contentType: 'application/wasm' },
  'openjpeg.wasm': { sha256: '004a0e62db930ba9ff2a22212f4554d0bb57a0635a8287caf70f98117cee14ba', dir: 'wasm', contentType: 'application/wasm' },
  'qcms_bg.wasm': { sha256: 'bfdaeb649178748e54bcdaa819bcd5c5c5a4278c8eaaf5feb5a26071e1c25bfc', dir: 'wasm', contentType: 'application/wasm' },
  'jbig2_nowasm_fallback.js': { sha256: '04c795a6657a4553a64b781ea3e85256203d913c3b71b72b85fa3ce00622f458', dir: 'wasm', contentType: 'text/javascript; charset=utf-8' },
  'openjpeg_nowasm_fallback.js': { sha256: '0f998419819da4491d8302222aa9e2ff2494685641aa2a6c21c3760c29f3e319', dir: 'wasm', contentType: 'text/javascript; charset=utf-8' },
};

/** assets/pdfjs/<version>/<file> in the private bucket. */
export const pdfjsAssetKey = (file: string) => `assets/pdfjs/${PDFJS_VERSION}/${file}`;

/** The public path the viewer page loads a pdf.js file from. */
export const pdfjsPublicPath = (file: string) => `/form-viewer/pdfjs/${PDFJS_VERSION}/${file}`;

/** One pinned pdf.js file, or null for anything else (unknown name, other version, missing or altered). */
export async function loadPdfjsAsset(bucket: R2Bucket, version: string, file: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; contentType: string } | null> {
  const pinned = version === PDFJS_VERSION && Object.prototype.hasOwnProperty.call(PDFJS_FILES, file) ? PDFJS_FILES[file] : null;
  if (!pinned) return null;
  const obj = await bucket.get(pdfjsAssetKey(file));
  if (!obj) return null;
  const bytes = new Uint8Array(await obj.arrayBuffer());
  if ((await sha256Hex(bytes)) !== pinned.sha256) {
    console.error('[formViewer] pdf.js asset does not match its pinned fingerprint; refusing it', { file });
    return null;
  }
  return { bytes, contentType: pinned.contentType };
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** A fresh nonce for the page's one inline script. */
export function viewerNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return toBase64(bytes).replace(/[+/=]/g, '');
}

/** The content policy: same-origin pdf.js only, the inline script only by nonce, nothing external. */
export function viewerContentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'none'",
    // 'wasm-unsafe-eval' lets the page compile pdf.js's own decoders (served
    // from this origin, pinned) — not general eval.
    `script-src 'self' 'nonce-${nonce}' 'wasm-unsafe-eval'`,
    "worker-src 'self'",
    "img-src data: blob:",
    "font-src data: blob:",
    "style-src 'unsafe-inline'",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/**
 * The viewer page for one source PDF. Pages are laid out at their real
 * proportions straight away but drawn only as they come near the screen, and
 * released again when far away, so even a long scanned document (the 73-page
 * JCAHO Handbook) stays within a phone's memory. It tells the app
 * (window.ReactNativeWebView.postMessage) "loaded" — with the form and source
 * version, so the app only offers signing for the version shown — only once
 * the whole document has been read and every one of its pages is available
 * (the first one drawn); otherwise "error". Showing a document is not a
 * record that anyone read it: the applicant's acknowledgement and signature
 * are that record.
 */
export function renderViewerPage(p: { title: string; formId: string; sourceVersion: number; pdfBytes: Uint8Array; nonce: string }): string {
  const meta = JSON.stringify({ formId: p.formId, sourceVersion: p.sourceVersion }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=4, user-scalable=yes">
<title>${escapeHtml(p.title)}</title>
<style>
  html, body { margin: 0; padding: 0; background: #e5e7eb; }
  #pages { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 12px 0 24px; }
  .page { position: relative; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.2); }
  .page canvas { display: block; width: 100%; height: 100%; }
  .page .note { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font: 13px -apple-system, system-ui, sans-serif; color: #6b7280; }
  #status { font: 15px -apple-system, system-ui, sans-serif; color: #374151; text-align: center; padding: 32px 16px; }
</style>
</head><body>
<div id="status" role="status" aria-live="polite">Loading ${escapeHtml(p.title)}…</div>
<div id="pages" aria-label="${escapeHtml(p.title)}"></div>
<script id="pdf-data" type="application/octet-stream">${toBase64(p.pdfBytes)}</script>
<script type="module" nonce="${p.nonce}">
  const meta = ${meta};
  const post = (message) => { try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ ...meta, ...message })); } catch (_) {} };
  const status = document.getElementById('status');
  const container = document.getElementById('pages');
  // Sharp enough to read, capped so a long scan can't exhaust memory.
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.min(window.innerWidth, 900) - 16;
  try {
    const pdfjs = await import('${pdfjsPublicPath('pdf.min.mjs')}');
    pdfjs.GlobalWorkerOptions.workerSrc = '${pdfjsPublicPath('pdf.worker.min.mjs')}';
    const raw = atob(document.getElementById('pdf-data').textContent.trim());
    const data = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
    const doc = await pdfjs.getDocument({ data, isEvalSupported: false, enableXfa: false, wasmUrl: '/form-viewer/pdfjs/${PDFJS_VERSION}/' }).promise;

    // Every page must be available before the document counts as shown.
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) pages.push(await doc.getPage(n));

    const slots = pages.map((page, i) => {
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const box = document.createElement('div');
      box.className = 'page';
      box.style.width = Math.floor(base.width * scale) + 'px';
      box.style.height = Math.floor(base.height * scale) + 'px';
      box.setAttribute('role', 'img');
      box.setAttribute('aria-label', 'Page ' + (i + 1) + ' of ' + doc.numPages + ' of ' + ${JSON.stringify(p.title).replace(/</g, '\\u003c')});
      container.appendChild(box);
      return { page, box, scale, canvas: null, task: null };
    });

    async function draw(slot) {
      if (slot.canvas || slot.task) return;
      const viewport = slot.page.getViewport({ scale: slot.scale * ratio });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      slot.task = slot.page.render({ canvasContext: canvas.getContext('2d'), viewport });
      try {
        await slot.task.promise;
        slot.box.replaceChildren(canvas);
        slot.canvas = canvas;
      } catch (error) {
        if (!error || error.name !== 'RenderingCancelledException') {
          const note = document.createElement('div');
          note.className = 'note';
          note.textContent = 'This page could not be displayed.';
          slot.box.replaceChildren(note);
        }
      } finally {
        slot.task = null;
      }
    }

    function release(slot) {
      if (slot.task) { slot.task.cancel(); slot.task = null; }
      if (slot.canvas) { slot.canvas.width = 0; slot.canvas.height = 0; slot.canvas = null; slot.box.replaceChildren(); slot.page.cleanup(); }
    }

    // Draw what's on or near screen; free what's far away.
    const near = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const slot = slots[Number(entry.target.dataset.index)];
        if (entry.isIntersecting) draw(slot); else release(slot);
      }
    }, { rootMargin: '1200px 0px' });
    slots.forEach((slot, i) => { slot.box.dataset.index = String(i); near.observe(slot.box); });

    await draw(slots[0]);
    if (!slots[0].canvas) throw new Error('first page could not be drawn');
    status.remove();

    // Before reporting the document shown, every page is drawn once at
    // thumbnail size (and discarded): a page that fails to render, or paints
    // an image that comes out completely blank — pdf.js only warns when an
    // image can't be decoded — means the document is NOT fully available.
    const IMAGE_OPS = new Set([pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageXObjectRepeat]);
    for (let i = 0; i < slots.length; i++) {
      const page = slots[i].page;
      const thumb = page.getViewport({ scale: 0.2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(thumb.width));
      canvas.height = Math.max(1, Math.floor(thumb.height));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      await page.render({ canvasContext: ctx, viewport: thumb }).promise;
      const ops = await page.getOperatorList();
      if (ops.fnArray.some((fn) => IMAGE_OPS.has(fn))) {
        const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let ink = false;
        for (let k = 0; k < px.length; k += 4) { if (px[k] < 235 || px[k + 1] < 235 || px[k + 2] < 235) { ink = true; break; } }
        if (!ink) throw new Error('an image on page ' + (i + 1) + ' could not be decoded');
      }
      canvas.width = 0; canvas.height = 0;
    }
    post({ type: 'loaded', pages: doc.numPages });
  } catch (error) {
    status.textContent = 'This form could not be displayed. Please go back and try again.';
    post({ type: 'error' });
  }
</script>
</body></html>`;
}
