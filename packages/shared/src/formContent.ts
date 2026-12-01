// ── What a PCS form asks the applicant (questionnaires, skills checklists) ───
//
// The applicant-facing content of a form, per source VERSION, copied exactly
// from the source PDF: questions and their options, follow-ups, checklist
// sections, items and the rating scale the source itself defines. It is not a
// form builder — each definition is data for one approved source version,
// validated here (mobile and Worker alike), stored with the signature as
// structured answers, and stamped back onto the original PDF by the Worker.

import { ICU_SKILLS_CHECKLIST_V1 } from './formContent/icuSkillsChecklist';
import { SYNTHETIC_CHECKLIST_V1, SYNTHETIC_QUESTIONNAIRE_V1, SYNTHETIC_RICH_CHECKLIST_V1, SYNTHETIC_RICH_CHECKLIST_V2 } from './formContent/syntheticForms';
import { SPECIALTY_CHECKLISTS_V1 } from './formContent/specialty';

export interface FormOption { value: string; label: string }

/** A short text answer asked only when its question has one of `when` as its answer. */
export interface FormFollowUp { id: string; prompt: string; when: string[]; required: boolean; maxLength?: number }

export interface FormQuestion {
  id: string;
  kind: 'yes_no' | 'single' | 'multi';
  /** Exactly as printed on the source. */
  prompt: string;
  /** Supporting text printed with the question (e.g. examples), exactly as on the source. */
  note?: string;
  /** For single / multi; yes_no always offers Yes and No. */
  options?: FormOption[];
  required: boolean;
  followUps?: FormFollowUp[];
}

export interface QuestionnaireContent {
  kind: 'questionnaire';
  sections: { title?: string; intro?: string; questions: FormQuestion[] }[];
  /** Parts of the source that can't be implemented without PCS clarification (kept for the record, never shown). */
  pendingClarification?: string[];
}

export interface ChecklistItem {
  id: string;
  label: string;
  /** The heading the item sits under within its section, if any (e.g. "Assess:"). */
  group?: string;
  /** The heading above that one, when the source nests two (RRT: "3. Equipment & Procedures" › "d. Drawing arterial blood gases"). */
  parentGroup?: string;
  /** For a checklist rated in several columns (OR: Scrub / Circulate): the columns this row offers. Absent: all of them. */
  columns?: string[];
  /** A choice the source prints inside the row besides the rating (Med-Surg: "Chemotherapy certification? Yes No"). */
  choice?: { options: FormOption[]; required: boolean };
}

export interface ChecklistSection {
  id: string;
  /** Exactly as printed; empty for a table the source prints without a heading. */
  title: string;
  /** A heading the source prints above a run of sections (e.g. "PEDIATRICS"). */
  heading?: string;
  items: ChecklistItem[];
}

/** A table the applicant fills in with short text (RRT: ventilators, years of experience). Never required unless marked. */
export interface ChecklistTextTable {
  id: string;
  title: string;
  /** Column headings exactly as printed (the row label's column, then the answer's). */
  labelHeader: string;
  valueHeader: string;
  rows: { id: string; label: string }[];
  /** Blank rows the source leaves for the applicant's own entries (label and value both typed). */
  otherRows?: number;
  /** The printed lead-in for those rows (e.g. "Others: Please list"). */
  otherLabel?: string;
  maxLength: number;
}

export interface ChecklistContent {
  kind: 'skills_checklist';
  title: string;
  instructions: string;
  /** The rating options exactly as the source defines them. */
  ratingScale: FormOption[];
  /** Several rating columns per row (OR: Scrub, Circulate); absent for a single column. */
  ratingColumns?: FormOption[];
  sections: ChecklistSection[];
  textTables?: ChecklistTextTable[];
  attestation: string;
  /** The PCS staff line the source prints (completed by staff, not the applicant). */
  reviewerLine: string;
}

export type FormContent = QuestionnaireContent | ChecklistContent;

/** Answers as stored with a draft or a signature. */
export interface FormAnswers {
  /** question id → 'yes' | 'no' | option value | option values; item id → rating value. */
  answers: Record<string, string | string[]>;
  /** follow-up id → text. */
  explanations?: Record<string, string>;
}

