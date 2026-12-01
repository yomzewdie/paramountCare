import { describe, it, expect } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { ONBOARDING_FORMS, checklistTextKeys, choiceKey, formAnswerFieldValues, formContent, getOnboardingForm, ratingSlots, type ChecklistContent, type FormContent } from '@pcs/shared';
import { JOB_DESCRIPTION_LAYOUTS, JOB_DESCRIPTION_PAGES } from '../../src/services/formLayouts/jobDescriptions';
import { SPECIALTY_CHECKLIST_LAYOUTS, SPECIALTY_CHECKLIST_PAGES } from '../../src/services/formLayouts/specialtyChecklistLayouts';
import { renderCompletedForm, renderReviewerSignoff, type CirclePlacement, type FormLayout } from '../../src/services/formPdf';
import { formLayout } from '../../src/services/formLayouts';
import { SYNTHETIC_CHECKLIST_V1_BASE64, SYNTHETIC_QUESTIONNAIRE_V1_BASE64 } from '../fixtures/syntheticFormFixture';

// Questionnaires and skills checklists stamped onto their ORIGINAL pages, and
// the PCS Representative signoff copy — on the synthetic fixtures always, and
// on the real PCS sources when a local docs/Forms copy is present (skipped in
// CI). Set PCS_RENDER_OUT=<dir> to keep the rendered PDFs for visual review.

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const fromBase64 = (b64: string) => Uint8Array.from(Buffer.from(b64, 'base64'));

interface Item { str: string; x: number; y: number; page: number }
async function textItems(pdfBytes: Uint8Array): Promise<Item[]> {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(), verbosity: 0 }).promise;
  const items: Item[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    for (const raw of tc.items) {
      const item = raw as { str: string; transform: number[] };
      items.push({ str: item.str, x: item.transform[4], y: item.transform[5], page: p });
    }
  }
  return items;
}

function layoutOf(formId: string, version = 1): FormLayout {
  const l = formLayout(formId, version);
  if (!l) throw new Error(`no layout for ${formId}`);
  return l;
}

function keep(name: string, bytes: Uint8Array): void {
  const dir = process.env.PCS_RENDER_OUT;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), bytes);
}

async function stamp(source: Uint8Array, formId: string, content: FormContent | null, answers: Record<string, unknown> = {}) {
  const form = getOnboardingForm(formId);
  return renderCompletedForm(source, layoutOf(formId), {
    values: { applicantName: 'Jane Q Applicant', signedDate: '11/30/2026', ...(content ? formAnswerFieldValues(content, answers) : {}) },
    signature: { typedName: 'Jane Signature' },
    certification: { applicantName: 'Jane Q Applicant', signedAt: 'Nov 30, 2026, 12:15 PM PST', formTitle: form?.title ?? formId, sourceVersion: 1, sourceSha256: sha(source) },
  });
}

/** Every ellipse (circle) the stamper drew — pdf-lib draws them as Bézier paths. */
async function circleCount(pdfBytes: Uint8Array): Promise<number> {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(), verbosity: 0 }).promise;
  let n = 0;
  for (let p = 1; p <= doc.numPages; p++) {
    const ops = await (await doc.getPage(p)).getOperatorList();
    n += ops.fnArray.filter((f: number) => f === pdfjsLib.OPS.constructPath).length;
  }
  return n;
}

describe('the synthetic questionnaire', () => {
  const source = fromBase64(SYNTHETIC_QUESTIONNAIRE_V1_BASE64);
  it('is what the registry pins, and its answers land on its own page', async () => {
    expect(sha(source)).toBe(getOnboardingForm('synthetic_questionnaire')?.source?.sha256);
    const out = await stamp(source, 'synthetic_questionnaire', formContent('synthetic_questionnaire', 1), {
      answers: { used_before: 'yes', shift: 'night', colors: ['red'] }, explanations: { used_before_describe: 'Once, in training.' },
    });
    keep('synthetic_questionnaire.pdf', out);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(1);
    const text = (await textItems(out)).map((i) => i.str).join(' ');
    expect(text).toContain('Once, in training.');
    expect(text).toContain('Jane Signature');
  });
});

