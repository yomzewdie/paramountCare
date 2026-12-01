import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { CheckboxField } from '../../components/CheckboxField';
import { TextField } from '../../components/TextField';
import { FormSection } from '../../components/FormSection';
import { Button } from '../../components/Button';
import { ProgressBar } from '../../components/ProgressBar';
import { ErrorState, LoadingState } from '../../components/StatusStates';
import { useTheme } from '../../theme/ThemeProvider';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { formAnswerProgress, localIsoDateOf, validateFormAnswers, type FormAnswers, type FormContent } from '@pcs/shared';
import { useSession } from '../onboarding/SessionContext';
import { usePcsForms } from './usePcsForms';
import { FormPdfViewer } from './FormPdfViewer';
import { ChecklistFields, QuestionnaireFields } from './FormAnswerFields';
import type { PcsFormSummary } from './pcsFormsApi';
import { answersBlocker, canSign, displayDate, hasAnswers, initialAnswers, isReadOnly, signBlocker } from './pcsFormsLogic';

const DRAFT_SAVE_DELAY_MS = 1200;
const DRAFT_RETRY_DELAY_MS = 5000;

/**
 * One PCS form, by type:
 * - Read + Sign: the original PDF, then the acknowledgement exactly as printed
 *   on it, the typed signature and today's date — offered only once the viewer
 *   reports the whole document displayed, for the version the Worker records.
 * - Handbook (read-only reference): the original PDF only; nothing to sign.
 * - Questionnaire / skills checklist: the form's own questions or skills,
 *   answers saved as the applicant goes (and kept if they leave), then the
 *   statement and signature. The original PDF is a tap away.
 * Signatures are saved immediately; the signed PDF is produced from the
 * original form at submission (or straight away for a correction).
 */
export default function PcsFormSignScreen({ formId }: { formId: string }) {
  const { state, reload, refetch, sessionId, isSubmitted } = usePcsForms();

  if (state.status === 'loading' || !sessionId) return <Screen><LoadingState label="Loading form…" /></Screen>;
  if (state.status === 'error') return <Screen><ErrorState message={state.error.message} onRetry={reload} /></Screen>;
  const form = state.forms.find((f) => f.id === formId);
  if (!form) return <Screen><ErrorState message="This form isn't part of your onboarding." /></Screen>;
  const related = (form.relatedForms ?? []).flatMap((id) => state.forms.filter((f) => f.id === id));
  const editable = form.editable ?? !isSubmitted;

  // An open form refetches in place, so it keeps what the applicant typed and any message.
  if (isReadOnly(form)) return <HandbookView form={form} sessionId={sessionId} onRetry={refetch} />;
  if (hasAnswers(form) && form.content) {
    return <AnswerForm key={`${form.id}@${form.source?.version ?? 0}`} form={form} content={form.content} sessionId={sessionId} editable={editable} onReload={refetch} />;
  }
  return <ReadSignForm form={form} related={related} sessionId={sessionId} editable={editable} onReload={refetch} />;
}

function FormHeader({ form }: { form: PcsFormSummary }) {
  const theme = useTheme();
  return (
    <>
      <Text style={[theme.typography.title, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>{form.title}</Text>
      {form.source ? (
        <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginBottom: theme.spacing.md }]}>
          Paramount Care form · version {form.source.version}{form.source.revision ? ` (revised ${form.source.revision})` : ''}
        </Text>
      ) : null}
      {form.correction ? (
        <View testID="pcs-form-correction" style={{ marginBottom: theme.spacing.md, padding: theme.spacing.md, borderRadius: theme.radii.sm, backgroundColor: theme.colors.warningSurface }}>
          <Text style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>Paramount Care asked you to update this form</Text>
          {form.correction.note ? <Text style={[theme.typography.body, { color: theme.colors.text }]}>{form.correction.note}</Text> : null}
          <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: theme.spacing.xs }]}>Your application stays submitted; only this form is reopened.</Text>
        </View>
      ) : null}
    </>
  );
}

function SignedNotice({ form }: { form: PcsFormSummary }) {
  const theme = useTheme();
  if (!form.signature) return null;
  return (
    <View testID="pcs-form-signed" style={{ marginTop: theme.spacing.lg, padding: theme.spacing.md, borderRadius: theme.radii.sm, backgroundColor: theme.colors.successSurface }}>
      <Text style={[theme.typography.body, { color: theme.colors.success, fontWeight: '700' }]}>Signed</Text>
      <Text style={[theme.typography.body, { color: theme.colors.text }]}>Signed as {form.signature.typedSignature} on {displayDate(form.signature.signedDate)}</Text>
    </View>
  );
}