export const YES_NO_OPTIONS: readonly FormOption[] = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }];
const DEFAULT_MAX_LENGTH = 500;

const FORM_CONTENT: Readonly<Record<string, Readonly<Record<number, FormContent>>>> = {
  latex_allergy_assessment: {
    1: {
      kind: 'questionnaire',
      sections: [{
        questions: [
          {
            id: 'latex_reaction',
            kind: 'yes_no',
            prompt: 'Have you ever had a reaction or allergy to natural rubber latex products or an unexplained reaction during a dental or medical procedure?',
            note: 'Examples of Latex Products: Rubber Gloves, Ace Wrap, Tourniquet, Balloons, Diaphragm, Urinary Catheter, Elastic Condom, Dental Bite Block',
            required: true,
          },
          {
            id: 'food_reaction',
            kind: 'yes_no',
            prompt: 'Have you ever had an allergic reaction to any of the following food? (Bananas, kiwi, avocado, Potatoes, cherries, grapes, Papaya, apple, carrots, Tomatoes, celery, and/or chestnuts)',
            required: true,
          },
        ],
      }],
    },
  },
  tb_questionnaire: {
    1: {
      kind: 'questionnaire',
      sections: [
        {
          intro: 'Please indicate if you are having any of the following symptoms for three to four weeks or longer:',
          questions: [
            ['cough', 'Chronic Cough (greater than 3 weeks)'],
            ['sputum', 'Production of Sputum'],
            ['blood_sputum', 'Blood-Streaked Sputum'],
            ['weight_loss', 'Unexplained Weight Loss'],
            ['fever', 'Fever'],
            ['fatigue', 'Fatigue/Tiredness'],
            ['night_sweats', 'Night Sweats'],
            ['short_breath', 'Shortness of Breath'],
          ].map(([id, prompt]): FormQuestion => ({ id, kind: 'yes_no', prompt, required: true })),
        },
        {
          questions: [
            { id: 'positive_test', kind: 'yes_no', prompt: 'Have you ever had a positive skin or blood test for TB?', required: true,
              followUps: [{ id: 'positive_test_year', prompt: 'If yes, what year?', when: ['yes'], required: true, maxLength: 100 }] },
            { id: 'active_tb', kind: 'yes_no', prompt: 'Have you ever been told by a doctor/healthcare provider you had active TB?', required: true },
            { id: 'medication', kind: 'yes_no', prompt: 'Have you ever taken medication for TB?', required: true,
              followUps: [
                { id: 'medication_which', prompt: 'If yes, which medication(s)?', when: ['yes'], required: true, maxLength: 200 },
                { id: 'medication_year', prompt: 'What year?', when: ['yes'], required: true, maxLength: 100 },
              ] },
            { id: 'travel', kind: 'yes_no', prompt: 'Have you travelled outside the US in the past year?', required: true,
              followUps: [{ id: 'travel_where', prompt: 'If yes, where?', when: ['yes'], required: true, maxLength: 300 }] },
          ],
        },
      ],
      pendingClarification: [
        'Symptom 8 is followed by "If yes, please describe:" — it is unclear whether this applies to Shortness of Breath only or to any of symptoms 1–8.',
        '"Have you cared for, or lived with, anyone diagnosed with active TB disease in the past year?" has no Yes/No blanks on the source (an "If yes, please describe:" line follows it).',
        '"Have you worked or volunteered in a setting where TB may be more common, such as a homeless shelter, nursing home, group home, or prison, in the past year?" has no Yes/No blanks and no follow-up line on the source.',
      ],
    },
  },
  skills_checklist_icu: { 1: ICU_SKILLS_CHECKLIST_V1 },
  ...Object.fromEntries(Object.entries(SPECIALTY_CHECKLISTS_V1).map(([id, content]) => [id, { 1: content }])),
  synthetic_questionnaire: { 1: SYNTHETIC_QUESTIONNAIRE_V1 },
  synthetic_skills_checklist: { 1: SYNTHETIC_CHECKLIST_V1 },
  synthetic_rich_checklist: { 1: SYNTHETIC_RICH_CHECKLIST_V1, 2: SYNTHETIC_RICH_CHECKLIST_V2 },
};

