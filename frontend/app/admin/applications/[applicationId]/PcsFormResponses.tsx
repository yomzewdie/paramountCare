'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Eye, FileCheck2 } from 'lucide-react';
import { YES_NO_OPTIONS, choiceKey, followUpApplies, itemColumns, ratingKey, type ChecklistContent, type QuestionnaireContent } from '@pcs/shared';
import type { DocumentRecord, FormResponse } from '@/lib/admin-api';
import { formatDate } from '@/lib/admin-display';
import { downloadUrl, type DocumentSource } from '@/lib/document-viewer';
import { useDocumentViewer } from './DocumentViewer';

const linkClass = 'inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex-shrink-0';

/**
 * What the applicant answered on each signed questionnaire and skills
 * checklist, read from the structured answers (the signed PDF stays the
 * record): checklist ratings grouped by the source's own sections, with the
 * source's rating labels; questionnaire answers with any follow-up text.
 * A skills checklist can be signed off by a PCS Representative — a separate
 * copy of the applicant's current signed PDF; the applicant's copy is never
 * changed and signing off decides nothing about review or clearance.
 */
export function PcsFormResponses({
  applicationId,
  source,
  responses,
  completed,
  reviewed,
}: {
  applicationId: string;
  source: DocumentSource;
  responses: FormResponse[];
  /** Current completed PCS form documents. */
  completed: DocumentRecord[];
  /** PCS Representative signoff copies. */
  reviewed: DocumentRecord[];
}) {
  const { openViewer, viewer } = useDocumentViewer(source);
  if (responses.length === 0) return null;
  return (
    <div className="space-y-4">
      {responses.map((r) => {
        const current = completed.find((d) => d.completedForm?.formId === r.formId);
        const signoffs = reviewed.filter((d) => d.reviewedForm?.formId === r.formId);
        const currentRevision = current?.completedForm?.revision ?? null;
        const signedOff = signoffs.some((d) => d.reviewedForm?.revision === currentRevision);
        return (
          <details key={r.formId} className="rounded-lg border border-slate-200 bg-white">
            <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-slate-700">
              {r.title} <span className="font-normal text-slate-500">· answers{r.signedDate ? ` · signed ${r.signedDate}` : ''}</span>
            </summary>
            <div className="border-t border-slate-100 px-3 py-3 space-y-3">
              {r.content.kind === 'skills_checklist'
                ? <ChecklistAnswers content={r.content} answers={r.answers} explanations={r.explanations} />
                : <QuestionnaireAnswers content={r.content} answers={r.answers} explanations={r.explanations} />}
              {r.content.kind === 'skills_checklist' && (
                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <p className="text-xs font-semibold text-slate-600">{r.content.reviewerLine}</p>
                  {signoffs.map((d) => d.reviewedForm && (
                    <div key={d.id} className="flex flex-wrap items-center gap-3">
                      <span className="text-xs text-slate-600">Signed off copy of revision {d.reviewedForm.revision} · {formatDate(d.uploadedAt)}</span>
                      <button type="button" onClick={() => openViewer(`${r.title} (PCS Representative signoff)`, [d])} aria-label={`View ${r.title} signoff`} className={linkClass}>
                        <Eye size={13} /> View
                      </button>
                      <a href={downloadUrl(source, d.id)} download={d.fileName} aria-label={`Download ${r.title} signoff`} className={linkClass}>
                        <Download size={13} /> Download
                      </a>
                    </div>
                  ))}
                  {current && currentRevision !== null && !signedOff
                    ? <SignoffForm applicationId={applicationId} formId={r.formId} title={r.title} revision={currentRevision} />
                    : null}
                  {!current ? <p className="text-xs text-slate-500">The signed PDF isn&apos;t stored yet — generate it before signing off.</p> : null}
                </div>
              )}
            </div>
          </details>
        );
      })}
      {viewer}
    </div>
  );
}

