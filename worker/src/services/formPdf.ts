import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

// ── Completing an official PCS source PDF ────────────────────────────────────
//
// The PCS forms are flat PDFs (no AcroForm fields), so a completed form is the
// ORIGINAL source pages with the applicant's values drawn onto them at
// measured positions (formLayouts.ts) — the source stays the visual source of
// truth; nothing is re-typeset. Every completed form also carries a short
// certification line naming the form, its source version and fingerprint,
// so the record says exactly which approved template was signed.
//
// Deterministic and I/O-free like generateW4Pdf: a placement that does not
// fit the source (wrong page) throws, so a broken layout fails loudly and
// never produces a partly-filled "signed" record.

export interface TextPlacement { kind: 'text'; field: string; page: number; x: number; y: number; maxWidth: number; size?: number }
export interface CheckPlacement { kind: 'check'; field: string; page: number; x: number; y: number; size?: number }
export interface SignaturePlacement { kind: 'signature'; page: number; x: number; y: number; width: number; height: number }
/** An ellipse around a printed choice (the checklists say "Please CIRCLE"); centre x, y. */
export interface CirclePlacement { kind: 'circle'; field: string; page: number; x: number; y: number; rx: number; ry: number }
export type FormPlacement = TextPlacement | CheckPlacement | SignaturePlacement | CirclePlacement;

export interface FormLayout {
  formId: string;
  /** The source version these positions were measured on. */
  sourceVersion: number;
  placements: FormPlacement[];
  /** Staff-only fields (the PCS Representative line), stamped only on a signoff copy. */
  reviewerPlacements?: FormPlacement[];
}

export interface CompletedFormInput {
  /** Text fields by name (e.g. applicantName, signedDate), and check fields as booleans. */
  values: Record<string, string | boolean>;
  signature: { typedName: string; drawnPngDataUrl?: string | null };
  certification: { applicantName: string; signedAt: string; formTitle: string; sourceVersion: number; sourceSha256: string };
}

const BLACK = rgb(0, 0, 0);
const GREY = rgb(0.35, 0.35, 0.35);
const DEFAULT_SIZE = 11;

/** A character the fallback (WinAnsi) font can't encode becomes "?" rather than failing the form. */
function encodable(font: PDFFont, raw: string): string {
  const text = (raw ?? '').replace(/[\r\n\t]+/g, ' ').trim();
  try {
    font.encodeText(text);
    return text;
  } catch {
    return Array.from(text).map((ch) => { try { font.encodeText(ch); return ch; } catch { return '?'; } }).join('');
  }
}

function drawFitted(page: PDFPage, font: PDFFont, raw: string, x: number, y: number, maxWidth: number, size = DEFAULT_SIZE, color = BLACK): void {
  const text = encodable(font, raw);
  if (!text) return;
  const width = font.widthOfTextAtSize(text, size);
  const fitted = width > maxWidth ? Math.max(5, (size * maxWidth) / width) : size;
  page.drawText(text, { x, y, size: fitted, font, color });
}

/** A check mark drawn as two strokes — no glyph, so no font can lack it. */
function drawCheck(page: PDFPage, x: number, y: number, size: number): void {
  page.drawLine({ start: { x, y: y + size * 0.45 }, end: { x: x + size * 0.35, y }, thickness: 1.4, color: BLACK });
  page.drawLine({ start: { x: x + size * 0.35, y }, end: { x: x + size, y: y + size }, thickness: 1.4, color: BLACK });
}

