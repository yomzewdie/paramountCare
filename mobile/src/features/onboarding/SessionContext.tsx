import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_PACKET_ID } from '@pcs/shared';
import { createSessionEnsurer, type SessionEnsurer } from './ensureSession';
import { deriveProgress, type OnboardingProgress } from './steps';
import { buildStepPatch, type StepPatchInput } from './stepPatch';
import {
  updateSession,
  associateDocument,
  removeDocument,
  reuseDocument,
  stopReusingDocument,
  submitApplication,
  getSession,
  getCorrections,
  type AssociateDocumentOptions,
  type OpenCorrection,
  type SessionResponse,
  type SubmitApplicationSuccess,
  type IncompleteStepInfo,
} from './sessionApi';
import { appError, type AppError } from '../../utils/errors';
import { CorrectionsContext } from './CorrectionsContext';
import { savePcsFormDraft, signPcsForm, type SignPcsFormResult } from '../pcsForms/pcsFormsApi';
import type { FormAnswers } from '@pcs/shared';

export type SessionStatus = 'loading' | 'ready' | 'error';

export type SignPcsFormOutcome =
  | { status: 'signed'; session: SessionResponse }
  | { status: 'source_changed' }
  /** Answers the Worker found missing (by question / item id). */
  | { status: 'invalid'; fieldErrors: Record<string, string> }
  /** A draft met a newer session (the newer one is adopted); the caller decides whether its answers are still current. */
  | { status: 'conflict' }
  | { status: 'error'; error: AppError };

/** What a PCS form signature carries: the version signed, the typed name and, for a questionnaire / checklist, the answers. */
export type PcsFormSignatureInput = { sourceVersion: number; typedSignature: string } & Partial<FormAnswers>;

export type SaveStepResult =
  | { status: 'saved'; session: SessionResponse }
  | { status: 'conflict'; latestSession: SessionResponse }
  | { status: 'error'; error: AppError };

export type SubmitResult =
  | { status: 'submitted'; data: SubmitApplicationSuccess }
  | { status: 'conflict'; latestSession: SessionResponse }
  | { status: 'incomplete'; incompleteSteps: IncompleteStepInfo[] }
  | { status: 'error'; error: AppError };

