import {
  ADMIN_TIME_ZONE, completedFormDocType, completedFormKey, currentPcsFormSignature, formAnswerFieldValues, formContent, formSourceVersion, getOnboardingForm,
  liveAssignedForms, parseCompletedFormKey, validateFormAnswers, type OnboardingFormData, type OnboardingFormDefinition,
  type SpecialtyPackageCoverage, type SpecialtyUnavailableReason,
} from '@pcs/shared';
import { loadFormSource, sourceProblem, type FormSourceBucket } from './formSources';
import { formLayout } from './formLayouts';
import { renderCompletedForm } from './formPdf';
import { findDocumentsByApplicationId, insertGeneratedDocumentIfNotExistsStmt, type DocumentRow } from '../db/queries/documents';
import { insertAuditLogStmt } from '../db/queries/auditLogs';
import { putOnce } from './writeOnce';

// ── Completed PCS forms: write-once storage ──────────────────────────────────
//
// A completed form is one immutable object per revision under its
// application (completedFormKey): forms/completed/<app>/<form>/v<source
// version>/r<revision>.pdf. Revision 1 is the form as submitted; a later
// correction is the next revision, and the earlier one stays on record
// (superseded, exactly like a corrected upload). An object is written only if
// none exists at its key (putOnce — enforced by storage itself, so two
// concurrent requests can't both write), so whatever was signed first is what
// stays signed.

export interface CompletedFormEnv { DB: D1Database; UPLOADS_BUCKET: R2Bucket }

export type PersistCompletedFormResult =
  | { ok: true; objectKey: string; created: boolean }
  | { ok: false };

/** The next revision number for a form on an application (1 when none yet). */
export async function nextCompletedFormRevision(db: D1Database, applicationId: string, form: OnboardingFormDefinition): Promise<number> {
  const docType = completedFormDocType(form.id);
  const existing = (await findDocumentsByApplicationId(db, applicationId)).filter((d) => d.doc_type === docType);
  return existing.length + 1;
}

export async function persistCompletedForm(
  env: CompletedFormEnv,
  p: { applicationId: string; form: OnboardingFormDefinition; sourceVersion: number; revision: number; pdfBytes: Uint8Array; now: string },
): Promise<PersistCompletedFormResult> {
  const objectKey = completedFormKey(p.applicationId, p.form.id, p.sourceVersion, p.revision);
  try {
    const stored = await putOnce(env.UPLOADS_BUCKET, objectKey, p.pdfBytes, 'application/pdf');
    if (!stored) return { ok: false };

    const result = await insertGeneratedDocumentIfNotExistsStmt(env.DB, {
      applicationId: p.applicationId,
      objectKey,
      fileName: `${p.form.id}-v${p.sourceVersion}-r${p.revision}-${p.applicationId}.pdf`,
      fileSize: stored.size,
      uploadedAt: p.now,
      docType: completedFormDocType(p.form.id),
    }).run();
    const created = (result.meta.changes ?? 0) > 0;
    if (created && p.revision > 1) {
      // A later revision (a correction) supersedes the earlier ones — kept
      // on record, no longer current, exactly like a corrected upload.
      await env.DB.prepare(
        'UPDATE application_documents SET superseded_at = ? WHERE application_id = ? AND doc_type = ? AND object_key <> ? AND superseded_at IS NULL',
      ).bind(p.now, p.applicationId, completedFormDocType(p.form.id), objectKey).run();
    }
    if (created) {
      try {
        await insertAuditLogStmt(env.DB, {
          applicationId: p.applicationId,
          action: 'pcs_form_completed',
          metadataJson: JSON.stringify({ formId: p.form.id, sourceVersion: p.sourceVersion, revision: p.revision }),
          createdAt: p.now,
        }).run();
      } catch (e) {
        console.error('[completedForms] audit log insert failed (non-fatal):', e);
      }
    }
    return { ok: true, objectKey, created };
  } catch (e) {
    console.error('[completedForms] persisting a completed form failed (retry will repair):', e);
    return { ok: false };
  }
}

// ── What the submission must carry, frozen in the application snapshot ──────
//
// At submission the application snapshot (applications.payload_json) records
// exactly which signed artifacts it requires — the I-9, the W-4, and each
// signed PCS form with the source version and fingerprint signed. That record
// never changes: later registry changes, new versions, newly activated forms
// or switching PCS Forms off have no effect on it, and every repair uses it.
// (The applicant's signatures themselves are in the same snapshot, under
// pcsForms.) An application submitted before this record existed has none —
// see applicationArtifacts.ts for how those are treated.