function SignatureFields({ acknowledgement, acknowledged, onAcknowledge, typedSignature, onType, attempted }: {
  acknowledgement: string; acknowledged: boolean; onAcknowledge: (v: boolean) => void; typedSignature: string; onType: (v: string) => void; attempted: boolean;
}) {
  const theme = useTheme();
  return (
    <>
      <CheckboxField label={acknowledgement} value={acknowledged} onChange={onAcknowledge} error={attempted && !acknowledged ? 'You must acknowledge this form before signing' : undefined} />
      <TextField
        label="Electronic Signature" required placeholder="Type your full legal name to sign" value={typedSignature} onChangeText={onType}
        error={attempted && !typedSignature.trim() ? 'Your typed signature is required' : undefined} autoCapitalize="words" returnKeyType="done"
      />
      <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: -theme.spacing.sm, marginBottom: theme.spacing.sm }]}>
        By typing your name you are electronically signing this document. Your signature carries the same legal weight as a handwritten signature under applicable law.
      </Text>
      <Text testID="pcs-form-date" style={[theme.typography.body, { color: theme.colors.text, marginBottom: theme.spacing.md }]}>Date: {displayDate(localIsoDateOf(new Date()))}</Text>
    </>
  );
}

function HandbookView({ form, sessionId, onRetry }: { form: PcsFormSummary; sessionId: string; onRetry: () => void }) {
  const theme = useTheme();
  // Nothing else on this screen: the document gets all the remaining height
  // (its own scroll and zoom), rather than a fixed box inside a scrolling page.
  return (
    <Screen scroll={false}>
      <FormHeader form={form} />
      <Text testID="pcs-form-reference" style={[theme.typography.body, { color: theme.colors.textMuted, marginBottom: theme.spacing.md }]}>
        For reference — there is nothing to sign on this document. You acknowledge it on its review form.
      </Text>
      <FormPdfViewer sessionId={sessionId} formId={form.id} title={form.title} onLoaded={() => undefined} onRetry={onRetry} fill />
    </Screen>
  );
}

function ReadSignForm({ form, related, sessionId, editable, onReload }: { form: PcsFormSummary; related: PcsFormSummary[]; sessionId: string; editable: boolean; onReload: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  const { isConnected } = useNetworkStatus();
  const { signPcsForm } = useSession();
  const [viewedVersion, setViewedVersion] = useState<number | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [typedSignature, setTypedSignature] = useState('');
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);

  const readiness = { viewedVersion, acknowledged, typedSignature };
  const blocker = signBlocker(form, readiness);
  const showSigned = form.status === 'signed' && !form.correction;

  async function handleSign() {
    setAttempted(true);
    if (!form.source || !canSign(form, readiness) || !signPcsForm) return;
    setSigning(true);
    setError(null);
    const outcome = await signPcsForm(form.id, { sourceVersion: form.source.version, typedSignature: typedSignature.trim() });
    setSigning(false);
    if (outcome.status === 'signed') router.back();
    else if (outcome.status === 'source_changed') {
      setViewedVersion(null);
      setError('This form was updated while you had it open. Please review the new version and sign again.');
      onReload();
    } else setError(outcome.status === 'invalid' ? 'Please complete the form before signing.' : outcome.status === 'conflict' ? 'Your application changed on another device. Please try again.' : outcome.error.message);
  }

  return (
    <Screen>
      <FormHeader form={form} />
      {related.map((r) => (
        <View key={r.id} style={{ marginBottom: theme.spacing.md }}>
          <Text style={[theme.typography.body, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>This form acknowledges the {r.title}. Read it first:</Text>
          <Button label={`Open the ${r.title}`} variant="secondary" onPress={() => router.push({ pathname: '/onboarding/forms/[formId]', params: { formId: r.id } })} />
        </View>
      ))}
      <FormPdfViewer sessionId={sessionId} formId={form.id} title={form.title} onLoaded={setViewedVersion} onRetry={() => { setViewedVersion(null); onReload(); }} />

      {showSigned ? <SignedNotice form={form} /> : !editable ? (
        <Text style={[theme.typography.body, { color: theme.colors.textMuted, marginTop: theme.spacing.lg }]}>Your application has been submitted; this form can no longer be changed.</Text>
      ) : (
        <FormSection title="Acknowledgement and signature">
          {form.status === 'needs_resign' ? (
            <Text style={[theme.typography.caption, { color: theme.colors.warning, marginBottom: theme.spacing.sm }]}>This form was updated since you signed it. Please review it and sign again.</Text>
          ) : null}
          <SignatureFields
            acknowledgement={form.acknowledgement ?? 'I have read and understood this form.'}
            acknowledged={acknowledged} onAcknowledge={setAcknowledged} typedSignature={typedSignature} onType={setTypedSignature} attempted={attempted}
          />
          {error ? <Text accessibilityLiveRegion="assertive" style={[theme.typography.caption, { color: theme.colors.danger, marginBottom: theme.spacing.sm }]}>{error}</Text> : null}
          {blocker && attempted ? <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginBottom: theme.spacing.sm }]}>{blocker}</Text> : null}
          <Button
            label={`Sign ${form.title}`} onPress={handleSign} loading={signing} disabled={!isConnected || viewedVersion === null}
            accessibilityHint={viewedVersion === null ? 'Available once the form has loaded' : undefined}
          />
        </FormSection>
      )}
    </Screen>
  );
}

