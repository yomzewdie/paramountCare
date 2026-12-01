import { env } from '../../config/env';
import { authenticatedFetch } from '../../services/apiClient';
import { toAppError, networkFailureToAppError, type AppError } from '../../utils/errors';
import type { FormAnswers, FormContent } from '@pcs/shared';
import type { ApiResult, SessionResponse } from '../onboarding/sessionApi';

// The applicant's PCS forms (Worker: GET/PUT /api/sessions/:id/forms…): the
// live forms assigned to them, each one's in-app viewer page, and signing.

export type PcsFormStatus = 'signed' | 'not_started' | 'needs_resign';

export interface PcsFormSummary {
  id: string;
  title: string;
  /** general | job_description | skills_checklist */
  category: string;
  /** READ_SIGN | HANDBOOK | QUESTIONNAIRE | SKILLS_CHECKLIST */
  type: string;
  requirement: string;
  signatureRequired: boolean;
  /** The acknowledgement sentence exactly as printed on the source. */
  acknowledgement: string | null;
  /** Forms read together with this one (the JCAHO handbook for its Guidelines Review). */
  relatedForms?: string[];
  source: { version: number; revision: string | null; pages: number } | null;
  /** What a questionnaire / checklist asks, for this source version (null for Read + Sign). */
  content?: FormContent | null;
  status: PcsFormStatus;
  signature: { typedSignature: string; signedAt: string; signedDate: string; answers?: FormAnswers['answers'] | null; explanations?: Record<string, string> | null } | null;
  /** Answers saved but not yet signed (save / resume). */
  draft?: { answers: FormAnswers['answers']; explanations: Record<string, string>; savedAt: string } | null;
  /** False after submission unless a correction is open on this form. Absent from an older Worker: before submission only. */
  editable?: boolean;
  correction?: { note: string | null } | null;
}

/** One selected specialty's package: its forms given, or unavailable (with the reason code). */
export interface PcsSpecialtyPackage { specialty: string; label: string; status: 'assigned' | 'unavailable'; formIds: string[]; reason: string | null }

export interface PcsFormsResponse {
  forms: PcsFormSummary[];
  /** What stops the step besides unsigned forms (no specialty chosen where one is needed). */
  assignmentIssue?: { code: string; message: string } | null;
  /** Each selected specialty's package (absent from an older Worker). */
  specialtyPackages?: PcsSpecialtyPackage[];
  /** Informational only — never blocks: selected specialties whose forms aren't available yet. */
  unavailableSpecialtiesNotice?: string | null;
}

export async function fetchPcsForms(sessionId: string): Promise<ApiResult<PcsFormsResponse>> {
  try {
    const res = await authenticatedFetch(`${env.apiBaseUrl}/api/sessions/${encodeURIComponent(sessionId)}/forms`, { method: 'GET' });
    if (!res.ok) return { ok: false, error: toAppError(res.status, await res.json().catch(() => undefined), 'authenticatedRequest') };
    return { ok: true, data: (await res.json()) as PcsFormsResponse };
  } catch (err) {
    return { ok: false, error: networkFailureToAppError(err) };
  }
}

/** The viewer page for one assigned form (loaded in the WebView with the applicant's token). */
export function pcsFormViewerUrl(sessionId: string, formId: string): string {
  return `${env.apiBaseUrl}/api/sessions/${encodeURIComponent(sessionId)}/forms/${encodeURIComponent(formId)}/viewer`;
}

export type SignPcsFormResult =
  | { ok: true; data: SessionResponse }
  | { ok: false; kind: 'conflict'; current: SessionResponse }
  /** The form was updated after the applicant opened it: review it again. */
  | { ok: false; kind: 'source_changed' }
  /** Answers the Worker found missing (by question / item id). */
  | { ok: false; kind: 'invalid'; fieldErrors: Record<string, string> }
  | { ok: false; kind: 'error'; error: AppError };

async function putForm(url: string, body: object): Promise<SignPcsFormResult> {
  try {
    const res = await authenticatedFetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.status === 409) {
      const parsed = (await res.json().catch(() => ({}))) as { current?: SessionResponse; reason?: string; error?: string; message?: string };
      if (parsed.reason === 'source_changed') return { ok: false, kind: 'source_changed' };
      if (parsed.current) return { ok: false, kind: 'conflict', current: parsed.current };
      return { ok: false, kind: 'error', error: toAppError(res.status, parsed, 'authenticatedRequest') };
    }
    if (res.status === 422) {
      const parsed = (await res.json().catch(() => ({}))) as { error?: string; fieldErrors?: Record<string, string> };
      if (parsed.fieldErrors && typeof parsed.fieldErrors === 'object') return { ok: false, kind: 'invalid', fieldErrors: parsed.fieldErrors };
      return { ok: false, kind: 'error', error: toAppError(res.status, { error: parsed.error }, 'authenticatedRequest') };
    }
    if (!res.ok) return { ok: false, kind: 'error', error: toAppError(res.status, await res.json().catch(() => undefined), 'authenticatedRequest') };
    return { ok: true, data: (await res.json()) as SessionResponse };
  } catch (err) {
    return { ok: false, kind: 'error', error: networkFailureToAppError(err) };
  }
}

const formUrl = (sessionId: string, formId: string, part: 'signature' | 'draft') =>
  `${env.apiBaseUrl}/api/sessions/${encodeURIComponent(sessionId)}/forms/${encodeURIComponent(formId)}/${part}`;

export async function signPcsForm(
  sessionId: string,
  formId: string,
  payload: { revision: number; sourceVersion: number; typedSignature: string } & Partial<FormAnswers>,
): Promise<SignPcsFormResult> {
  return putForm(formUrl(sessionId, formId, 'signature'), { ...payload, acknowledged: true });
}

/** Saves unsigned questionnaire / checklist answers (PUT …/draft). */
export async function savePcsFormDraft(
  sessionId: string,
  formId: string,
  payload: { revision: number; sourceVersion: number } & FormAnswers,
): Promise<SignPcsFormResult> {
  return putForm(formUrl(sessionId, formId, 'draft'), payload);
}