export interface RequiredFormArtifact { kind: 'pcs_form'; formId: string; sourceVersion: number; sourceSha256: string }
export type RequiredArtifact = { kind: 'i9' } | { kind: 'w4' } | RequiredFormArtifact;
export interface SubmissionRecord {
  requiredArtifacts: RequiredArtifact[];
  /**
   * For each specialty the applicant selected, whether its package was given
   * (and which forms) or unavailable (and why), exactly as at submission — so
   * PCS can tell completed requirements from missing source material. Absent
   * from submissions made before it was recorded, or with specialty packages off.
   */
  specialtyCoverage?: SpecialtyPackageCoverage[];
}

const UNAVAILABLE_REASONS: ReadonlySet<string> = new Set<SpecialtyUnavailableReason>(['missing_source', 'not_approved_for_position', 'not_live', 'not_active']);

/** A recorded coverage list, kept only if every entry is well formed (otherwise left out — it never invalidates the record). */
function readSpecialtyCoverage(value: unknown): SpecialtyPackageCoverage[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: SpecialtyPackageCoverage[] = [];
  for (const v of value) {
    if (!v || typeof v !== 'object') return undefined;
    const c = v as Record<string, unknown>;
    if (typeof c.specialty !== 'string' || !Array.isArray(c.formIds) || !c.formIds.every((id): id is string => typeof id === 'string')) return undefined;
    if (c.status === 'assigned' && c.reason === null) out.push({ specialty: c.specialty, status: 'assigned', formIds: c.formIds, reason: null });
    else if (c.status === 'unavailable' && typeof c.reason === 'string' && UNAVAILABLE_REASONS.has(c.reason)) {
      out.push({ specialty: c.specialty, status: 'unavailable', formIds: [], reason: c.reason as SpecialtyUnavailableReason });
    } else return undefined;
  }
  return out;
}

/** The snapshot key the record is stored under. */
export const SUBMISSION_RECORD_KEY = 'submissionRecord';

/** The submission record from an application snapshot, or null (a historical submission, or a malformed record). */
export function readSubmissionRecord(payload: unknown): SubmissionRecord | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = (payload as Record<string, unknown>)[SUBMISSION_RECORD_KEY];
  if (!record || typeof record !== 'object') return null;
  const list = (record as { requiredArtifacts?: unknown }).requiredArtifacts;
  if (!Array.isArray(list)) return null;
  const artifacts: RequiredArtifact[] = [];
  for (const a of list) {
    if (!a || typeof a !== 'object') return null;
    const v = a as Record<string, unknown>;
    if (v.kind === 'i9' || v.kind === 'w4') artifacts.push({ kind: v.kind });
    else if (v.kind === 'pcs_form' && typeof v.formId === 'string' && typeof v.sourceVersion === 'number' && typeof v.sourceSha256 === 'string') {
      artifacts.push({ kind: 'pcs_form', formId: v.formId, sourceVersion: v.sourceVersion, sourceSha256: v.sourceSha256 });
    } else return null;
  }
  const specialtyCoverage = readSpecialtyCoverage((record as { specialtyCoverage?: unknown }).specialtyCoverage);
  return specialtyCoverage ? { requiredArtifacts: artifacts, specialtyCoverage } : { requiredArtifacts: artifacts };
}

// ── At submission ────────────────────────────────────────────────────────────
//
// The same two phases as the I-9 and W-4 (services/submission.ts): every
// signed active form is RENDERED before anything is committed — a missing or
// altered source, or a missing layout, fails the submission while the session
// is still editable — and PERSISTED once the submission has won, with a
// repair on any later retry or from the Admin Portal.

export interface RenderedForm { form: OnboardingFormDefinition; sourceVersion: number; sourceSha256: string; pdfBytes: Uint8Array }

const PACIFIC_DATE_TIME = new Intl.DateTimeFormat('en-US', {
  timeZone: ADMIN_TIME_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
});

/** "Nov 30, 2026, 12:15 PM PST" — the certification line's time, in PCS's zone. */
export function pacificDateTime(iso: string): string {
  return PACIFIC_DATE_TIME.format(new Date(iso)).replace(/[\u202f\u00a0]/g, ' ');
}