interface SessionContextValue {
  status: SessionStatus;
  /** The authoritative server session — including its `revision`, preserved
   * exactly as received (M4 instructions §13). No mutation is performed on
   * it in this milestone; a future PATCH-issuing screen reads `revision`
   * from here and must update it from the response, never incrementing it
   * locally or guessing. */
  session: SessionResponse | null;
  /** Presentation-only view derived from `session` + @pcs/shared's packet
   * definition — never a second source of truth for completion. */
  progress: OnboardingProgress | null;
  error: AppError | null;
  refresh: () => Promise<void>;
  /**
   * The one place any screen saves step data — builds a merge-safe PATCH
   * (stepPatch.ts), sends it, and updates this context with whatever the
   * server returns. On success OR conflict, `session` here is always the
   * latest authoritative state; on conflict, the caller's own unsaved local
   * form values are untouched (this function never reaches into a screen's
   * local state) — the caller decides how to reconcile (M5 instructions §7).
   */
  saveStep: (input: Omit<StepPatchInput, 'session'>) => Promise<SaveStepResult>;
  /**
   * M13 hardening: associates an already-uploaded, server-owned object with
   * a named document slot on the current session (e.g. Direct Deposit's
   * voided check) — goes through the ownership-verified
   * `POST /api/sessions/:id/documents/:docType` route rather than the
   * generic PATCH `saveStep` uses, since the Worker needs to check the
   * objectKey was actually uploaded by this applicant before writing
   * anything. Same revision-protected/conflict contract as saveStep.
   */
  associateDocument: (docType: string, objectKey: string, options?: AssociateDocumentOptions) => Promise<SaveStepResult>;
  /** The counterpart to associateDocument — removes one attachment (or, with
   * no objectKey, clears the whole requirement) and deletes the underlying R2
   * object(s) server-side. */
  removeDocument: (docType: string, objectKey?: string) => Promise<SaveStepResult>;
  /** Uses an Identity Documents upload for an I-9 List B / List C slot (the
   * applicant's explicit choice; List C needs `confirmUnrestricted`), or with
   * `null` stops using it. Optional so test doubles needn't provide it. */
  reuseForI9?: (docType: 'list_b' | 'list_c', choice: { source: string; confirmUnrestricted?: boolean } | null) => Promise<SaveStepResult>;
  /**
   * Signs a live PCS form (PUT /api/sessions/:id/forms/:formId/signature) for
   * the source version the applicant's viewer showed, adopting the returned
   * session. On a revision conflict it adopts the newer session and retries
   * once (signing replaces any earlier signature, so a retry is safe).
   */
  signPcsForm?: (formId: string, signature: PcsFormSignatureInput) => Promise<SignPcsFormOutcome>;
  /** Saves a questionnaire / checklist's unsigned answers (save / resume); retries once on a revision conflict. */
  savePcsFormDraft?: (formId: string, draft: { sourceVersion: number } & FormAnswers) => Promise<SignPcsFormOutcome>;
  /**
   * M16 (ADR-029) — the real final application submission via
   * `POST /api/sessions/:id/submit`, never a plain PATCH marking `review`
   * completed (see that route's own doc comment for why). On success
   * (fresh or idempotently-already-submitted), this re-fetches the
   * session directly by id — not via `refresh()`/ensureSession's
   * get-or-create flow, which only ever looks for a still-'active'
   * session — so `session` here always reflects the real post-submission
   * state (`status: 'submitted'`, `applicationId`, `stepStates.review`)
   * afterward, never a locally-reconstructed guess.
   */
  submitApplication: () => Promise<SubmitResult>;
  /** Documents a recruiter asked the applicant to correct (CorrectionsContext). */
  corrections: OpenCorrection[];
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [corrections, setCorrections] = useState<OpenCorrection[]>([]);

  // Best-effort: a failed fetch keeps whatever was last known — corrections
  // are guidance, and the Worker enforces what can actually be changed.
  const loadCorrections = useCallback(async (sessionId: string): Promise<void> => {
    const result = await getCorrections(sessionId);
    if (result.ok) setCorrections(result.data);
  }, []);

  // One ensurer per Provider instance, not a module-level singleton — see
  // ensureSession.ts's own comment for why: a fresh instance every time this
  // Provider mounts (i.e., every sign-in, since it only exists inside the
  // authenticated route group) naturally prevents a stale in-flight
  // ensure() call from a PREVIOUS identity ever resolving into a NEW one's
  // state after a quick sign-out/sign-back-in-as-someone-else. `useRef`
  // (not `useMemo`) because we specifically want a value that is created
  // once and never recreated by dependency changes, not merely memoized.
  const ensurerRef = useRef<SessionEnsurer | null>(null);
  if (ensurerRef.current == null) {
    ensurerRef.current = createSessionEnsurer();
  }

  // Its single-flight guard is still what matters WITHIN this Provider's
  // lifetime: concurrent callers (a React Strict Mode double-invoked
  // effect, a manual refresh() racing the initial load) share the same
  // in-flight promise rather than each racing their own GET-then-POST
  // sequence.
  // Deferred via a microtask (`Promise.resolve().then(...)`) rather than
  // setting state synchronously at the top of this function — react-hooks'
  // set-state-in-effect rule flags a setState call that runs synchronously
  // within an effect's call stack (calling an async function still runs its
  // pre-first-`await` code synchronously). Every state update here happens
  // inside a promise callback instead, which is the documented exception —
  // functionally identical (a microtask tick is imperceptible), just
  // structured so React can't observe it as part of the effect's own render
  // pass.
  const load = useCallback((): Promise<void> => {
    return Promise.resolve().then(async () => {
      setStatus('loading');
      setError(null);
      const outcome = await ensurerRef.current!.ensure(DEFAULT_PACKET_ID);
      if (outcome.ok) {
        setSession(outcome.session);
        setStatus('ready');
        void loadCorrections(outcome.session.sessionId);
      } else {
        setError(outcome.error);
        setStatus('error');
      }
    });
  }, [loadCorrections]);

