import type { ElementType, ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, User, FileText, ClipboardList, Activity, ShieldCheck, FileSignature, BadgeCheck } from 'lucide-react';
import type { ApplicationDetail } from '@/lib/admin-api';
import type { ApplicationFormat } from '@/lib/admin-display';
import {
  APPLICATION_FORMAT_LABELS,
  applicationFormat,
  displayValue,
  employmentApplicationRows,
  employmentReferenceRows,
  flattenForDisplay,
  formatDate,
  groupDocuments,
  isVerifiedLicense,
  personalInfoRows,
  humanizeKey,
} from '@/lib/admin-display';
import { StatusBadge } from '../StatusBadge';
import { VerifiedLicensePanel } from './VerifiedLicensePanel';
import { ApplicantDocuments, CompletedForms, GeneratedForms, ResumeActions } from './ApplicantDocuments';
import { PcsFormResponses } from './PcsFormResponses';
import { SpecialtyCoverage } from './SpecialtyCoverage';
import { MissingArtifacts } from './MissingArtifacts';
import type { ClinicianWorkflow } from '@/lib/clinician-workflow';
import { AuditSection, DocumentReviewSection, WorkflowSection } from '../../clinicians/WorkflowSections';
import { AuditHistory } from '../../clinicians/AuditHistory';
import { QueueBadge } from '../ClinicianTable';

function Section({ title, icon: Icon, children, id }: { title: string; icon: ElementType; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="bg-white rounded-xl border border-slate-200 overflow-hidden scroll-mt-4">
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100 bg-slate-50">
        <Icon size={16} className="text-slate-500" strokeWidth={1.8} />
        <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function InfoGrid({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">{label}</dt>
          <dd className="text-sm text-slate-800 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const PAYLOAD_GROUPS: { key: string; title: string }[] = [
  { key: 'personalInfo', title: 'Personal details' },
  { key: 'employmentApplication', title: 'Employment application' },
  { key: 'i9Data', title: 'I-9 / work authorization' },
  { key: 'w4Data', title: 'W-4 withholding' },
  { key: 'directDepositData', title: 'Direct deposit' },
  { key: 'safetyEducation', title: 'Safety education' },
  { key: 'signatureData', title: 'Signature' },
];

// A curated, allowlisted read-only summary of the submitted application.
// Every value passes through displayValue(), which hides SSN/bank/token-like
// keys and data: URIs even if the stored payload ever contained them.
function PayloadSummary({ payload, format }: { payload: Record<string, unknown> | null; format: ApplicationFormat }) {
  if (!payload) return <p className="text-sm text-slate-400 italic">No submitted application data available.</p>;

  const groups = PAYLOAD_GROUPS.map(({ key, title }) => {
    const value = payload[key] as Record<string, unknown> | undefined;
    if (key === 'employmentApplication') {
      return { title: format === 'resume' ? 'Applicant details' : title, rows: employmentApplicationRows(value) };
    }
    if (key === 'personalInfo') return { title, rows: personalInfoRows(value) };
    return { title, rows: flattenForDisplay(value) };
  }).filter((g) => g.rows.length > 0);

  const refs = payload.employmentReferences as Record<string, Record<string, unknown>> | undefined;
  const acks = payload.acknowledgements as Record<string, { checked?: unknown }> | undefined;

  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <div key={g.title}>
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">{g.title}</h3>
          <InfoGrid rows={g.rows} />
        </div>
      ))}

      {refs && Object.keys(refs).length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Employment references</h3>
          {Object.entries(refs).map(([refId, ref]) => (
            <div key={refId} className="mb-4">
              <p className="text-xs font-medium text-slate-400 mb-2">{humanizeKey(refId)}</p>
              <InfoGrid rows={employmentReferenceRows(ref)} />
            </div>
          ))}
        </div>
      )}

      {acks && Object.keys(acks).length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Acknowledgements</h3>
          <InfoGrid rows={Object.entries(acks).map(([id, a]) => [humanizeKey(id), displayValue('checked', a?.checked)] as [string, string])} />
        </div>
      )}
    </div>
  );
}