/** YYYY-MM-DD → MM/DD/YYYY, as written on the paper forms. */
const slashDate = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}` : iso);

/** The forms a submission must carry: active here, assigned, and signed on their current source version. */
export function signedLiveForms(formData: { employmentApplication?: unknown; pcsForms?: unknown }, activeFormIds: readonly string[]) {
  return liveAssignedForms(formData, activeFormIds).flatMap((form) => {
    const signature = currentPcsFormSignature(form, formData);
    return signature ? [{ form, signature }] : [];
  });
}

/** What rendering reads: the applicant's name and the recorded signatures — from the session or the application snapshot. */
type SignedFormData = { pcsForms?: unknown; personalInfo?: unknown };

interface RecordedSignature { typedSignature: string; signedAt: string; signedDate: string; answers: unknown; explanations: unknown }

/** The signature recorded for a form, if it is complete and for exactly the version and fingerprint given. */
function recordedSignature(formData: SignedFormData, formId: string, version: number, sha256: string): RecordedSignature | null {
  const all = formData.pcsForms;
  if (!all || typeof all !== 'object' || !Object.prototype.hasOwnProperty.call(all, formId)) return null;
  const entry: unknown = (all as Record<string, unknown>)[formId];
  if (!entry || typeof entry !== 'object') return null;
  const s = entry as Record<string, unknown>;
  if (s.acknowledged !== true || s.sourceVersion !== version || s.sourceSha256 !== sha256) return null;
  if (typeof s.typedSignature !== 'string' || !s.typedSignature.trim() || typeof s.signedAt !== 'string' || typeof s.signedDate !== 'string') return null;
  return { typedSignature: s.typedSignature, signedAt: s.signedAt, signedDate: s.signedDate, answers: s.answers, explanations: s.explanations };
}

function applicantNameOf(formData: SignedFormData): string {
  const p = formData.personalInfo && typeof formData.personalInfo === 'object' ? (formData.personalInfo as Record<string, unknown>) : {};
  return [p.firstName, p.middleInitial, p.lastName].map((v) => (typeof v === 'string' ? v.trim() : '')).filter(Boolean).join(' ');
}

type RenderOutcome = { ok: true; pdfBytes: Uint8Array } | { ok: false; problem: string };

/**
 * Renders a signed form on EXACTLY the source version it was signed on — the
 * version's own source PDF (fingerprint-checked) and layout — never a newer
 * one. Fails with a staff-readable reason rather than substituting anything.
 */
export async function renderFormVersion(
  bucket: FormSourceBucket,
  formData: SignedFormData,
  entry: { formId: string; sourceVersion: number; sourceSha256: string },
  unicodeFontBytes: Uint8Array | null,
): Promise<RenderOutcome> {
  const form = getOnboardingForm(entry.formId);
  if (!form) return { ok: false, problem: `The form "${entry.formId}" is not in the form registry.` };
  const version = formSourceVersion(form, entry.sourceVersion);
  if (!version) return { ok: false, problem: `Version ${entry.sourceVersion} of the ${form.title} is not in the form registry.` };
  if (version.sha256 !== entry.sourceSha256) return { ok: false, problem: `The registered fingerprint for version ${entry.sourceVersion} of the ${form.title} differs from the one signed.` };
  const signature = recordedSignature(formData, form.id, entry.sourceVersion, entry.sourceSha256);
  if (!signature) return { ok: false, problem: `The applicant's signature for version ${entry.sourceVersion} of the ${form.title} is not on record.` };
  const layout = formLayout(form.id, entry.sourceVersion);
  if (!layout) return { ok: false, problem: `There is no layout for version ${entry.sourceVersion} of the ${form.title}.` };
  // A questionnaire / checklist: the answers signed, against that version's own content.
  const content = formContent(form.id, entry.sourceVersion);
  const signedAnswers = { answers: signature.answers, explanations: signature.explanations };
  if (content && Object.keys(validateFormAnswers(content, signedAnswers)).length > 0) {
    return { ok: false, problem: `The answers signed for version ${entry.sourceVersion} of the ${form.title} are incomplete.` };
  }
  const source = await loadFormSource(bucket, form, entry.sourceVersion);
  if (!source.ok) return { ok: false, problem: sourceProblem(source.reason, form.title, entry.sourceVersion) };

  const applicantName = applicantNameOf(formData);
  const pdfBytes = await renderCompletedForm(source.bytes, layout, {
    values: { applicantName, signedDate: slashDate(signature.signedDate), ...(content ? formAnswerFieldValues(content, signedAnswers) : {}) },
    signature: { typedName: signature.typedSignature },
    certification: { applicantName, signedAt: pacificDateTime(signature.signedAt), formTitle: form.title, sourceVersion: entry.sourceVersion, sourceSha256: entry.sourceSha256 },
  }, unicodeFontBytes);
  return { ok: true, pdfBytes };
}