function AnswerForm({ form, content, sessionId, editable, onReload }: { form: PcsFormSummary; content: FormContent; sessionId: string; editable: boolean; onReload: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  const { isConnected } = useNetworkStatus();
  const { signPcsForm, savePcsFormDraft } = useSession();
  const [answers, setAnswers] = useState<FormAnswers>(() => initialAnswers(form));
  // Signed and not reopened: shown as signed, with the option (before submission) to change the answers.
  const [editing, setEditing] = useState(form.status !== 'signed' || !!form.correction);
  const [showOriginal, setShowOriginal] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [typedSignature, setTypedSignature] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftState, setDraftState] = useState<'idle' | 'pending' | 'saving' | 'saved' | 'failed'>('idle');
  const pending = useRef<FormAnswers | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sourceVersion = form.source?.version ?? null;
  // What the server already holds, so an unchanged form is never re-sent.
  const lastSaved = useRef(JSON.stringify(initialAnswers(form)));
  // While a signature is being made (or once made) no draft is written: the signature carries the answers.
  const signingRef = useRef(false);
  // A failed save tries again by itself (not only on the next change).
  const [retryTick, setRetryTick] = useState(0);
  const flushDraft = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const next = pending.current;
    if (!next || sourceVersion === null || !savePcsFormDraft || signingRef.current) return;
    pending.current = null;
    const serialized = JSON.stringify(next);
    if (serialized === lastSaved.current) { setDraftState('saved'); return; }
    setDraftState('saving');
    const outcome = await savePcsFormDraft(form.id, { sourceVersion, ...next });
    if (outcome?.status === 'signed') { lastSaved.current = serialized; setDraftState('saved'); return; }
    if (signingRef.current) return; // signed meanwhile: the signature has the latest answers
    // Not saved (offline, or the session moved on): keep the latest answers pending and try again shortly.
    if (!pending.current) pending.current = next;
    setDraftState('failed');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setRetryTick((n) => n + 1), DRAFT_RETRY_DELAY_MS);
  }, [form.id, sourceVersion, savePcsFormDraft]);
  useEffect(() => { if (retryTick > 0) void flushDraft(); }, [retryTick, flushDraft]);

  // Keep what was answered if the applicant leaves the screen, or the app is
  // backgrounded, before the delay runs out.
  useEffect(() => () => { void flushDraft(); }, [flushDraft]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => { if (next !== 'active') void flushDraft(); });
    return () => sub.remove();
  }, [flushDraft]);

  function change(next: FormAnswers) {
    setAnswers(next);
    if (!editable) return;
    pending.current = next;
    setDraftState('pending');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flushDraft(); }, DRAFT_SAVE_DELAY_MS);
  }

  const localErrors = attempted ? validateFormAnswers(content, answers) : {};
  const errors = { ...serverErrors, ...localErrors };
  const progress = formAnswerProgress(content, answers);
  const blocker = answersBlocker(content, answers, { acknowledged, typedSignature });
  const acknowledgement = content.kind === 'skills_checklist' ? content.attestation : form.acknowledgement ?? 'I have reviewed my answers above.';

  async function handleSign() {
    setAttempted(true);
    if (blocker || !form.source || !signPcsForm) return;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    pending.current = null;
    signingRef.current = true;
    setSigning(true);
    setError(null);
    setServerErrors({});
    const outcome = await signPcsForm(form.id, { sourceVersion: form.source.version, typedSignature: typedSignature.trim(), answers: answers.answers, explanations: answers.explanations });
    setSigning(false);
    if (outcome.status !== 'signed') {
      // Not signed: the answers on screen are the latest — keep them as a draft so nothing is lost.
      signingRef.current = false;
      pending.current = answers;
      void flushDraft();
    }
    if (outcome.status === 'signed') router.back();
    else if (outcome.status === 'invalid') { setServerErrors(outcome.fieldErrors); setError('Some answers are missing. They are marked above.'); }
    else if (outcome.status === 'source_changed') { setError('This form was updated while you had it open. Please review the new version.'); onReload(); }
    else if (outcome.status === 'conflict') setError('Your application changed on another device. Please try again.');
    else setError(outcome.error.message);
  }

  const answerFields = content.kind === 'skills_checklist'
    ? <ChecklistFields content={content} value={answers} onChange={change} errors={errors} />
    : <QuestionnaireFields content={content} value={answers} onChange={change} errors={errors} />;

  return (
    <Screen>
      <FormHeader form={form} />
      <Button label={showOriginal ? 'Hide the original form' : 'View the original form'} variant="secondary" onPress={() => setShowOriginal((v) => !v)} />
      {showOriginal ? (
        <View style={{ marginTop: theme.spacing.sm }}>
          <FormPdfViewer sessionId={sessionId} formId={form.id} title={form.title} onLoaded={() => undefined} onRetry={onReload} />
        </View>
      ) : null}

      {!editing || !editable ? (
        <>
          {form.status === 'signed' ? <SignedNotice form={form} /> : null}
          {!editable ? (
            <Text style={[theme.typography.body, { color: theme.colors.textMuted, marginTop: theme.spacing.lg }]}>Your application has been submitted; this form can no longer be changed.</Text>
          ) : (
            <View style={{ marginTop: theme.spacing.md }}>
              <Button label="Change my answers" variant="secondary" onPress={() => setEditing(true)} />
            </View>
          )}
        </>
      ) : (
        <>
          <View style={{ marginVertical: theme.spacing.md }}>
            <ProgressBar
              percent={progress.total === 0 ? 100 : Math.round((progress.answered / progress.total) * 100)}
              label={content.kind === 'skills_checklist' ? `${progress.answered} of ${progress.total} skills rated` : `${progress.answered} of ${progress.total} questions answered`}
            />
            <Text accessibilityLiveRegion="polite" testID="pcs-draft-state" style={[theme.typography.caption, { color: draftState === 'failed' ? theme.colors.danger : theme.colors.textMuted, marginTop: theme.spacing.xs }]}>
              {draftState === 'saving' || draftState === 'pending' ? 'Saving…' : draftState === 'saved' ? 'Your answers are saved.' : draftState === 'failed' ? "Your latest answers couldn't be saved. Check your connection." : ''}
            </Text>
          </View>
          {answerFields}
          <FormSection title="Signature">
            {form.status === 'needs_resign' ? (
              <Text style={[theme.typography.caption, { color: theme.colors.warning, marginBottom: theme.spacing.sm }]}>This form was updated since you signed it. Please review your answers and sign again.</Text>
            ) : null}
            <SignatureFields acknowledgement={acknowledgement} acknowledged={acknowledged} onAcknowledge={setAcknowledged} typedSignature={typedSignature} onType={setTypedSignature} attempted={attempted} />
            {error ? <Text accessibilityLiveRegion="assertive" style={[theme.typography.caption, { color: theme.colors.danger, marginBottom: theme.spacing.sm }]}>{error}</Text> : null}
            {blocker && attempted ? <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginBottom: theme.spacing.sm }]}>{blocker}</Text> : null}
            <Button label={`Sign ${form.title}`} onPress={handleSign} loading={signing} disabled={!isConnected} />
          </FormSection>
        </>
      )}
    </Screen>
  );
}