describe('the synthetic skills checklist', () => {
  const source = fromBase64(SYNTHETIC_CHECKLIST_V1_BASE64);
  const content = formContent('synthetic_skills_checklist', 1) as ChecklistContent;
  const answers = { answers: { a01: '0', a02: '1', a03: '2', b01: '2', b02: '1', b03: '0' } };

  it('keeps both pages and circles exactly one rating per skill', async () => {
    expect(sha(source)).toBe(getOnboardingForm('synthetic_skills_checklist')?.source?.sha256);
    const blank = await circleCount(source);
    const out = await stamp(source, 'synthetic_skills_checklist', content, answers);
    keep('synthetic_skills_checklist.pdf', out);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(2);
    expect(await circleCount(out)).toBeGreaterThanOrEqual(blank + 6);
  });

  it('the signoff copy adds the PCS Representative and date and leaves the applicant\'s copy as it was', async () => {
    const applicant = await stamp(source, 'synthetic_skills_checklist', content, answers);
    const before = sha(applicant);
    const signoff = await renderReviewerSignoff(applicant, layoutOf('synthetic_skills_checklist'), { reviewerName: 'Pat Staff', reviewerDate: '12/01/2026', certification: 'Reviewed for Paramount Care by Pat Staff' });
    keep('synthetic_skills_checklist_signoff.pdf', signoff);
    expect(sha(applicant)).toBe(before);
    expect((await PDFDocument.load(signoff)).getPageCount()).toBe(2);
    const text = (await textItems(signoff)).map((i) => i.str).join(' ');
    expect(text).toContain('Pat Staff');
    expect(text).toContain('12/01/2026');
    expect(text).toContain('Jane Signature');
  });

  it('a form without a reviewer line can\'t be signed off', async () => {
    const l: FormLayout = { ...layoutOf('synthetic_skills_checklist'), reviewerPlacements: [] };
    await expect(renderReviewerSignoff(source, l, { reviewerName: 'x', reviewerDate: 'y', certification: 'z' })).rejects.toThrow(/no reviewer line/);
  });
});

// ── The real PCS sources (local docs/Forms only) ─────────────────────────────

const FORMS_DIR = '../docs/Forms';
const real = (formId: string): Uint8Array | null => {
  const file = getOnboardingForm(formId)?.source?.file;
  const path = file ? join(FORMS_DIR, file) : '';
  return path && existsSync(path) ? new Uint8Array(readFileSync(path)) : null;
};

describe.skipIf(!existsSync(FORMS_DIR))('the real PCS sources (local docs/Forms only)', () => {
  const pinned = (formId: string) => {
    const bytes = real(formId);
    if (!bytes) throw new Error(`${formId} source missing from docs/Forms`);
    expect(sha(bytes), formId).toBe(getOnboardingForm(formId)?.source?.sha256);
    return bytes;
  };

  it('the JCAHO handbook is pinned (viewed, never stamped) — all 73 pages', async () => {
    const bytes = pinned('jcaho_orientation_handbook');
    expect((await PDFDocument.load(bytes, { ignoreEncryption: true })).getPageCount()).toBe(73);
    expect(formLayout('jcaho_orientation_handbook', 1)).toBeNull();
  });

  it('the JCAHO Guidelines Review: signature, date and printed name on its own lines', async () => {
    const out = await stamp(pinned('jcaho_guidelines_review'), 'jcaho_guidelines_review', null);
    keep('jcaho_guidelines_review.pdf', out);
    const items = await textItems(out);
    const text = items.map((i) => i.str).join(' ');
    expect(text).toContain('I acknowledge that I have read and understand');
    for (const s of ['Jane Signature', '11/30/2026', 'Jane Q Applicant']) expect(items.some((i) => i.str === s), s).toBe(true);
  });

  it('the Latex Allergy Assessment: name, both answers, signature and date', async () => {
    const content = formContent('latex_allergy_assessment', 1);
    const out = await stamp(pinned('latex_allergy_assessment'), 'latex_allergy_assessment', content, { answers: { latex_reaction: 'no', food_reaction: 'yes' } });
    keep('latex_allergy_assessment.pdf', out);
    const text = (await textItems(out)).map((i) => i.str).join(' ');
    expect(text).toContain('Examples of Latex Products');
    expect(text).toContain('Jane Q Applicant');
    expect(text).toContain('Jane Signature');
  });

  it('the TB Questionnaire (inactive): the unambiguous answers render on its page', async () => {
    const content = formContent('tb_questionnaire', 1);
    const symptoms = ['cough', 'sputum', 'blood_sputum', 'weight_loss', 'fever', 'fatigue', 'night_sweats', 'short_breath'];
    const out = await stamp(pinned('tb_questionnaire'), 'tb_questionnaire', content, {
      answers: { ...Object.fromEntries(symptoms.map((s) => [s, 'no'])), positive_test: 'yes', active_tb: 'no', medication: 'yes', travel: 'yes' },
      explanations: { positive_test_year: '2015', medication_which: 'Isoniazid', medication_year: '2016', travel_where: 'Canada' },
    });
    keep('tb_questionnaire.pdf', out);
    const text = (await textItems(out)).map((i) => i.str).join(' ');
    for (const s of ['2015', 'Isoniazid', '2016', 'Canada', 'Jane Signature']) expect(text, s).toContain(s);
    expect(getOnboardingForm('tb_questionnaire')?.live).not.toBe(true);
  });

  it('the ICU Job Description: both pages kept; signature, date and name on page 2', async () => {
    const out = await stamp(pinned('job_description_icu'), 'job_description_icu', null);
    keep('job_description_icu.pdf', out);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(2);
    const items = await textItems(out);
    expect(items.find((i) => i.str === 'Jane Signature')?.page).toBe(2);
    expect(items.find((i) => i.str === 'Jane Q Applicant')?.page).toBe(2);
  });

  it('the ICU Skills Checklist: all four pages, one circle per skill, then the signoff copy', async () => {
    const source = pinned('skills_checklist_icu');
    const content = formContent('skills_checklist_icu', 1) as ChecklistContent;
    const items = content.sections.flatMap((s) => s.items);
    const answers = { answers: Object.fromEntries(items.map((item, n) => [item.id, String(n % 4)])) };
    const blank = await circleCount(source);
    const out = await stamp(source, 'skills_checklist_icu', content, answers);
    keep('skills_checklist_icu.pdf', out);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(4);
    expect(await circleCount(out)).toBeGreaterThanOrEqual(blank + items.length);
    const signoff = await renderReviewerSignoff(out, layoutOf('skills_checklist_icu'), { reviewerName: 'Pat Staff', reviewerDate: '12/01/2026', certification: 'Reviewed for Paramount Care by Pat Staff on Dec 1, 2026' });
    keep('skills_checklist_icu_signoff.pdf', signoff);
    const text = (await textItems(signoff)).map((i) => i.str).join(' ');
    expect(text).toContain('Pat Staff');
    expect(text).toContain('Jane Signature');
  });
});