function pngBytes(dataUrl: string | null | undefined): Uint8Array | null {
  const prefix = 'data:image/png;base64,';
  if (!dataUrl || !dataUrl.startsWith(prefix)) return null;
  try {
    const binary = atob(dataUrl.slice(prefix.length));
    return Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
}

async function embedUnicodeFont(pdfDoc: PDFDocument, bytes?: Uint8Array | null): Promise<PDFFont | null> {
  if (!bytes || bytes.byteLength === 0) return null;
  try {
    pdfDoc.registerFontkit(fontkit);
    return await pdfDoc.embedFont(bytes, { subset: true });
  } catch (e) {
    console.error('[formPdf] Unicode font embed failed — falling back to standard fonts:', e);
    return null;
  }
}

export async function renderCompletedForm(
  sourceBytes: Uint8Array,
  layout: FormLayout,
  input: CompletedFormInput,
  unicodeFontBytes?: Uint8Array | null,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  for (const p of layout.placements) {
    if (!Number.isInteger(p.page) || p.page < 1 || p.page > pages.length) {
      throw new Error(`Form layout ${layout.formId}@v${layout.sourceVersion} places a field on page ${p.page}, but the source has ${pages.length}`);
    }
  }

  const unicode = await embedUnicodeFont(pdfDoc, unicodeFontBytes);
  const regular = unicode ?? await pdfDoc.embedFont(StandardFonts.Helvetica);
  const signatureFont = unicode ?? await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const drawn = pngBytes(input.signature.drawnPngDataUrl);
  const signatureImage = drawn ? await pdfDoc.embedPng(drawn) : null;

  for (const p of layout.placements) {
    const page = pages[p.page - 1];
    if (p.kind === 'text') {
      const value = input.values[p.field];
      if (typeof value === 'string') drawFitted(page, regular, value, p.x, p.y, p.maxWidth, p.size);
    } else if (p.kind === 'check') {
      if (input.values[p.field] === true) drawCheck(page, p.x, p.y, p.size ?? 9);
    } else if (p.kind === 'circle') {
      if (input.values[p.field] === true) page.drawEllipse({ x: p.x, y: p.y, xScale: p.rx, yScale: p.ry, borderColor: BLACK, borderWidth: 1.3 });
    } else if (signatureImage) {
      const scale = Math.min(p.width / signatureImage.width, p.height / signatureImage.height);
      page.drawImage(signatureImage, { x: p.x, y: p.y, width: signatureImage.width * scale, height: signatureImage.height * scale });
    } else {
      drawFitted(page, signatureFont, input.signature.typedName, p.x, p.y + 2, p.width, 14);
    }
  }

  const c = input.certification;
  const last = pages[pages.length - 1];
  drawFitted(
    last, regular,
    `Signed electronically by ${c.applicantName} on ${c.signedAt} via Paramount Care onboarding · ${c.formTitle} · source v${c.sourceVersion} (${c.sourceSha256.slice(0, 12)})`,
    36, 16, last.getWidth() - 72, 7, GREY,
  );

  pdfDoc.setTitle(`${c.formTitle} (completed)`);
  pdfDoc.setSubject(`${layout.formId}@v${layout.sourceVersion}`);
  pdfDoc.setProducer('Paramount Care onboarding');
  return pdfDoc.save();
}

/**
 * The PCS Representative's signoff copy: the applicant-signed PDF, unchanged,
 * with the staff name and date added on the source's own reviewer line and a
 * certification line naming who reviewed it and when. A new document — the
 * applicant's signed copy is never altered.
 */
export async function renderReviewerSignoff(
  applicantSignedPdf: Uint8Array,
  layout: FormLayout,
  input: { reviewerName: string; reviewerDate: string; certification: string },
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(applicantSignedPdf, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const placements = layout.reviewerPlacements ?? [];
  if (placements.length === 0) throw new Error(`Form layout ${layout.formId}@v${layout.sourceVersion} has no reviewer line`);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  for (const p of placements) {
    if (!Number.isInteger(p.page) || p.page < 1 || p.page > pages.length || p.kind !== 'text') throw new Error(`Reviewer placement out of range for ${layout.formId}`);
    const value = p.field === 'reviewerName' ? input.reviewerName : p.field === 'reviewerDate' ? input.reviewerDate : '';
    drawFitted(pages[p.page - 1], font, value, p.x, p.y, p.maxWidth, p.size);
  }
  const last = pages[pages.length - 1];
  drawFitted(last, font, input.certification, 36, 7, last.getWidth() - 72, 7, GREY);
  return pdfDoc.save();
}