function ChecklistAnswers({ content, answers, explanations }: { content: ChecklistContent; answers: Record<string, string | string[]>; explanations: Record<string, string> }) {
  const label = (v: string | string[] | undefined) => {
    const option = content.ratingScale.find((o) => o.value === v);
    return option ? `${option.value} = ${option.label}` : 'Not rated';
  };
  const columnLabel = (c: string | null) => content.ratingColumns?.find((o) => o.value === c)?.label ?? '';
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">{content.ratingScale.map((o) => `${o.value} = ${o.label}`).join(' · ')}</p>
      {content.sections.map((section, index) => (
        <div key={section.id}>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
            {[section.heading, section.title || `Section ${index + 1}`].filter(Boolean).join(' — ')}
          </h4>
          <table className="w-full text-xs">
            <tbody>
              {section.items.flatMap((item) => itemColumns(content, item).map((column) => (
                <tr key={ratingKey(item.id, column)} className="border-b border-slate-50 last:border-0">
                  <td className="py-1 pr-3 text-slate-700">
                    {[item.parentGroup, item.group].filter(Boolean).map((g) => <span key={g} className="text-slate-400">{g} </span>)}
                    {item.label}{column ? <span className="text-slate-400"> · {columnLabel(column)}</span> : null}
                    {item.choice && column === itemColumns(content, item)[0] ? (
                      <span className="text-slate-500"> — {item.choice.options.find((o) => o.value === answers[choiceKey(item.id)])?.label ?? 'not answered'}</span>
                    ) : null}
                  </td>
                  <td className="py-1 text-right font-medium text-slate-800 whitespace-nowrap">{label(answers[ratingKey(item.id, column)])}</td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      ))}
      {(content.textTables ?? []).map((t) => {
        const rows = [
          ...t.rows.map((r) => [r.label, explanations[`${t.id}.${r.id}`]] as const),
          ...Array.from({ length: t.otherRows ?? 0 }, (_, n) => [explanations[`${t.id}.other${n + 1}.label`], explanations[`${t.id}.other${n + 1}.value`]] as const),
        ].filter(([, v]) => !!v);
        return (
          <div key={t.id}>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">{t.title}</h4>
            {rows.length === 0 ? <p className="text-xs text-slate-400 italic">Nothing entered.</p> : (
              <table className="w-full text-xs"><tbody>
                {rows.map(([k, v], i) => <tr key={`${t.id}-${i}`}><td className="py-1 pr-3 text-slate-700">{k ?? '—'}</td><td className="py-1 text-right text-slate-800">{v}</td></tr>)}
              </tbody></table>
            )}
          </div>
        );
      })}
    </div>
  );
}

function QuestionnaireAnswers({ content, answers, explanations }: { content: QuestionnaireContent; answers: Record<string, string | string[]>; explanations: Record<string, string> }) {
  return (
    <dl className="space-y-2">
      {content.sections.flatMap((s) => s.questions).map((q) => {
        const options = q.kind === 'yes_no' ? YES_NO_OPTIONS : q.options ?? [];
        const a = answers[q.id];
        const shown = (Array.isArray(a) ? a : a ? [a] : []).map((v) => options.find((o) => o.value === v)?.label ?? v);
        return (
          <div key={q.id}>
            <dt className="text-xs text-slate-600">{q.prompt}</dt>
            <dd className="text-sm font-medium text-slate-800">{shown.length > 0 ? shown.join(', ') : '—'}</dd>
            {(q.followUps ?? []).filter((f) => followUpApplies(a, f) && explanations[f.id]).map((f) => (
              <dd key={f.id} className="text-xs text-slate-700"><span className="text-slate-500">{f.prompt}</span> {explanations[f.id]}</dd>
            ))}
          </div>
        );
      })}
    </dl>
  );
}

function SignoffForm({ applicationId, formId, title, revision }: { applicationId: string; formId: string; title: string; revision: number }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = `signoff-${formId}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError('Enter your name to sign off.'); return; }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/forms/${encodeURIComponent(applicationId)}/${encodeURIComponent(formId)}/signoff`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision, reviewerName: name.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) setError(body.error ?? 'The signoff could not be recorded. Try again.');
      router.refresh();
    } catch {
      setError('Unable to reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2" aria-label={`Sign off ${title}`}>
      <label htmlFor={inputId} className="block text-xs text-slate-600">
        Your name, as it should appear on the PCS Representative line (today&apos;s date is added)
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id={inputId}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          autoComplete="name"
          className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        />
        <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          <FileCheck2 size={14} aria-hidden="true" /> {busy ? 'Signing off…' : 'Sign off'}
        </button>
      </div>
      <p className="text-xs text-slate-500">Creates a separate signed-off copy of revision {revision}. The applicant&apos;s signed PDF is not changed.</p>
      {error ? <p role="alert" className="text-xs text-red-700">{error}</p> : null}
    </form>
  );
}
