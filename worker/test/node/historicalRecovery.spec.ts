import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { formAnswerFieldValues, formContent, getOnboardingForm, type ChecklistContent } from '@pcs/shared';
import { renderFormVersion } from '../../src/services/completedForms';
import { formLayout } from '../../src/services/formLayouts';
import { SYNTHETIC_RICH_CHECKLIST_V1_BASE64, SYNTHETIC_RICH_CHECKLIST_V2_BASE64 } from '../fixtures/syntheticFormFixture';

// Recovering a missing signed PDF for a checklist with two rating columns, an
// optional in-row Yes/No and an optional text table (the OR / Med-Surg / RRT
// shapes), on the synthetic two-version "rich" checklist: the copy is always
// rebuilt on the version that was signed — its source, fingerprint, layout
// and content — with the applicant's own signature, date and answers, even
// though a newer version is current. Never the newer version; never other answers.

const FORM = 'synthetic_rich_checklist';
const bytes = (v: 1 | 2) => Uint8Array.from(Buffer.from(v === 1 ? SYNTHETIC_RICH_CHECKLIST_V1_BASE64 : SYNTHETIC_RICH_CHECKLIST_V2_BASE64, 'base64'));
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const bucket = { get: async (key: string) => {
  const v = key === `forms/sources/${FORM}/v1.pdf` ? 1 : key === `forms/sources/${FORM}/v2.pdf` ? 2 : null;
  return v ? { arrayBuffer: async () => bytes(v).slice().buffer } : null;
} };

/** As signed on v1: column A and B ratings, the Yes/No, and table text (incl. an "other" row). */
const V1_ANSWERS = {
  answers: { 'a01.a': '2', 'a01.b': '0', 'a02.b': '1', 'a03.a': '2', 'a03:choice': 'no' },
  explanations: { 'rich_table.r1': 'First detail', 'rich_table.other1.label': 'Extra item', 'rich_table.other1.value': 'Extra detail' },
};
const signedOn = (version: 1 | 2, answers: object = V1_ANSWERS) => ({
  personalInfo: { firstName: 'Jane', middleInitial: 'Q', lastName: 'Applicant' },
  pcsForms: { [FORM]: { sourceVersion: version, sourceSha256: sha(bytes(version)), acknowledged: true, typedSignature: 'Jane Signature', signedAt: '2026-12-01T07:59:00.000Z', signedDate: '2026-11-30', ...answers } },
});

async function pdfjsDoc(pdf: Uint8Array) {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  return { pdfjsLib, doc: await pdfjsLib.getDocument({ data: pdf.slice(), verbosity: 0 }).promise };
}
async function texts(pdf: Uint8Array) {
  const { doc } = await pdfjsDoc(pdf);
  const tc = await (await doc.getPage(1)).getTextContent();
  return tc.items.map((raw) => { const i = raw as { str: string; transform: number[] }; return { str: i.str, x: i.transform[4], y: i.transform[5] }; });
}
/** Centres of the ellipses drawn on page 1 (pdf-lib draws them as absolute Bézier paths). */
async function circleCentres(pdf: Uint8Array): Promise<{ x: number; y: number }[]> {
  const { pdfjsLib, doc } = await pdfjsDoc(pdf);
  const ops = await (await doc.getPage(1)).getOperatorList();
  const out: { x: number; y: number }[] = [];
  ops.fnArray.forEach((fn: number, i: number) => {
    if (fn !== pdfjsLib.OPS.constructPath) return;
    const data = Object.values((ops.argsArray[i] as unknown[])[1] as Record<string, number>[])[0];
    const seq = Array.isArray(data) ? data : Object.values(data ?? {});
    const xs: number[] = []; const ys: number[] = [];
    for (let k = 0; k < seq.length;) {
      const op = seq[k]; const n = op === 0 || op === 1 ? 2 : op === 2 ? 6 : op === 3 ? 4 : 0;
      for (let j = 1; j <= n; j += 2) { xs.push(seq[k + j]); ys.push(seq[k + j + 1]); }
      k += n + 1;
    }
    if (xs.length >= 8) out.push({ x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 });
  });
  return out;
}