/** What a form asks, for a given source version (null for a Read + Sign form). */
export function formContent(formId: string, sourceVersion: number): FormContent | null {
  const byVersion = Object.prototype.hasOwnProperty.call(FORM_CONTENT, formId) ? FORM_CONTENT[formId] : undefined;
  return byVersion && Object.prototype.hasOwnProperty.call(byVersion, sourceVersion) ? byVersion[sourceVersion] : null;
}

const optionsOf = (q: FormQuestion): readonly FormOption[] => (q.kind === 'yes_no' ? YES_NO_OPTIONS : q.options ?? []);
const allQuestions = (c: QuestionnaireContent) => c.sections.flatMap((s) => s.questions);
const allItems = (c: ChecklistContent) => c.sections.flatMap((s) => s.items);

/** One rating the applicant gives: an item, in one column when the checklist has several. */
export interface RatingSlot { key: string; itemId: string; column: string | null }

/** The columns an item is rated in (null: the checklist's single column). */
export function itemColumns(content: ChecklistContent, item: ChecklistItem): (string | null)[] {
  if (!content.ratingColumns?.length) return [null];
  const all = content.ratingColumns.map((c) => c.value);
  return item.columns ? all.filter((c) => item.columns?.includes(c)) : all;
}

/** The answer key for an item's rating: its id, or "<id>.<column>" when rated in several columns. */
export const ratingKey = (itemId: string, column: string | null): string => (column ? `${itemId}.${column}` : itemId);

/** Every rating the checklist asks for, in order. */
export function ratingSlots(content: ChecklistContent): RatingSlot[] {
  return allItems(content).flatMap((item) => itemColumns(content, item).map((column) => ({ key: ratingKey(item.id, column), itemId: item.id, column })));
}

/** The answer key for an item's in-row choice. */
export const choiceKey = (itemId: string): string => `${itemId}:choice`;

/** Every text answer key a checklist's tables accept, with its length limit. */
export function checklistTextKeys(content: ChecklistContent): { key: string; maxLength: number }[] {
  return (content.textTables ?? []).flatMap((t) => [
    ...t.rows.map((r) => ({ key: `${t.id}.${r.id}`, maxLength: t.maxLength })),
    ...Array.from({ length: t.otherRows ?? 0 }, (_, n) => [
      { key: `${t.id}.other${n + 1}.label`, maxLength: t.maxLength },
      { key: `${t.id}.other${n + 1}.value`, maxLength: t.maxLength },
    ]).flat(),
  ]);
}

/** Whether a follow-up applies to the current answer. */
export function followUpApplies(answer: string | string[] | undefined, followUp: FormFollowUp): boolean {
  if (answer === undefined) return false;
  return (Array.isArray(answer) ? answer : [answer]).some((a) => followUp.when.includes(a));
}

