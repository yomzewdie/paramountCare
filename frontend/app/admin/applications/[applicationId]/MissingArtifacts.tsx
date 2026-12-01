'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, FileClock, RefreshCw } from 'lucide-react';
import type { MissingArtifact } from '@/lib/admin-api';

interface RepairOutcome { key: string; status: string; problem?: string }

/**
 * Signed PDFs for this application that aren't stored.
 *
 * - Missing (required): what the application was required to carry when it
 *   was submitted, lost to a storage failure. Clearance waits for them.
 * - Recoverable (not required): an application submitted before signed PDFs
 *   were recorded, whose original signed data can still produce one.
 *
 * "Generate" runs the same idempotent, write-once repair an applicant retry
 * would — always on the exact version that was signed — and shows why any
 * artifact could not be generated.
 */
export function MissingArtifacts({ applicationId, missing, recoverable = [] }: { applicationId: string; missing: MissingArtifact[]; recoverable?: MissingArtifact[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<RepairOutcome[]>([]);
  if (missing.length === 0 && recoverable.length === 0) return null;

  async function repair() {
    setBusy(true);
    setError(null);
    setProblems([]);
    try {
      const res = await fetch(`/api/admin/artifacts/${encodeURIComponent(applicationId)}/repair`, { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as { error?: string; outcomes?: RepairOutcome[] };
      if (!res.ok) {
        setError(body.error ?? 'The signed forms could not be generated. Try again shortly.');
        setProblems((body.outcomes ?? []).filter((o) => o.status === 'failed'));
      }
      router.refresh();
    } catch {
      setError('Unable to reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const button = (label: string, tone: 'danger' | 'neutral') => (
    <button
      type="button"
      onClick={repair}
      disabled={busy}
      className={`inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold rounded-lg disabled:opacity-60 focus:outline-none focus-visible:ring-2 ${
        tone === 'danger' ? 'bg-red-700 hover:bg-red-800 text-white focus-visible:ring-red-500' : 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 focus-visible:ring-slate-400'
      }`}
    >
      <RefreshCw size={14} className={busy ? 'animate-spin' : ''} aria-hidden="true" />
      {busy ? 'Generating…' : label}
    </button>
  );

  const failures = (
    <>
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
      {problems.length > 0 ? (
        <ul className="list-disc pl-5 text-xs text-red-700">{problems.map((p) => <li key={p.key}>{p.problem ?? 'Could not be generated.'}</li>)}</ul>
      ) : null}
    </>
  );

  return (
    <div className="space-y-3">
      {missing.length > 0 ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-red-800">
            <AlertTriangle size={15} aria-hidden="true" />
            Signed forms missing
          </p>
          <p className="text-xs text-red-700">
            Required for this application when it was submitted, but not stored. Clearance waits until they are generated.
          </p>
          <ul className="list-disc pl-5 text-sm text-red-800">
            {missing.map((m) => (
              <li key={m.key}>
                {m.label}
                {m.problem ? <span className="block text-xs text-red-700">{m.problem}</span> : null}
              </li>
            ))}
          </ul>
          {failures}
          {button('Generate missing forms', 'danger')}
        </div>
      ) : null}
      {recoverable.length > 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <FileClock size={15} aria-hidden="true" />
            Not generated at submission
          </p>
          <p className="text-xs text-slate-600">
            This application was submitted before these signed PDFs were required, so they don&apos;t block clearance. They can be generated from the applicant&apos;s original signed answers.
          </p>
          <ul className="list-disc pl-5 text-sm text-slate-700">{recoverable.map((m) => <li key={m.key}>{m.label}</li>)}</ul>
          {missing.length === 0 ? failures : null}
          {missing.length === 0 ? button('Generate from signed data', 'neutral') : null}
        </div>
      ) : null}
    </div>
  );
}
