// Server-side fetch helpers for the Admin Portal.
// These run in Next.js Server Components — no 'use client' needed.
// All requests target /api/admin/* which requires a valid admin_token cookie.

import { cookies } from 'next/headers';

import { getWorkerBaseUrl } from './server-config';
import type { InvitesPage } from './invitations';
import { DOC_TYPE_LABELS } from './document-labels';
import { clinicianSearchParams, type ClinicianPage, type ClinicianQueryParams, type OnboardingSummary } from './clinicians';
import type { ClinicianWorkflow } from './clinician-workflow';
import { formContent, type FormContent } from '@pcs/shared';

function getApiBase(): string {
  return getWorkerBaseUrl();
}

async function adminFetch(path: string, init?: RequestInit): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value ?? '';
  return fetch(`${getApiBase()}${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      cookie: `admin_token=${token}`,
    },
    cache: 'no-store',
  });
}

// ── Types ─────────────────────────────────────────────────────────────────────

// The Worker's detail response carries no storage locations: each document has
// its id (every view and download goes through /api/admin/documents/
// <applicationId>/<documentId>) and, for labelling, the snapshot field that
// references it (`payloadRef`).
export interface DocumentRecord {
  id: number;
  /** Upload slot (e.g. 'applicant_resume'); null for generated forms and legacy rows. */
  docType: string | null;
  label: string | null;
  fileName: string;
  fileSize: number;
  uploadedAt: string;
  /** Set when a targeted correction replaced or removed this submitted file
   * (kept, but no longer current). */
  supersededAt?: string | null;
  /** The signed I-9 or W-4 generated at submission; null for everything else. */
  generatedForm?: 'i9' | 'w4' | null;
  /** A completed PCS form (the official source PDF, signed); null for everything else. */
  completedForm?: CompletedFormRecord | null;
  /** A PCS Representative's signoff copy of a completed form (a separate document); null otherwise. */
  reviewedForm?: ReviewedFormRecord | null;
}

export interface ReviewedFormRecord { formId: string; title: string; sourceVersion: number; revision: number }

/** The structured answers behind a signed questionnaire / skills checklist, with the content of the version signed. */
export interface FormResponse {
  formId: string;
  title: string;
  type: string;
  sourceVersion: number;
  signedAt: string | null;
  signedDate: string | null;
  content: FormContent;
  answers: Record<string, string | string[]>;
  explanations: Record<string, string>;
}

export interface CompletedFormRecord {
  formId: string;
  title: string;
  /** general | job_description | skills_checklist (absent from an older Worker). */
  category?: string | null;
  sourceVersion: number;
  revision: number;
  /** PCS's own "Revised" date on the source, when it has one. */
  sourceRevision: string | null;
}

export interface AuditLogRecord {
  id: number;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface ApplicationDetail {
  id: string;
  status: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  submittedAt: string;
  /** The clinician whose session submitted it; null for a historical web application. */
  clinicianRecordId?: number | null;
  payload: Record<string, unknown> | null;
  documents: DocumentRecord[];
  /** Signed PDFs the application should carry but doesn't (a storage failure
   * after submission) — repairable from the Admin Portal. Absent from a
   * Worker that predates the check (treated as none). */
  missingArtifacts?: MissingArtifact[];
  /** Not required (submitted before signed artifacts were recorded) but
   * generatable from the original signed data — offered, never blocking. */
  recoverableArtifacts?: MissingArtifact[];
  /** Signed questionnaire / checklist answers, for review by section. */
  formResponses?: FormResponse[];
  /** Each selected specialty's package as recorded at submission: given, or
   * unavailable and why. Null when the submission recorded none. */
  specialtyCoverage?: SpecialtyCoverage[] | null;
  auditLogs: AuditLogRecord[];
}

export interface SpecialtyCoverage {
  specialty: string;
  label: string;
  status: 'assigned' | 'unavailable';
  forms: { formId: string; title: string }[];
  reasonLabel: string | null;
}

/** Specialty coverage from the Worker, kept only if well formed; null when absent. */
export function readSpecialtyCoverage(value: unknown): SpecialtyCoverage[] | null {
  if (!Array.isArray(value)) return null;
  return value.flatMap((v) => {
    if (!v || typeof v !== 'object') return [];
    const c = v as Record<string, unknown>;
    if (typeof c.specialty !== 'string' || typeof c.label !== 'string' || (c.status !== 'assigned' && c.status !== 'unavailable') || !Array.isArray(c.forms)) return [];
    const forms = c.forms.flatMap((f) => {
      if (!f || typeof f !== 'object') return [];
      const x = f as Record<string, unknown>;
      return typeof x.formId === 'string' && typeof x.title === 'string' ? [{ formId: x.formId, title: x.title }] : [];
    });
    return [{ specialty: c.specialty, label: c.label, status: c.status, forms, reasonLabel: typeof c.reasonLabel === 'string' ? c.reasonLabel : null }];
  });
}

export interface MissingArtifact { key: string; label: string; problem?: string }

/** Missing-artifact entries from the Worker, kept only if well formed. */
export function readMissingArtifacts(value: unknown): MissingArtifact[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v) => {
    if (!v || typeof v !== 'object') return [];
    const a = v as Record<string, unknown>;
    if (typeof a.key !== 'string' || typeof a.label !== 'string') return [];
    return [{ key: a.key, label: a.label, ...(typeof a.problem === 'string' ? { problem: a.problem } : {}) }];
  });
}

// ── Fetch helpers ─────────────────────────────────────────────────────────────

/** One page of the clinician list, filtered, sorted and paged by the Worker. */
export async function fetchClinicians(params: ClinicianQueryParams = {}, pageSize = 20): Promise<ClinicianPage> {
  const qs = clinicianSearchParams(params);
  qs.set('pageSize', String(pageSize));
  const res = await adminFetch(`/api/admin/clinicians?${qs.toString()}`);
  if (!res.ok) throw new Error(`Failed to fetch clinicians: ${res.status}`);
  return res.json() as Promise<ClinicianPage>;
}

/** One clinician's recruiter workflow; null when there is no such clinician. */
export async function fetchClinicianWorkflow(clinicianId: number): Promise<ClinicianWorkflow | null> {
  const res = await adminFetch(`/api/admin/clinicians/${clinicianId}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to fetch clinician: ${res.status}`);
  return res.json() as Promise<ClinicianWorkflow>;
}

/** A clinician's read-only onboarding summary; null when no such session exists. */
export async function fetchOnboardingSummary(sessionId: string): Promise<OnboardingSummary | null> {
  const res = await adminFetch(`/api/admin/sessions/${encodeURIComponent(sessionId)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to fetch onboarding summary: ${res.status}`);
  return res.json() as Promise<OnboardingSummary>;
}

interface WorkerDocumentRecord {
  id: number;
  /** Slot the applicant uploaded it for (application_documents.doc_type); null on legacy rows. */
  docType?: string | null;
  /** The submitted snapshot field that references this file, e.g. 'uploadedDocuments.listA'. */
  payloadRef?: string | null;
  fileName: string;
  fileSize: number;
  uploadedAt: string;
  supersededAt?: string | null;
  generatedForm?: 'i9' | 'w4' | null;
  completedForm?: unknown;
  reviewedForm?: unknown;
}

/** A completed-form reference from the Worker, kept only if well formed. */
function readCompletedForm(value: unknown): CompletedFormRecord | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (typeof v.formId !== 'string' || typeof v.title !== 'string' || typeof v.sourceVersion !== 'number' || typeof v.revision !== 'number') return null;
  return {
    formId: v.formId, title: v.title, category: typeof v.category === 'string' ? v.category : null,
    sourceVersion: v.sourceVersion, revision: v.revision, sourceRevision: typeof v.sourceRevision === 'string' ? v.sourceRevision : null,
  };
}

function readReviewedForm(value: unknown): ReviewedFormRecord | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (typeof v.formId !== 'string' || typeof v.title !== 'string' || typeof v.sourceVersion !== 'number' || typeof v.revision !== 'number') return null;
  return { formId: v.formId, title: v.title, sourceVersion: v.sourceVersion, revision: v.revision };
}

const isStringRecord = (v: unknown): v is Record<string, string> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'string');
const isAnswerRecord = (v: unknown): v is Record<string, string | string[]> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'string' || (Array.isArray(x) && x.every((y) => typeof y === 'string')));

/** Form responses from the Worker, kept only if well formed; the content shown is the registry's own for that version. */
export function readFormResponses(value: unknown): FormResponse[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v) => {
    if (!v || typeof v !== 'object') return [];
    const r = v as Record<string, unknown>;
    if (typeof r.formId !== 'string' || typeof r.title !== 'string' || typeof r.type !== 'string' || typeof r.sourceVersion !== 'number') return [];
    // Never trust content off the wire: the shared definition for the version signed.
    const content = formContent(r.formId, r.sourceVersion);
    if (!content || !isAnswerRecord(r.answers)) return [];
    return [{
      formId: r.formId, title: r.title, type: r.type, sourceVersion: r.sourceVersion,
      signedAt: typeof r.signedAt === 'string' ? r.signedAt : null, signedDate: typeof r.signedDate === 'string' ? r.signedDate : null,
      content, answers: r.answers, explanations: isStringRecord(r.explanations) ? r.explanations : {},
    }];
  });
}

export { DOC_TYPE_LABELS } from './document-labels';

const UPLOADED_DOCUMENT_LABELS: Record<string, string> = {
  listA: DOC_TYPE_LABELS.list_a,
  listB: DOC_TYPE_LABELS.list_b,
  listC: DOC_TYPE_LABELS.list_c,
  nursingLicense: DOC_TYPE_LABELS.nursing_license,
  cprCertification: DOC_TYPE_LABELS.cpr_cert,
  driversLicense: DOC_TYPE_LABELS.drivers_license,
  socialSecurityCard: DOC_TYPE_LABELS.social_security_card,
};

const VACCINE_STEP_LABELS: Record<string, string> = {
  hep_b_declination: DOC_TYPE_LABELS.hep_b_vaccination_proof,
  tdap_declination: DOC_TYPE_LABELS.tdap_vaccination_proof,
  flu_declination: DOC_TYPE_LABELS.flu_vaccination_proof,
};

/** The label for a snapshot field that references a document. */
function labelForPayloadRef(ref: string | null | undefined): string | null {
  if (!ref) return null;
  if (ref === 'resumeDocument') return DOC_TYPE_LABELS.applicant_resume;
  if (ref === 'directDepositProofDocument') return DOC_TYPE_LABELS.direct_deposit_voided_check;
  const [field, slot] = ref.split('.');
  if (field === 'vaccineProofDocuments') return VACCINE_STEP_LABELS[slot] ?? 'Vaccination proof';
  if (field === 'uploadedDocuments') return UPLOADED_DOCUMENT_LABELS[slot] ?? slot;
  return null;
}

/**
 * Human label for an uploaded document. Primary source is the recorded
 * `docType` (authoritative — set server-side only by the ownership-verified
 * association route); for older rows without one, falls back to the snapshot
 * field that references the document. A document neither source identifies
 * simply has no label (the page shows its file name).
 */
export function labelDocuments(docs: WorkerDocumentRecord[]): DocumentRecord[] {
  return docs.map((d) => ({
    id: d.id,
    docType: d.docType ?? null,
    label: readCompletedForm(d.completedForm)?.title ?? reviewedLabel(readReviewedForm(d.reviewedForm)) ?? (d.docType ? DOC_TYPE_LABELS[d.docType] : undefined) ?? labelForPayloadRef(d.payloadRef) ?? null,
    fileName: d.fileName,
    fileSize: d.fileSize,
    uploadedAt: d.uploadedAt,
    supersededAt: d.supersededAt ?? null,
    generatedForm: d.generatedForm === 'i9' || d.generatedForm === 'w4' ? d.generatedForm : null,
    completedForm: readCompletedForm(d.completedForm),
    reviewedForm: readReviewedForm(d.reviewedForm),
  }));
}

const reviewedLabel = (r: ReviewedFormRecord | null) => (r ? `${r.title} (PCS Representative signoff)` : undefined);

export async function fetchApplicationDetail(
  applicationId: string,
): Promise<ApplicationDetail | null> {
  const res = await adminFetch(`/api/admin/application/${encodeURIComponent(applicationId)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to fetch application: ${res.status}`);
  const raw = (await res.json()) as Omit<ApplicationDetail, 'documents' | 'missingArtifacts' | 'recoverableArtifacts' | 'formResponses' | 'specialtyCoverage'> & { documents: WorkerDocumentRecord[]; missingArtifacts?: unknown; recoverableArtifacts?: unknown; formResponses?: unknown; specialtyCoverage?: unknown };
  return {
    ...raw, documents: labelDocuments(raw.documents ?? []), missingArtifacts: readMissingArtifacts(raw.missingArtifacts), recoverableArtifacts: readMissingArtifacts(raw.recoverableArtifacts),
    formResponses: readFormResponses(raw.formResponses), specialtyCoverage: readSpecialtyCoverage(raw.specialtyCoverage),
  };
}

export async function fetchInvites(params: { page?: number; pageSize?: number } = {}): Promise<InvitesPage> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const res = await adminFetch(`/api/admin/invites?${qs.toString()}`);
  if (!res.ok) throw new Error(`Failed to fetch invitations: ${res.status}`);
  return res.json() as Promise<InvitesPage>;
}