async function unicodeFont(bucket: FormSourceBucket): Promise<Uint8Array | null> {
  try {
    const obj = await bucket.get('fonts/i9-unicode.ttf');
    return obj ? new Uint8Array(await obj.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

/** Preflight: renders every signed active form, or throws (nothing is committed). */
export async function renderSignedForms(env: { UPLOADS_BUCKET: FormSourceBucket }, formData: OnboardingFormData, activeFormIds: readonly string[]): Promise<RenderedForm[]> {
  const entries = signedLiveForms(formData, activeFormIds);
  if (entries.length === 0) return [];
  const font = await unicodeFont(env.UPLOADS_BUCKET);
  const rendered: RenderedForm[] = [];
  for (const { form, signature } of entries) {
    const entry = { formId: form.id, sourceVersion: signature.sourceVersion, sourceSha256: signature.sourceSha256 };
    const outcome = await renderFormVersion(env.UPLOADS_BUCKET, formData, entry, font);
    if (!outcome.ok) throw new Error(outcome.problem);
    rendered.push({ form, sourceVersion: entry.sourceVersion, sourceSha256: entry.sourceSha256, pdfBytes: outcome.pdfBytes });
  }
  return rendered;
}

/** After the submission wins: stores each rendered form as revision 1. */
export async function persistSignedForms(env: CompletedFormEnv, p: { applicationId: string; rendered: RenderedForm[]; now: string }): Promise<{ ok: boolean; changed: boolean }> {
  let changed = false;
  for (const { form, sourceVersion, pdfBytes } of p.rendered) {
    const result = await persistCompletedForm(env, { applicationId: p.applicationId, form, sourceVersion, revision: 1, pdfBytes, now: p.now });
    if (!result.ok) return { ok: false, changed };
    changed = changed || result.created;
  }
  return { ok: true, changed };
}

// ── Recovery ─────────────────────────────────────────────────────────────────

export interface FormRecoveryOutcome { formId: string; sourceVersion: number; status: 'present' | 'generated' | 'failed'; problem?: string }

/** Whether an application holds a current signed copy of a form on the given version. */
export function hasCompletedForm(applicationId: string, documents: readonly DocumentRow[], formId: string, sourceVersion: number): boolean {
  return documents.some((d) => {
    if (d.superseded_at || d.doc_type !== completedFormDocType(formId)) return false;
    return parseCompletedFormKey(applicationId, d.object_key)?.sourceVersion === sourceVersion;
  });
}

/**
 * Brings every PCS form the submission record requires into storage, each on
 * the exact version recorded, from the signature in the application snapshot
 * — whatever the registry's current version, the active forms, or the PCS
 * Forms switch say today. Idempotent and write-once: a form already on
 * record is left alone; a surviving object is reused, never re-rendered over.
 */
export async function ensureRecordedFormsGenerated(
  env: CompletedFormEnv,
  p: { applicationId: string; snapshot: SignedFormData; required: readonly RequiredFormArtifact[]; now: string },
): Promise<{ ok: boolean; changed: boolean; outcomes: FormRecoveryOutcome[] }> {
  if (p.required.length === 0) return { ok: true, changed: false, outcomes: [] };
  const docs = await findDocumentsByApplicationId(env.DB, p.applicationId);
  const outcomes: FormRecoveryOutcome[] = [];
  let changed = false;
  let font: Uint8Array | null | undefined;
  for (const entry of p.required) {
    const base = { formId: entry.formId, sourceVersion: entry.sourceVersion };
    if (hasCompletedForm(p.applicationId, docs, entry.formId, entry.sourceVersion)) { outcomes.push({ ...base, status: 'present' }); continue; }
    const form = getOnboardingForm(entry.formId);
    if (!form) { outcomes.push({ ...base, status: 'failed', problem: `The form "${entry.formId}" is not in the form registry.` }); continue; }
    const revision = docs.filter((d) => d.doc_type === completedFormDocType(entry.formId)).length + 1;
    const key = completedFormKey(p.applicationId, entry.formId, entry.sourceVersion, revision);
    let pdfBytes: Uint8Array = new Uint8Array();
    try {
      if (!(await env.UPLOADS_BUCKET.head(key))) {
        if (font === undefined) font = await unicodeFont(env.UPLOADS_BUCKET);
        const rendered = await renderFormVersion(env.UPLOADS_BUCKET, p.snapshot, entry, font);
        if (!rendered.ok) { outcomes.push({ ...base, status: 'failed', problem: rendered.problem }); continue; }
        pdfBytes = rendered.pdfBytes;
      }
    } catch (e) {
      console.error('[completedForms] recovery rendering failed:', e);
      outcomes.push({ ...base, status: 'failed', problem: 'The signed form could not be generated. Try again shortly.' });
      continue;
    }
    const result = await persistCompletedForm(env, { applicationId: p.applicationId, form, sourceVersion: entry.sourceVersion, revision, pdfBytes, now: p.now });
    if (!result.ok) { outcomes.push({ ...base, status: 'failed', problem: 'The signed form could not be stored. Try again shortly.' }); continue; }
    changed = changed || result.created;
    outcomes.push({ ...base, status: 'generated' });
  }
  return { ok: outcomes.every((o) => o.status !== 'failed'), changed, outcomes };
}