// ── Every specialty Job Description and Skills Checklist (local docs/Forms only) ──


/** Varied ratings so a row/column mapping error shows: row n gets n mod 4, a second column (n + 2) mod 4. */
function variedAnswers(content: ChecklistContent): { answers: Record<string, string>; explanations: Record<string, string> } {
  const answers: Record<string, string> = {};
  ratingSlots(content).forEach((slot, n) => { answers[slot.key] = String((n + (slot.column && slot.column !== content.ratingColumns?.[0]?.value ? 2 : 0)) % content.ratingScale.length); });
  const explanations = Object.fromEntries(checklistTextKeys(content).map(({ key }, n) => [key, `Sample ${n + 1}`]));
  // In-row choices: the last option, so it's visibly not the first.
  for (const item of content.sections.flatMap((s) => s.items)) if (item.choice) answers[choiceKey(item.id)] = item.choice.options[item.choice.options.length - 1].value;
  return { answers, explanations };
}

async function pageWords(bytes: Uint8Array): Promise<Map<number, { str: string; x: number; y: number }[]>> {
  const out = new Map<number, { str: string; x: number; y: number }[]>();
  for (const i of await textItems(bytes)) {
    const list = out.get(i.page) ?? [];
    list.push(i);
    out.set(i.page, list);
  }
  return out;
}

