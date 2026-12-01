import { defaultFormData, formSourceVersion, getOnboardingForm, validateI9, validateW4 } from '@pcs/shared';
import type { DocumentRow } from '../db/queries/documents';
import { hasCompletedForm, readSubmissionRecord, type RequiredArtifact } from './completedForms';
import { formLayout } from './formLayouts';

// ── Signed artifacts an application must carry ───────────────────────────────
//
// What an application must carry is what was required WHEN IT WAS SUBMITTED,
// recorded in its immutable snapshot (completedForms.ts SubmissionRecord) —
// never today's registry, active forms or PCS Forms switch.
//
//  - Recorded applications: every recorded artifact is required. One that is
//    missing (a storage failure after the submission won) is shown to Admin,
//    blocks clearance, and is repairable — on the exact version recorded.
//  - Historical applications (submitted before the record existed): nothing
//    is retroactively required, so nothing blocks clearance. Where the
//    original signed I-9 or W-4 data is complete, a missing PDF can still be
//    generated from it (offered, never required); nothing is fabricated.

export interface MissingArtifact {
  /** 'i9', 'w4', or 'pcs_form:<formId>'. */
  key: string;
  label: string;
  /** Why it can't be generated as things stand, when that is already known. */
  problem?: string;
}

export interface ArtifactStatus {
  /** Whether the application carries a submission record (otherwise historical). */
  recorded: boolean;
  /** Required and missing: blocks clearance. */
  missing: MissingArtifact[];
  /** Not required (historical), missing, and generatable from the original signed data. */
  recoverable: MissingArtifact[];
}

const i9Key = (applicationId: string) => `i9/${applicationId}/i9-section1-signed.pdf`;
const w4Key = (applicationId: string) => `w4/${applicationId}/w4-2026-signed.pdf`;
const I9_LABEL = 'Signed I-9 (Section 1)';
const W4_LABEL = 'Signed W-4';

/** Whether the original signed I-9 data is complete (signature included). */
export function hasSignedI9(formData: { i9Data?: unknown } | null): boolean {
  if (!formData?.i9Data || typeof formData.i9Data !== 'object') return false;
  return Object.keys(validateI9({ ...defaultFormData.i9Data, ...(formData.i9Data as object) })).length === 0;
}

/** Whether the original signed W-4 data is complete (signature included). */
export function hasSignedW4(formData: { w4Data?: unknown } | null): boolean {
  if (!formData?.w4Data || typeof formData.w4Data !== 'object') return false;
  return Object.keys(validateW4({ ...defaultFormData.w4Data, ...(formData.w4Data as object) })).length === 0;
}

/** A recorded PCS form's problem that is already certain without storage: an unknown version, a changed fingerprint, a missing layout. */
function staticFormProblem(a: Extract<RequiredArtifact, { kind: 'pcs_form' }>): string | undefined {
  const form = getOnboardingForm(a.formId);
  if (!form) return `The form "${a.formId}" is not in the form registry.`;
  const version = formSourceVersion(form, a.sourceVersion);
  if (!version) return `Version ${a.sourceVersion} of the ${form.title} is not in the form registry.`;
  if (version.sha256 !== a.sourceSha256) return `The registered fingerprint for version ${a.sourceVersion} of the ${form.title} differs from the one signed.`;
  if (!formLayout(form.id, a.sourceVersion)) return `There is no layout for version ${a.sourceVersion} of the ${form.title}.`;
  return undefined;
}

export function artifactStatus(p: {
  applicationId: string;
  /** The application's immutable snapshot (applications.payload_json, parsed). */
  snapshot: unknown;
  /** The submitting session's form data; null for a historical web submission. */
  sessionFormData: Record<string, unknown> | null;
  documents: readonly DocumentRow[];
}): ArtifactStatus {
  const current = p.documents.filter((d) => !d.superseded_at);
  const hasKey = (key: string) => current.some((d) => d.object_key === key);
  const record = readSubmissionRecord(p.snapshot);

  if (record) {
    const missing: MissingArtifact[] = [];
    for (const a of record.requiredArtifacts) {
      if (a.kind === 'i9' && !hasKey(i9Key(p.applicationId))) missing.push({ key: 'i9', label: I9_LABEL });
      else if (a.kind === 'w4' && !hasKey(w4Key(p.applicationId))) missing.push({ key: 'w4', label: W4_LABEL });
      else if (a.kind === 'pcs_form' && !hasCompletedForm(p.applicationId, p.documents, a.formId, a.sourceVersion)) {
        const title = getOnboardingForm(a.formId)?.title ?? a.formId;
        const problem = staticFormProblem(a);
        missing.push({ key: `pcs_form:${a.formId}`, label: `Signed ${title} (version ${a.sourceVersion})`, ...(problem ? { problem } : {}) });
      }
    }
    return { recorded: true, missing, recoverable: [] };
  }

  // Historical: nothing required; offer what the original signed data supports.
  const recoverable: MissingArtifact[] = [];
  if (p.sessionFormData) {
    if (!hasKey(i9Key(p.applicationId)) && hasSignedI9(p.sessionFormData)) recoverable.push({ key: 'i9', label: I9_LABEL });
    if (!hasKey(w4Key(p.applicationId)) && hasSignedW4(p.sessionFormData)) recoverable.push({ key: 'w4', label: W4_LABEL });
  }
  return { recorded: false, missing: [], recoverable };
}