  useEffect(() => {
    load();
  }, [load]);

  // Reads `session` via a ref, not the closed-over state variable, so this
  // callback's identity can stay stable (empty dep array) while always
  // seeing the CURRENT session at call time — saveStep is invoked from
  // event handlers (button presses), never from a stale render. The ref is
  // updated in an effect (after render/commit), not directly in the
  // component body — react-hooks' refs rule flags a ref write reachable
  // from render itself, even though this exact "mirror the latest prop/state
  // into a ref for callbacks to read" pattern is otherwise standard.
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // Shared by saveStep/associateDocument/removeDocument below — all three
  // hit a revision-protected Worker endpoint with the exact same
  // ok/conflict/error response shape, so there is exactly one place that
  // decides how to fold that into context state and this hook's own
  // SaveStepResult union.
  function applyUpdateResult(result: Awaited<ReturnType<typeof updateSession>>): SaveStepResult {
    // The ref is updated here too, not only by the effect above: uploading
    // several files saves them back to back, and the next save must send this
    // response's revision even if React hasn't committed this update yet.
    if (result.ok) {
      sessionRef.current = result.data;
      setSession(result.data);
      return { status: 'saved', session: result.data };
    }
    if (result.conflict) {
      // The context always reflects the latest authoritative session, even
      // on conflict — but the caller's own unsaved local edits are never
      // touched here; only the caller can safely decide what to do with them.
      sessionRef.current = result.current;
      setSession(result.current);
      return { status: 'conflict', latestSession: result.current };
    }
    return { status: 'error', error: result.error };
  }

  const saveStep = useCallback(async (input: Omit<StepPatchInput, 'session'>): Promise<SaveStepResult> => {
    const current = sessionRef.current;
    if (!current) {
      // Should not happen — screens that can call saveStep only render once
      // status === 'ready', which guarantees a session exists — but fail
      // honestly rather than silently no-op if it ever does.
      return { status: 'error', error: appError('unknown') };
    }

    const payload = buildStepPatch({ ...input, session: current });
    const result = await updateSession(current.sessionId, payload);
    return applyUpdateResult(result);
  }, []);

  const associateDocumentFn = useCallback(async (docType: string, objectKey: string, options?: AssociateDocumentOptions): Promise<SaveStepResult> => {
    const current = sessionRef.current;
    if (!current) return { status: 'error', error: appError('unknown') };
    const result = await associateDocument(current.sessionId, docType, { objectKey, revision: current.revision, ...options });
    const applied = applyUpdateResult(result);
    // A changed document may have answered a correction.
    if (applied.status === 'saved') void loadCorrections(current.sessionId);
    return applied;
  }, [loadCorrections]);

  const removeDocumentFn = useCallback(async (docType: string, objectKey?: string): Promise<SaveStepResult> => {
    const current = sessionRef.current;
    if (!current) return { status: 'error', error: appError('unknown') };
    const result = await removeDocument(current.sessionId, docType, { revision: current.revision, ...(objectKey ? { objectKey } : {}) });
    const applied = applyUpdateResult(result);
    if (applied.status === 'saved') void loadCorrections(current.sessionId);
    return applied;
  }, [loadCorrections]);

  const reuseForI9Fn = useCallback(async (docType: 'list_b' | 'list_c', choice: { source: string; confirmUnrestricted?: boolean } | null): Promise<SaveStepResult> => {
    const current = sessionRef.current;
    if (!current) return { status: 'error', error: appError('unknown') };
    const result = choice
      ? await reuseDocument(current.sessionId, docType, { revision: current.revision, ...choice })
      : await stopReusingDocument(current.sessionId, docType, { revision: current.revision });
    const applied = applyUpdateResult(result);
    if (applied.status === 'saved') void loadCorrections(current.sessionId);
    return applied;
  }, [loadCorrections]);