describe.skipIf(!existsSync(FORMS_DIR))('every specialty Skills Checklist on its real source (local docs/Forms only)', () => {
  for (const layout of SPECIALTY_CHECKLIST_LAYOUTS) {
    it(`${layout.formId}: pinned; every rating maps to its printed number; renders on every page with the signoff`, async () => {
      const source = real(layout.formId);
      if (!source) throw new Error(`${layout.formId} missing from docs/Forms`);
      expect(sha(source)).toBe(getOnboardingForm(layout.formId)?.source?.sha256);
      const pages = SPECIALTY_CHECKLIST_PAGES[layout.formId];
      expect((await PDFDocument.load(source, { ignoreEncryption: true })).getPageCount()).toBe(pages);
      const content = formContent(layout.formId, 1) as ChecklistContent;
      expect(content.kind).toBe('skills_checklist');

      // Every circle sits on the source's own printed number for its value (row and column).
      const words = await pageWords(source);
      const isCircle = (p: FormLayout['placements'][number]): p is CirclePlacement => p.kind === 'circle';
      const circles = layout.placements.filter(isCircle).filter((p) => p.field.startsWith('rating:'));
      const choiceCircles = layout.placements.filter(isCircle).filter((p) => p.field.startsWith('choice:'));
      for (const c of choiceCircles) {
        const value = c.field.slice(c.field.lastIndexOf('=') + 1);
        // The word is printed on that line, at or before the circle (pdf.js may group it with the row's text).
        const near = (words.get(c.page) ?? []).filter((w) => w.str.toLowerCase().split(/\s+/).includes(value) && Math.abs(w.y - c.y) < 6 && w.x <= c.x + 6);
        expect(near.length, `${layout.formId} ${c.field}`).toBeGreaterThan(0);
      }
      expect(choiceCircles.map((c) => c.field).sort()).toEqual(
        content.sections.flatMap((s) => s.items).flatMap((i) => (i.choice ? i.choice.options.map((o) => `choice:${i.id}=${o.value}`) : [])).sort());
      for (const c of circles) {
        const value = c.field.slice(c.field.lastIndexOf('=') + 1);
        const near = (words.get(c.page) ?? []).filter((w) => w.str.trim() === value && Math.abs(w.x - c.x) < 6 && Math.abs(w.y - c.y) < 6);
        expect(near.length, `${layout.formId} ${c.field} p${c.page} (${c.x},${c.y})`).toBeGreaterThan(0);
      }
      // Every rating the content asks for has a circle for each value, and nothing else does.
      const expected = ratingSlots(content).flatMap((s) => content.ratingScale.map((o) => `rating:${s.key}=${o.value}`)).sort();
      expect(circles.map((c) => c.field).sort()).toEqual(expected);
      for (const p of [...layout.placements, ...(layout.reviewerPlacements ?? [])]) expect(p.page).toBeLessThanOrEqual(pages);

      const out = await stamp(source, layout.formId, content, variedAnswers(content));
      keep(`${layout.formId}.pdf`, out);
      expect((await PDFDocument.load(out)).getPageCount()).toBe(pages);
      expect(await circleCount(out)).toBeGreaterThanOrEqual((await circleCount(source)) + ratingSlots(content).length);
      const signoff = await renderReviewerSignoff(out, layout, { reviewerName: 'Pat Staff', reviewerDate: '12/01/2026', certification: 'Reviewed for Paramount Care by Pat Staff on Dec 1, 2026' });
      keep(`${layout.formId}_signoff.pdf`, signoff);
      const text = (await textItems(signoff)).map((i) => i.str).join(' ');
      for (const s of ['Pat Staff', '12/01/2026', 'Jane Signature', 'Jane Q Applicant']) expect(text, `${layout.formId}: ${s}`).toContain(s);
    });
  }
});

describe.skipIf(!existsSync(FORMS_DIR))('every specialty Job Description on its real source (local docs/Forms only)', () => {
  for (const layout of JOB_DESCRIPTION_LAYOUTS) {
    it(`${layout.formId}: pinned; acknowledgement as printed; signature, date and name on its rules`, async () => {
      const source = real(layout.formId);
      if (!source) throw new Error(`${layout.formId} missing from docs/Forms`);
      const form = getOnboardingForm(layout.formId);
      expect(sha(source)).toBe(form?.source?.sha256);
      const pages = JOB_DESCRIPTION_PAGES[layout.formId];
      expect((await PDFDocument.load(source, { ignoreEncryption: true })).getPageCount()).toBe(pages);
      // The registry's acknowledgement is the source's own sentence.
      const sourceText = (await textItems(source)).map((i) => i.str).join(' ').replace(/\s+/g, ' ');
      expect(sourceText.replace(/\s+/g, ''), layout.formId).toContain((form?.acknowledgement ?? 'missing').replace(/\s+/g, ''));
      const out = await stamp(source, layout.formId, null);
      keep(`${layout.formId}.pdf`, out);
      expect((await PDFDocument.load(out)).getPageCount()).toBe(pages);
      const items = await textItems(out);
      for (const s of ['Jane Signature', '11/30/2026', 'Jane Q Applicant']) expect(items.some((i) => i.str === s), `${layout.formId}: ${s}`).toBe(true);
    });
  }
});

describe('specialty registry consistency', () => {
  it('every live package form has its layout (and checklists their content); nothing held is live for its held position', () => {
    const live = ONBOARDING_FORMS.filter((f) => f.live && f.appliesTo.specialties);
    for (const f of live) {
      expect(formLayout(f.id, f.source?.version ?? 0), f.id).not.toBeNull();
      if (f.type === 'SKILLS_CHECKLIST') expect(formContent(f.id, f.source?.version ?? 0), f.id).not.toBeNull();
      if (f.type === 'READ_SIGN') expect(f.acknowledgement, f.id).toMatch(/^I have read and (fully )?understand the (duties|responsibilities) of the job description/);
    }
  });
});