/** Only what the content recognises: known ids, allowed values, follow-ups that apply, text within length. */
export function sanitizeFormAnswers(content: FormContent, raw: unknown): FormAnswers {
  const input = raw && typeof raw === 'object' ? (raw as { answers?: unknown; explanations?: unknown }) : {};
  const rawAnswers = input.answers && typeof input.answers === 'object' ? (input.answers as Record<string, unknown>) : {};
  const rawExplain = input.explanations && typeof input.explanations === 'object' ? (input.explanations as Record<string, unknown>) : {};
  const answers: Record<string, string | string[]> = {};
  const explanations: Record<string, string> = {};
  const own = (o: Record<string, unknown>, k: string) => Object.prototype.hasOwnProperty.call(o, k);
  if (content.kind === 'skills_checklist') {
    const allowed = content.ratingScale.map((o) => o.value);
    for (const slot of ratingSlots(content)) {
      const v = own(rawAnswers, slot.key) ? rawAnswers[slot.key] : undefined;
      if (typeof v === 'string' && allowed.includes(v)) answers[slot.key] = v;
    }
    for (const item of allItems(content)) {
      if (!item.choice) continue;
      const v = own(rawAnswers, choiceKey(item.id)) ? rawAnswers[choiceKey(item.id)] : undefined;
      if (typeof v === 'string' && item.choice.options.some((o) => o.value === v)) answers[choiceKey(item.id)] = v;
    }
    for (const { key, maxLength } of checklistTextKeys(content)) {
      const t = own(rawExplain, key) ? rawExplain[key] : undefined;
      if (typeof t === 'string' && t.trim()) explanations[key] = t.trim().slice(0, maxLength);
    }
    return Object.keys(explanations).length > 0 ? { answers, explanations } : { answers };
  }
  for (const q of allQuestions(content)) {
    const allowed = optionsOf(q).map((o) => o.value);
    const v = own(rawAnswers, q.id) ? rawAnswers[q.id] : undefined;
    if (q.kind === 'multi') {
      if (Array.isArray(v)) {
        const picked = allowed.filter((a) => v.includes(a));
        if (picked.length > 0) answers[q.id] = picked;
      }
    } else if (typeof v === 'string' && allowed.includes(v)) answers[q.id] = v;
    for (const f of q.followUps ?? []) {
      const t = own(rawExplain, f.id) ? rawExplain[f.id] : undefined;
      if (typeof t === 'string' && t.trim() && followUpApplies(answers[q.id], f)) explanations[f.id] = t.trim().slice(0, f.maxLength ?? DEFAULT_MAX_LENGTH);
    }
  }
  return { answers, explanations };
}

/** Field errors (by question, follow-up or item id) for answers that can't be signed yet. */
export function validateFormAnswers(content: FormContent, raw: unknown): Record<string, string> {
  const { answers, explanations = {} } = sanitizeFormAnswers(content, raw);
  const errors: Record<string, string> = {};
  if (content.kind === 'skills_checklist') {
    for (const slot of ratingSlots(content)) if (!answers[slot.key]) errors[slot.key] = 'Choose your level of experience.';
    for (const item of allItems(content)) if (item.choice?.required && !answers[choiceKey(item.id)]) errors[choiceKey(item.id)] = 'Choose one.';
    return errors;
  }
  for (const q of allQuestions(content)) {
    const a = answers[q.id];
    if (q.required && (a === undefined || (Array.isArray(a) && a.length === 0))) { errors[q.id] = 'Answer this question.'; continue; }
    for (const f of q.followUps ?? []) {
      if (f.required && followUpApplies(a, f) && !explanations[f.id]) errors[f.id] = 'Please answer.';
    }
  }
  return errors;
}

/** Answered / total, for progress. */
export function formAnswerProgress(content: FormContent, raw: unknown): { answered: number; total: number } {
  const { answers } = sanitizeFormAnswers(content, raw);
  const ids = content.kind === 'skills_checklist' ? ratingSlots(content).map((r) => r.key) : allQuestions(content).filter((q) => q.required).map((q) => q.id);
  return { answered: ids.filter((id) => answers[id] !== undefined).length, total: ids.length };
}

/**
 * The values a form's layout stamps: `<question>=<value>` / `rating:<item>=<value>`
 * set to true for each chosen answer, and each follow-up's text under its id.
 */
export function formAnswerFieldValues(content: FormContent, raw: unknown): Record<string, string | boolean> {
  const { answers, explanations = {} } = sanitizeFormAnswers(content, raw);
  const values: Record<string, string | boolean> = {};
  for (const [id, a] of Object.entries(answers)) {
    for (const v of Array.isArray(a) ? a : [a]) {
      const field = content.kind !== 'skills_checklist' ? `${id}=${v}` : id.endsWith(':choice') ? `choice:${id.slice(0, -7)}=${v}` : `rating:${id}=${v}`;
      values[field] = true;
    }
  }
  // Follow-up / table text under its key (checklist tables: "text:<key>").
  for (const [id, text] of Object.entries(explanations)) values[content.kind === 'skills_checklist' ? `text:${id}` : id] = text;
  return values;
}