export function ApplicationDetailView({ app, workflow = null }: { app: ApplicationDetail; workflow?: ClinicianWorkflow | null }) {
  const id = encodeURIComponent(app.id);
  const fullName = [app.firstName, app.lastName].filter(Boolean).join(' ') || '—';
  const format = applicationFormat(app.payload, app.documents);
  const resume = app.documents.find((d) => d.docType === 'applicant_resume' && !d.supersededAt);
  const verifiedLicenses = app.documents.filter(isVerifiedLicense);
  // Current documents only; a file replaced during a targeted correction is
  // kept (submitted evidence) and listed apart.
  const current = app.documents.filter((d) => !d.supersededAt);
  // A PCS form's earlier revision is listed with its form (Completed PCS forms), not as a replaced upload.
  const replaced = app.documents.filter((d) => !!d.supersededAt && !d.completedForm && !d.reviewedForm);
  // The generated I-9 / W-4 are shown under Generated forms, not as uploads.
  const applicantDocuments = groupDocuments(current.filter((d) => !isVerifiedLicense(d) && !d.generatedForm && !d.completedForm && !d.reviewedForm));
  const completedForms = current.filter((d) => !!d.completedForm);
  const reviewedForms = current.filter((d) => !!d.reviewedForm);
  const formResponses = app.formResponses ?? [];
  const specialtyCoverage = app.specialtyCoverage ?? [];
  const generatedForm = (form: 'i9' | 'w4') => current.find((d) => d.generatedForm === form) ?? null;
  const source = { kind: 'application', applicationId: app.id } as const;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 sm:px-6 py-4 bg-white border-b border-slate-200 flex-shrink-0">
        <Link href="/admin/applications" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors">
          <ChevronLeft size={16} />
          Clinicians
        </Link>
        <span className="text-slate-300">/</span>
        <span className="text-sm font-semibold text-slate-800">{fullName}</span>
        {workflow ? <QueueBadge queue={workflow.clinician.queue} /> : <StatusBadge status={app.status} />}
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
            format === 'resume' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {APPLICATION_FORMAT_LABELS[format]}
        </span>
        <div className="sm:ml-auto text-right">
          <p className="text-xs text-slate-400">Submitted</p>
          <p className="text-sm font-medium text-slate-700">{formatDate(app.submittedAt)}</p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Section title="Applicant" icon={User}>
              <InfoGrid
                rows={[
                  ['Name', fullName],
                  ['Email', app.email || '—'],
                  ['Phone', app.phone || '—'],
                  ['Application ID', app.id],
                  ['Application status', app.status],
                  ['Submitted', formatDate(app.submittedAt)],
                ]}
              />
            </Section>

            {workflow && <DocumentReviewSection workflow={workflow} />}

            <Section title="Application as submitted" icon={ClipboardList}>
              <p className="mb-4 text-xs text-slate-500">
                The applicant&apos;s answers exactly as submitted on {formatDate(app.submittedAt)}. This record never changes — current
                documents, including any corrected after submission, are under Uploaded documents{workflow ? ' and in the workflow history' : ''}.
              </p>
              <PayloadSummary payload={app.payload} format={format} />
            </Section>
          </div>

          <div className="space-y-6">
            {workflow && <WorkflowSection workflow={workflow} />}

            <Section title="Resume" icon={FileText}>
              {resume ? (
                <ResumeActions source={source} resume={resume} />
              ) : format === 'manual' ? (
                <p className="text-sm text-slate-500">
                  Submitted before resume upload was introduced — work history was entered manually and appears in the application details.
                </p>
              ) : (
                <p className="text-sm text-slate-400 italic">Resume file not found for this application.</p>
              )}
            </Section>

            <Section title="Generated forms" icon={FileSignature}>
              <div className="space-y-3">
                <MissingArtifacts applicationId={app.id} missing={app.missingArtifacts ?? []} recoverable={app.recoverableArtifacts ?? []} />
                <GeneratedForms
                  source={source}
                  forms={[
                    { title: 'Signed W-4', document: generatedForm('w4'), fallbackHref: `/api/admin/w4-pdf/${id}`, fallbackFileName: `W4-${app.id}.pdf` },
                    { title: 'Signed I-9 (Section 1)', document: generatedForm('i9'), fallbackHref: `/api/admin/i9-pdf/${id}`, fallbackFileName: `I9-Section1-${app.id}.pdf` },
                  ]}
                />
                <p className="text-xs text-slate-500 leading-relaxed">
                  Generated at submission and stored privately. The W-4 contains the applicant&apos;s full SSN — handle accordingly.
                </p>
              </div>
            </Section>

            {(completedForms.length > 0 || specialtyCoverage.length > 0) && (
              <Section title="Completed PCS forms" icon={FileSignature}>
                {specialtyCoverage.length > 0 && (
                  <div className="mb-4 border-b border-slate-100 pb-3">
                    <SpecialtyCoverage coverage={specialtyCoverage} />
                  </div>
                )}
                <CompletedForms source={source} documents={completedForms} earlier={app.documents.filter((d) => !!d.supersededAt && !!d.completedForm)} />
                {formResponses.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="mb-2 text-xs font-semibold text-slate-500">Answers</p>
                    <PcsFormResponses applicationId={app.id} source={source} responses={formResponses} completed={completedForms} reviewed={reviewedForms} />
                  </div>
                )}
              </Section>
            )}

            <Section title="Verified License" icon={BadgeCheck}>
              <VerifiedLicensePanel applicationId={app.id} documents={verifiedLicenses} />
            </Section>

            <Section title="Uploaded documents" icon={FileText} id="documents">
              {applicantDocuments.length === 0 ? (
                <p className="text-sm text-slate-400 italic">No documents uploaded.</p>
              ) : (
                <ApplicantDocuments source={source} groups={applicantDocuments} />
              )}
              {replaced.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-500">Replaced during a correction (kept for the record)</p>
                  <ApplicantDocuments source={source} groups={[{ label: null, documents: replaced }]} />
                </div>
              )}
            </Section>

            <Section title="Metadata" icon={Activity}>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs text-slate-400 uppercase tracking-wide mb-0.5">Documents</dt>
                  <dd className="text-sm text-slate-700">{current.length} file{current.length !== 1 ? 's' : ''}</dd>
                </div>
              </dl>
            </Section>

            {workflow && <AuditSection workflow={workflow} />}

            {/* The workflow history already includes the application's own events. */}
            {!workflow && (
              <Section title="Audit log" icon={ShieldCheck}>
                <AuditHistory logs={app.auditLogs} />
              </Section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
