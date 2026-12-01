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

/** How long the document may take to open and draw its first page before the
 * viewer reports an error instead of staying on "Loading…". Generous: the
 * 73-page scanned handbook opens in a few seconds even on a phone. */
export const VIEWER_OPEN_TIMEOUT_MS = 60_000;

/**
 * The viewer page for one source PDF. Pages are laid out at their real
 * proportions straight away but drawn only as they come near the screen, and
 * released again when far away.
 *
 * Memory is the constraint on a phone: a scanned page decodes to a full-size
 * bitmap (each page of the 73-page JCAHO Handbook is 1653×2127, ~14 MB), and
 * pdf.js keeps a page's decoded images until that page is cleaned up. Holding
 * them for every page reached ~2.2 GB in WebKit — far above what iOS allows a
 * WKWebView content process, which iOS then terminates, leaving a blank white
 * view. So every page is cleaned up as soon as it has been drawn (its canvas
 * keeps the pixels) or checked, keeping roughly one decoded page in memory.
 *
 * It tells the app (window.ReactNativeWebView.postMessage) "loaded" — with the
 * form and source version, so the app only offers signing for the version
 * shown — only once the whole document has been read and EVERY page has been
 * drawn once and found not blank (a page that should show something but comes
 * out completely white — e.g. an image that couldn't be decoded, which pdf.js
 * only warns about — counts as a failure); otherwise "error". A loading
 * indicator, then a "Checking page n of N" bar, stay on screen until then.
 * Showing a document is not a record that anyone read it: the applicant's
 * acknowledgement and signature are that record.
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
  /* Every page fills the available width (up to 900px) with the same 10px
     margin on every side and between pages; its height follows from its own
     proportions (aspect-ratio), so a page is never stretched or cropped. */
  #pages { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 10px 0 24px; }
  .page { position: relative; box-sizing: border-box; width: calc(100% - 20px); max-width: 900px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.2); overflow: hidden; }
  .page canvas { display: block; width: 100%; height: 100%; }
  .page .note { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font: 13px -apple-system, system-ui, sans-serif; color: #6b7280; }
  #status { font: 15px -apple-system, system-ui, sans-serif; color: #374151; text-align: center; padding: 32px 16px; display: flex; flex-direction: column; align-items: center; gap: 12px; }
  #status.bar { position: sticky; top: 0; z-index: 1; padding: 8px 12px; flex-direction: row; justify-content: center; font-size: 13px; background: rgba(255,255,255,.95); border-bottom: 1px solid #d1d5db; }
  #status.failed .spinner { display: none; }
  .spinner { width: 28px; height: 28px; border: 3px solid #cbd5e1; border-top-color: #4f46e5; border-radius: 50%; animation: spin .9s linear infinite; }
  #status.bar .spinner { width: 14px; height: 14px; border-width: 2px; }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
</head><body>
<div id="status" role="status" aria-live="polite"><div class="spinner" aria-hidden="true"></div><span id="status-text">Loading ${escapeHtml(p.title)}…</span></div>
<div id="pages" aria-label="${escapeHtml(p.title)}"></div>
<script id="pdf-data" type="application/octet-stream">${toBase64(p.pdfBytes)}</script>
<script type="module" nonce="${p.nonce}">
  const meta = ${meta};
  const post = (message) => { try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ ...meta, ...message })); } catch (_) {} };
  const status = document.getElementById('status');
  const statusText = document.getElementById('status-text');
  const container = document.getElementById('pages');
  // Pages are drawn at the screen's own pixel density — and, after a pinch
  // zoom, re-drawn sharper for what is on screen — but never wider than
  // MAX_CANVAS_WIDTH device pixels, so a long scan can't exhaust memory.
  const MAX_CANVAS_WIDTH = 2048;
  const zoom = () => (window.visualViewport && window.visualViewport.scale > 1 ? window.visualViewport.scale : 1);
  const scaleFor = (slot, onScreen) => Math.min(slot.box.clientWidth * (window.devicePixelRatio || 1) * (onScreen ? zoom() : 1), MAX_CANVAS_WIDTH) / slot.baseWidth;

  let finished = false;
  function fail(reason) {
    if (finished) return;
    finished = true;
    status.className = 'failed';
    statusText.textContent = 'This form could not be displayed. Please go back and try again.';
    post({ type: 'error', reason });
  }
  // Never leave the applicant on an endless "Loading…": if the document hasn't
  // opened and drawn its first page in time, report it.
  const openTimer = setTimeout(() => fail('timeout'), ${VIEWER_OPEN_TIMEOUT_MS});

  // Whether any pixel is darker than near-white.
  function hasInk(ctx, w, h) {
    const px = ctx.getImageData(0, 0, w, h).data;
    for (let k = 0; k < px.length; k += 4) { if (px[k] < 235 || px[k + 1] < 235 || px[k + 2] < 235) return true; }
    return false;
  }

  try {
    const pdfjs = await import('${pdfjsPublicPath('pdf.min.mjs')}');
    pdfjs.GlobalWorkerOptions.workerSrc = '${pdfjsPublicPath('pdf.worker.min.mjs')}';
    const dataEl = document.getElementById('pdf-data');
    const b64 = dataEl.textContent.trim();
    dataEl.remove(); // the embedded copy is no longer needed
    let data;
    if (typeof Uint8Array.fromBase64 === 'function') data = Uint8Array.fromBase64(b64);
    else {
      const raw = atob(b64);
      data = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
    }
    const doc = await pdfjs.getDocument({ data, isEvalSupported: false, enableXfa: false, wasmUrl: '/form-viewer/pdfjs/${PDFJS_VERSION}/' }).promise;

    // Every page must be available before the document counts as shown.
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) pages.push(await doc.getPage(n));

    const slots = pages.map((page, i) => {
      const base = page.getViewport({ scale: 1 });
      const box = document.createElement('div');
      box.className = 'page';
      box.style.aspectRatio = base.width + ' / ' + base.height;
      box.setAttribute('role', 'img');
      box.setAttribute('aria-label', 'Page ' + (i + 1) + ' of ' + doc.numPages + ' of ' + ${JSON.stringify(p.title).replace(/</g, '\\u003c')});
      container.appendChild(box);
      return { page, box, baseWidth: base.width, canvas: null, scale: 0, task: null };
    });

    // Draws a page (or re-draws it sharper after a zoom); the old canvas stays
    // on screen until the new one is ready.
    async function draw(slot, onScreen = false) {
      if (slot.task) return;
      const scale = scaleFor(slot, onScreen);
      // Keep a canvas that is about right; re-draw one clearly too soft (zoomed in) or far too large (zoomed back out).
      if (slot.canvas && scale <= slot.scale * 1.1 && scale >= slot.scale * 0.5) return;
      const viewport = slot.page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas available');
      slot.task = slot.page.render({ canvasContext: ctx, viewport });
      try {
        await slot.task.promise;
        if (slot.canvas) { slot.canvas.width = 0; slot.canvas.height = 0; }
        slot.box.replaceChildren(canvas);
        slot.canvas = canvas;
        slot.scale = scale;
      } catch (error) {
        if (!error || error.name !== 'RenderingCancelledException') {
          const note = document.createElement('div');
          note.className = 'note';
          note.textContent = 'This page could not be displayed.';
          slot.box.replaceChildren(note);
        }
      } finally {
        slot.task = null;
        // The canvas holds the pixels; drop the page's decoded images.
        slot.page.cleanup();
      }
    }

    function release(slot) {
      if (slot.task) { slot.task.cancel(); slot.task = null; }
      if (slot.canvas) { slot.canvas.width = 0; slot.canvas.height = 0; slot.canvas = null; slot.scale = 0; slot.box.replaceChildren(); slot.page.cleanup(); }
    }

    // After a pinch zoom (or a width change) settles, re-draw the pages
    // actually on screen at the new sharpness; others stay as they are.
    const onScreen = new Set();
    const visible = new IntersectionObserver((entries) => {
      for (const entry of entries) { if (entry.isIntersecting) onScreen.add(entry.target); else onScreen.delete(entry.target); }
      if (zoom() > 1) sharpen(); // scrolled while zoomed: sharpen what came into view
    });
    let settle = 0;
    const sharpen = () => {
      clearTimeout(settle);
      settle = setTimeout(() => { for (const slot of slots) if (onScreen.has(slot.box)) draw(slot, true).catch(() => {}); }, 250);
    };
    if (window.visualViewport) window.visualViewport.addEventListener('resize', sharpen);
    window.addEventListener('resize', sharpen);

    // Draw what's on or near screen; free what's far away.
    const near = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const slot = slots[Number(entry.target.dataset.index)];
        if (entry.isIntersecting) draw(slot).catch(() => {}); else release(slot);
      }
    }, { rootMargin: '1200px 0px' });

    await draw(slots[0]);
    if (!slots[0].canvas) throw new Error('first page could not be drawn');
    slots.forEach((slot, i) => { slot.box.dataset.index = String(i); near.observe(slot.box); visible.observe(slot.box); });
    clearTimeout(openTimer);
    if (finished) throw new Error('timed out');
    status.className = 'bar';
    statusText.textContent = 'Checking page 1 of ' + doc.numPages + '…';

    // Before reporting the document shown, every page is drawn once at
    // thumbnail size (and discarded) and must not come out blank. A page that
    // is completely white is accepted only when it genuinely draws nothing (no
    // image or text): otherwise something on it failed to render.
    const DRAWING_OPS = new Set([
      pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageXObjectRepeat, pdfjs.OPS.paintImageMaskXObject,
      pdfjs.OPS.showText, pdfjs.OPS.showSpacedText, pdfjs.OPS.nextLineShowText, pdfjs.OPS.nextLineSetSpacingShowText,
    ]);
    for (let i = 0; i < slots.length; i++) {
      statusText.textContent = 'Checking page ' + (i + 1) + ' of ' + doc.numPages + '…';
      const page = slots[i].page;
      const thumb = page.getViewport({ scale: 0.2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(thumb.width));
      canvas.height = Math.max(1, Math.floor(thumb.height));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('no canvas available');
      await page.render({ canvasContext: ctx, viewport: thumb }).promise;
      if (!hasInk(ctx, canvas.width, canvas.height)) {
        const ops = await page.getOperatorList();
        if (ops.fnArray.some((fn) => DRAWING_OPS.has(fn))) throw new Error('page ' + (i + 1) + ' came out blank');
      }
      canvas.width = 0; canvas.height = 0;
      // Release this page's decoded images unless it is on screen being drawn
      // (draw() cleans up itself once it finishes).
      if (!slots[i].task) page.cleanup();
    }
    if (!finished) {
      finished = true;
      status.remove();
      post({ type: 'loaded', pages: doc.numPages });
    }
  } catch (error) {
    clearTimeout(openTimer);
    fail('render');
  }
</script>
</body></html>`;
}
