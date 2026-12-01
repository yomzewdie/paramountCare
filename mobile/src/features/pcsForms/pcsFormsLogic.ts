import { itemColumns, ratingKey, validateFormAnswers, type ChecklistContent, type FormAnswers, type FormContent, type StepStatus } from '@pcs/shared';
import type { PcsFormStatus, PcsFormSummary } from './pcsFormsApi';

// The PCS Forms rules the screens follow, kept apart from the markup so they
// can be tested directly.

/** "1 of 3 forms signed" — over the required forms. */
export function formsProgress(forms: readonly PcsFormSummary[]): { signed: number; total: number; allSigned: boolean } {
  const required = forms.filter((f) => f.requirement === 'required');
  const signed = required.filter((f) => f.status === 'signed').length;
  return { signed, total: required.length, allSigned: signed === required.length };
}

/** A form's row status in the list (signed reads as completed; needing a re-sign as in progress). */
export function rowStatus(status: PcsFormStatus): StepStatus {
  if (status === 'signed') return 'completed';
  if (status === 'needs_resign') return 'in_progress';
  return 'not_started';
}

export interface SignReadiness {
  /** The source version the viewer reported it displayed, once the whole document rendered. */
  viewedVersion: number | null;
  acknowledged: boolean;
  typedSignature: string;
}

/** Signing is offered only once the applicant has seen the very version they will sign, acknowledged it, and typed their name. */
export function canSign(form: Pick<PcsFormSummary, 'source'>, r: SignReadiness): boolean {
  return !!form.source && r.viewedVersion === form.source.version && r.acknowledged && r.typedSignature.trim().length > 0;
}

/** What the applicant still has to do before signing, in order — or null when ready. */
export function signBlocker(form: Pick<PcsFormSummary, 'source'>, r: SignReadiness): string | null {
  if (!form.source || r.viewedVersion !== form.source.version) return 'Wait for the form to finish loading and read it.';
  if (!r.acknowledged) return 'Check the acknowledgement to continue.';
  if (!r.typedSignature.trim()) return 'Type your full legal name to sign.';
  return null;
}

