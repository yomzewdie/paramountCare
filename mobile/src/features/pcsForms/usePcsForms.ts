import { useCallback, useEffect, useState } from 'react';
import { useSession } from '../onboarding/SessionContext';
import { fetchPcsForms, type PcsFormSummary } from './pcsFormsApi';
import type { AppError } from '../../utils/errors';

export type PcsFormsState =
  | { status: 'loading' }
  | { status: 'ready'; forms: PcsFormSummary[]; assignmentIssue: { code: string; message: string } | null; unavailableNotice: string | null }
  | { status: 'error'; error: AppError };

/**
 * The live PCS forms assigned to the applicant, with each one's status, from
 * the Worker. Reloaded whenever the session changes (e.g. right after a
 * signature), so a list never shows a stale status.
 */
export function usePcsForms() {
  const { session } = useSession();
  const sessionId = session?.sessionId ?? null;
  const revision = session?.revision ?? null;
  const [state, setState] = useState<PcsFormsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    void fetchPcsForms(sessionId).then((result) => {
      if (cancelled) return;
      setState(result.ok
        ? { status: 'ready', forms: result.data.forms, assignmentIssue: result.data.assignmentIssue ?? null, unavailableNotice: result.data.unavailableSpecialtiesNotice ?? null }
        : { status: 'error', error: result.error });
    });
    return () => { cancelled = true; };
  }, [sessionId, revision, attempt]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  /** Fetches again but keeps showing the current list meanwhile (an open form keeps its state and messages). */
  const refetch = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  return { state, reload, refetch, sessionId, isSubmitted: session?.status === 'submitted' };
}