describe('historical recovery: rating columns, optional Yes/No, optional text tables', () => {
  it('the fixtures are what the registry pins (v2 current, v1 kept as a previous source)', () => {
    const form = getOnboardingForm(FORM);
    expect(form?.testOnly).toBe(true);
    expect(sha(bytes(2))).toBe(form?.source?.sha256);
    expect(sha(bytes(1))).toBe(form?.previousSources?.find((s) => s.version === 1)?.sha256);
  });

  it('a v1 signature is recovered on v1 — its source, layout and content — with the original signature, date and every answer', async () => {
    const result = await renderFormVersion(bucket, signedOn(1), { formId: FORM, sourceVersion: 1, sourceSha256: sha(bytes(1)) }, null);
    if (!result.ok) throw new Error(result.problem);
    const t = await texts(result.pdfBytes);
    const all = t.map((i) => i.str).join(' ');
    expect(all).toContain('Version 1');
    expect(all).not.toContain('Version 2');
    expect(all).not.toContain('Rich skill four');
    for (const s of ['Jane Signature', '11/30/2026', 'Jane Q Applicant', 'First detail', 'Extra item', 'Extra detail']) expect(all, s).toContain(s);
    // Text-table answers sit on v1's rows (v2's are 60pt lower).
    expect(t.find((i) => i.str === 'First detail')?.y).toBeCloseTo(500, 0);
    expect(t.find((i) => i.str.includes('source v1'))).toBeDefined();

    // Every chosen answer is circled exactly where v1 printed it — column A, column B and the Yes/No.
    const layout = formLayout(FORM, 1);
    const centres = await circleCentres(result.pdfBytes);
    const content = formContent(FORM, 1) as ChecklistContent;
    const chosen = Object.entries(formAnswerFieldValues(content, V1_ANSWERS)).filter(([k, v]) => v === true && (k.startsWith('rating:') || k.startsWith('choice:'))).map(([k]) => k);
    expect(chosen.sort()).toEqual(['choice:a03=no', 'rating:a01.a=2', 'rating:a01.b=0', 'rating:a02.b=1', 'rating:a03.a=2']);
    expect(centres).toHaveLength(chosen.length);
    for (const field of chosen) {
      const p = layout?.placements.find((x) => x.kind === 'circle' && x.field === field);
      if (!p || p.kind !== 'circle') throw new Error(`no placement for ${field}`);
      expect(centres.some((c) => Math.abs(c.x - p.x) < 0.5 && Math.abs(c.y - p.y) < 0.5), field).toBe(true);
    }
    // ...and on the printed number / word itself.
    const printed = (str: string, x: number, y: number) => t.some((i) => i.str === str && Math.abs(i.x - x) < 6 && Math.abs(i.y - y) < 6);
    expect(printed('2', 372.8 - 2.8, 600)).toBe(true);
  });

  it('a v2 signature renders on v2, with v2\'s layout', async () => {
    const v2 = { answers: { ...V1_ANSWERS.answers, 'a04.a': '1', 'a04.b': '1' }, explanations: V1_ANSWERS.explanations };
    const result = await renderFormVersion(bucket, signedOn(2, v2), { formId: FORM, sourceVersion: 2, sourceSha256: sha(bytes(2)) }, null);
    if (!result.ok) throw new Error(result.problem);
    const t = await texts(result.pdfBytes);
    expect(t.map((i) => i.str).join(' ')).toContain('Version 2');
    expect(t.find((i) => i.str === 'First detail')?.y).toBeCloseTo(440, 0);
    expect(await circleCentres(result.pdfBytes)).toHaveLength(7);
  });

  it('never substitutes the newer version or other answers', async () => {
    // v1's answers can't stand in for a v2 signature (v2 asks one more skill)...
    const asV2 = await renderFormVersion(bucket, signedOn(2), { formId: FORM, sourceVersion: 2, sourceSha256: sha(bytes(2)) }, null);
    expect(asV2).toEqual({ ok: false, problem: expect.stringMatching(/answers signed for version 2 .* are incomplete/) });
    // ...a v1 signature can't be recovered as v2, or with v2's fingerprint...
    expect((await renderFormVersion(bucket, signedOn(1), { formId: FORM, sourceVersion: 2, sourceSha256: sha(bytes(2)) }, null)).ok).toBe(false);
    expect((await renderFormVersion(bucket, signedOn(1), { formId: FORM, sourceVersion: 1, sourceSha256: sha(bytes(2)) }, null)).ok).toBe(false);
    // ...nor from altered source bytes stored under v1's key.
    const swapped = { get: async (key: string) => (key.endsWith('/v1.pdf') ? { arrayBuffer: async () => bytes(2).slice().buffer } : null) };
    expect(await renderFormVersion(swapped, signedOn(1), { formId: FORM, sourceVersion: 1, sourceSha256: sha(bytes(1)) }, null)).toEqual({ ok: false, problem: expect.stringMatching(/altered|fingerprint|match/i) });
    // Answers recorded with an incomplete signature are never "fixed up" (a missing rating fails, it isn't defaulted).
    const missing = { answers: { 'a01.a': '2', 'a01.b': '0', 'a03.a': '2' }, explanations: {} };
    expect((await renderFormVersion(bucket, signedOn(1, missing), { formId: FORM, sourceVersion: 1, sourceSha256: sha(bytes(1)) }, null)).ok).toBe(false);
  });

  it('optional parts stay optional on recovery: no Yes/No and no table text still recovers, with nothing invented', async () => {
    const minimal = { answers: { 'a01.a': '0', 'a01.b': '0', 'a02.b': '0', 'a03.a': '0' }, explanations: {} };
    const result = await renderFormVersion(bucket, signedOn(1, minimal), { formId: FORM, sourceVersion: 1, sourceSha256: sha(bytes(1)) }, null);
    if (!result.ok) throw new Error(result.problem);
    expect(await circleCentres(result.pdfBytes)).toHaveLength(4);
    const all = (await texts(result.pdfBytes)).map((i) => i.str).join(' ');
    expect(all).not.toContain('Extra');
  });
});