/** YYYY-MM-DD → MM/DD/YYYY. */
export function displayDate(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}` : iso;
}

/** A message posted by the viewer page (services/formViewer.ts on the Worker). */
export type ViewerMessage = { type: 'loaded'; formId: string; sourceVersion: number; pages: number } | { type: 'error'; formId: string };

export function parseViewerMessage(data: string): ViewerMessage | null {
  try {
    const m = JSON.parse(data) as Record<string, unknown>;
    if (m.type === 'loaded' && typeof m.formId === 'string' && typeof m.sourceVersion === 'number' && typeof m.pages === 'number') {
      return { type: 'loaded', formId: m.formId, sourceVersion: m.sourceVersion, pages: m.pages };
    }
    if (m.type === 'error' && typeof m.formId === 'string') return { type: 'error', formId: m.formId };
    return null;
  } catch {
    return null;
  }
}

// ── Grouping, questionnaires and checklists ──────────────────────────────────

export interface FormGroup { key: string; title: string; forms: PcsFormSummary[] }

const GROUPS: readonly { key: string; title: string }[] = [
  { key: 'general', title: 'General Forms' },
  { key: 'job_description', title: 'Job Descriptions' },
  { key: 'skills_checklist', title: 'Skills Checklists' },
];

/** The forms in the order the step shows them: General Forms, Job Descriptions, Skills Checklists (empty groups left out). */
export function formGroups(forms: readonly PcsFormSummary[]): FormGroup[] {
  const known = GROUPS.map((g) => ({ ...g, forms: forms.filter((f) => f.category === g.key) }));
  const other = forms.filter((f) => !GROUPS.some((g) => g.key === f.category));
  if (other.length > 0) known[0] = { ...known[0], forms: [...known[0].forms, ...other] };
  return known.filter((g) => g.forms.length > 0);
}

/** "1 of 2 signed" for a group's required forms — null when it has none (e.g. only a reference handbook). */
export function groupProgressLabel(forms: readonly PcsFormSummary[]): string | null {
  const { signed, total } = formsProgress(forms);
  return total === 0 ? null : `${signed} of ${total} signed`;
}

/** Whether the applicant answers questions on this form (vs reading and signing it). */
export const hasAnswers = (form: Pick<PcsFormSummary, 'type' | 'content'>): boolean =>
  (form.type === 'QUESTIONNAIRE' || form.type === 'SKILLS_CHECKLIST') && !!form.content;

/** A read-only reference (the JCAHO handbook): viewed, never signed. */
export const isReadOnly = (form: Pick<PcsFormSummary, 'type' | 'requirement'>): boolean => form.type === 'HANDBOOK' || form.requirement === 'read_only';

/** Where answering resumes: the unsigned draft, else the answers last signed (a re-sign or correction), else nothing — never preselected. */
export function initialAnswers(form: Pick<PcsFormSummary, 'draft' | 'signature'>): FormAnswers {
  // A draft saved before the latest signature is older than what was signed: the signature wins.
  const draftIsNewer = !!form.draft && (!form.signature?.signedAt || Date.parse(form.draft.savedAt) > Date.parse(form.signature.signedAt));
  if (form.draft && draftIsNewer) return { answers: { ...form.draft.answers }, explanations: { ...form.draft.explanations } };
  if (form.signature?.answers) return { answers: { ...form.signature.answers }, explanations: { ...(form.signature.explanations ?? {}) } };
  return { answers: {}, explanations: {} };
}

/** What still stands between the applicant and signing a questionnaire / checklist — or null when ready. */
export function answersBlocker(content: FormContent, answers: FormAnswers, r: { acknowledged: boolean; typedSignature: string }): string | null {
  const missing = Object.keys(validateFormAnswers(content, answers)).length;
  if (missing > 0) return content.kind === 'skills_checklist' ? `Rate every skill to continue (${missing} left).` : `Answer every question to continue (${missing} left).`;
  if (!r.acknowledged) return 'Check the statement above your signature to continue.';
  if (!r.typedSignature.trim()) return 'Type your full legal name to sign.';
  return null;
}

/** "12 of 24 rated" for one checklist section (each column of a multi-column row counts). */
export function sectionProgress(content: ChecklistContent, section: ChecklistContent['sections'][number], answers: FormAnswers): { rated: number; total: number } {
  const keys = section.items.flatMap((i) => itemColumns(content, i).map((c) => ratingKey(i.id, c)));
  return { rated: keys.filter((k) => typeof answers.answers[k] === 'string').length, total: keys.length };
}

/** A row's status in the list: a read-only reference has none. */
export function formRowStatus(form: Pick<PcsFormSummary, 'status' | 'type' | 'requirement' | 'draft'>): StepStatus {
  if (isReadOnly(form)) return 'not_started';
  if (form.status === 'not_started' && form.draft) return 'in_progress';
  return rowStatus(form.status);
}

/** The in-app instruction for rating skills: the source's paper wording ("Please CIRCLE…") reads wrongly beside tap-to-select controls. */
export const DIGITAL_RATING_INSTRUCTION = 'Please select your level of experience for each skill.';

/**
 * A checklist's instruction as the app shows it. A paper-only "circle" instruction becomes
 * DIGITAL_RATING_INSTRUCTION; any other wording is shown as printed. Display only: the form content,
 * its source PDF and the completed PDF keep the original wording.
 */
export const checklistInstructions = (printed: string): string => (/\bcircle\b/i.test(printed) ? DIGITAL_RATING_INSTRUCTION : printed);

/** The rating legend as one line ("0 = THEORY ONLY · 1 = LIMITED …"), from the form's own scale. */
export const ratingLegendLine = (scale: ChecklistContent['ratingScale']): string => scale.map((o) => `${o.value} = ${o.label}`).join(' · ');
