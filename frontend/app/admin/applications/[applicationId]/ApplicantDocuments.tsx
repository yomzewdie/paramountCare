'use client';

import { Download, Eye } from 'lucide-react';
import type { DocumentRecord } from '@/lib/admin-api';
import { formatDate, formatFileSize } from '@/lib/admin-display';
import { downloadUrl, type DocumentSource } from '@/lib/document-viewer';
import { useDocumentViewer } from './DocumentViewer';

const linkClass = 'inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex-shrink-0';

type ListedDocument = Pick<DocumentRecord, 'id' | 'fileName' | 'fileSize' | 'uploadedAt'>;

/** The applicant's uploads, one block per requirement however many files it
 * holds, each file with View and Download — on a submitted application, or
 * on the onboarding summary before submission. */
export function ApplicantDocuments({
  source,
  groups,
}: {
  source: DocumentSource;
  groups: { label: string | null; documents: ListedDocument[] }[];
}) {
  const { openViewer, viewer } = useDocumentViewer(source);

  return (
    <div className="space-y-4">
      {groups.map((group, groupIndex) => {
        const title = group.label ?? group.documents[0].fileName;
        return (
          <div key={group.label ?? `document-${groupIndex}`} className="space-y-1.5">
            {group.label && (
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-slate-500">
                  {group.label}
                  {group.documents.length > 1 && ` — ${group.documents.length} attachments`}
                </p>
                {group.documents.length > 1 && (
                  <button type="button" className={linkClass} onClick={() => openViewer(title, group.documents)} aria-label={`View all ${group.documents.length} attachments of ${group.label}`}>
                    <Eye size={13} />
                    View all
                  </button>
                )}
              </div>
            )}
            <ul className="space-y-2">
              {group.documents.map((doc, index) => (
                <li key={doc.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-slate-800 truncate min-w-0">{doc.fileName}</p>
                    <div className="flex items-center gap-3">
                      <button type="button" className={linkClass} onClick={() => openViewer(title, group.documents, index)} aria-label={`View ${doc.fileName}`}>
                        <Eye size={13} />
                        View
                      </button>
                      <a href={downloadUrl(source, doc.id)} download={doc.fileName} className={linkClass}>
                        <Download size={13} />
                        Download
                      </a>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">
                    {formatFileSize(doc.fileSize)} · {formatDate(doc.uploadedAt)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {viewer}
    </div>
  );
}

/** The resume's View and Download. A Word resume opens the viewer's
 * "preview not available" state with its download. */
export function ResumeActions({ source, resume }: { source: DocumentSource; resume: DocumentRecord }) {
  const { openViewer, viewer } = useDocumentViewer(source);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openViewer('Resume', [resume])}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-semibold rounded-lg transition-colors"
        >
          <Eye size={15} />
          View Resume
        </button>
        <a
          href={downloadUrl(source, resume.id)}
          download={resume.fileName}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg transition-colors"
        >
          <Download size={15} />
          Download Resume
        </a>
      </div>
      <p className="text-xs text-slate-500 truncate">
        {resume.fileName} · {formatFileSize(resume.fileSize)}
      </p>
      {viewer}
    </div>
  );
}

export interface GeneratedFormEntry {
  title: string;
  /** The form's document row, when one exists — opens in the viewer. */
  document: DocumentRecord | null;
  /** The dedicated signed-form download, for an application whose form has
   * no document row (it is then download-only, as before). */
  fallbackHref: string;
  fallbackFileName: string;
}

/** The signed I-9 and W-4 generated at submission: View in the portal's
 * document viewer and Download Original, through the same protected,
 * id-based routes as every other document. */
export function GeneratedForms({ source, forms }: { source: DocumentSource; forms: GeneratedFormEntry[] }) {
  const { openViewer, viewer } = useDocumentViewer(source);
  return (
    <div className="space-y-3">
      {forms.map((form) => (
        <div key={form.title} className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-500">{form.title}</p>
          <div className="flex flex-wrap items-center gap-2">
            {form.document && (
              <button
                type="button"
                onClick={() => openViewer(form.title, [form.document!])}
                aria-label={`View ${form.title}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-semibold rounded-lg transition-colors"
              >
                <Eye size={15} />
                View
              </button>
            )}
            <a
              href={form.document ? downloadUrl(source, form.document.id) : form.fallbackHref}
              download={form.document?.fileName ?? form.fallbackFileName}
              aria-label={`Download original ${form.title}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <Download size={15} />
              Download Original
            </a>
          </div>
        </div>
      ))}
      {viewer}
    </div>
  );
}

const FORM_CATEGORY_LABELS: Record<string, string> = { general: 'General form', job_description: 'Job Description', skills_checklist: 'Skills Checklist' };

/** Completed PCS forms: each official source PDF as the applicant completed
 * and signed it — form name, category, source version and revision,
 * completion date, with View (the secure in-portal viewer) and Download —
 * and, under it, any earlier revision a correction replaced (kept). */
export function CompletedForms({ source, documents, earlier = [] }: { source: DocumentSource; documents: DocumentRecord[]; earlier?: DocumentRecord[] }) {
  const { openViewer, viewer } = useDocumentViewer(source);
  const forms = documents.flatMap((doc) => (doc.completedForm ? [{ doc, form: doc.completedForm }] : []));
  if (forms.length === 0) return <p className="text-sm text-slate-400 italic">No completed PCS forms yet.</p>;
  return (
    <div className="space-y-3">
      {forms.map(({ doc, form }) => {
        const previous = earlier
          .flatMap((d) => (d.completedForm && d.completedForm.formId === form.formId ? [{ d, f: d.completedForm }] : []))
          .sort((a, b) => b.f.revision - a.f.revision);
        const category = form.category ? FORM_CATEGORY_LABELS[form.category] : null;
        return (
          <div key={doc.id} className="space-y-1">
            <p className="text-sm font-semibold text-slate-700">{form.title}</p>
            <p className="text-xs text-slate-500">
              {category ? `${category} · ` : ''}Version {form.sourceVersion}{form.sourceRevision ? ` (PCS revised ${form.sourceRevision})` : ''} · revision {form.revision} · completed {formatDate(doc.uploadedAt)}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => openViewer(form.title, [doc])} aria-label={`View ${form.title}`} className={linkClass}>
                <Eye size={13} /> View
              </button>
              <a href={downloadUrl(source, doc.id)} download={doc.fileName} aria-label={`Download ${form.title}`} className={linkClass}>
                <Download size={13} /> Download
              </a>
            </div>
            {previous.map(({ d, f }) => (
              <div key={d.id} className="flex flex-wrap items-center gap-3 pl-3 border-l border-slate-200">
                <span className="text-xs text-slate-500">
                  Earlier revision {f.revision} · completed {formatDate(d.uploadedAt)}{d.supersededAt ? ` · replaced ${formatDate(d.supersededAt)}` : ''}
                </span>
                <button type="button" onClick={() => openViewer(`${form.title} (revision ${f.revision})`, [d])} aria-label={`View ${form.title} revision ${f.revision}`} className={linkClass}>
                  <Eye size={13} /> View
                </button>
                <a href={downloadUrl(source, d.id)} download={d.fileName} aria-label={`Download ${form.title} revision ${f.revision}`} className={linkClass}>
                  <Download size={13} /> Download
                </a>
              </div>
            ))}
          </div>
        );
      })}
      {viewer}
    </div>
  );
}