  // Signing replaces any earlier signature and a draft replaces the earlier
  // draft, so after a revision conflict one retry on the newer session is safe.
  const putPcsForm = useCallback(async (send: (current: SessionResponse) => Promise<SignPcsFormResult>, retryOnConflict = true): Promise<SignPcsFormOutcome> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const current = sessionRef.current;
      if (!current) return { status: 'error', error: appError('unknown') };
      const result = await send(current);
      if (result.ok) {
        setSession(result.data);
        sessionRef.current = result.data;
        // A post-submission correction re-signed: its review status changed.
        if (result.data.status === 'submitted') void loadCorrections(result.data.sessionId);
        return { status: 'signed', session: result.data };
      }
      if (result.kind === 'source_changed') return { status: 'source_changed' };
      if (result.kind === 'invalid') return { status: 'invalid', fieldErrors: result.fieldErrors };
      if (result.kind === 'error') return { status: 'error', error: result.error };
      setSession(result.current);
      sessionRef.current = result.current;
      // A draft is never re-sent blindly: by now it may be older than a signature just made.
      if (!retryOnConflict) return { status: 'conflict' };
    }
    return { status: 'error', error: appError('unknown') };
  }, [loadCorrections]);

  const signPcsFormFn = useCallback(
    (formId: string, signature: PcsFormSignatureInput) => putPcsForm((current) => signPcsForm(current.sessionId, formId, { revision: current.revision, ...signature })),
    [putPcsForm],
  );
  const savePcsFormDraftFn = useCallback(
    (formId: string, draft: { sourceVersion: number } & FormAnswers) => putPcsForm((current) => savePcsFormDraft(current.sessionId, formId, { revision: current.revision, ...draft }), false),
    [putPcsForm],
  );

  const submitApplicationFn = useCallback(async (): Promise<SubmitResult> => {
    const current = sessionRef.current;
    if (!current) return { status: 'error', error: appError('unknown') };

    const result = await submitApplication(current.sessionId, { revision: current.revision });

    if (result.ok) {
      // Re-fetch by id (not refresh()/ensureSession — see this function's
      // own doc comment on the SessionContextValue interface) so `session`
      // reflects the real, authoritative post-submission state.
      const fetched = await getSession(current.sessionId);
      if (fetched.ok) setSession(fetched.data);
      return { status: 'submitted', data: result.data };
    }
    if (result.conflict) {
      setSession(result.current);
      return { status: 'conflict', latestSession: result.current };
    }
    if (result.incomplete) {
      return { status: 'incomplete', incompleteSteps: result.incompleteSteps };
    }
    return { status: 'error', error: result.error };
  }, []);

  const progress = useMemo<OnboardingProgress | null>(
    // formData included: a step stored 'completed' under older rules is shown
    // as not complete (steps.ts effectiveStepStates) — Home and Review agree
    // with what final submission will accept.
    () => (session ? deriveProgress(session.packetId, session.stepStates, session.formData, session.status, session.features) : null),
    [session],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      status, session, progress, error, refresh: load, saveStep,
      associateDocument: associateDocumentFn, removeDocument: removeDocumentFn, reuseForI9: reuseForI9Fn,
      signPcsForm: signPcsFormFn, savePcsFormDraft: savePcsFormDraftFn, submitApplication: submitApplicationFn, corrections,
    }),
    [status, session, progress, error, load, saveStep, associateDocumentFn, removeDocumentFn, reuseForI9Fn, signPcsFormFn, savePcsFormDraftFn, submitApplicationFn, corrections],
  );
  const correctionsValue = useMemo(() => ({ corrections }), [corrections]);

  return (
    <SessionContext.Provider value={value}>
      <CorrectionsContext.Provider value={correctionsValue}>{children}</CorrectionsContext.Provider>
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession() must be used within a SessionProvider');
  return ctx;
}
