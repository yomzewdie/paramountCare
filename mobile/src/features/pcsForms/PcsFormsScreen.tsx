import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { StepActionBar } from '../../components/StepActionBar';
import { StepRow } from '../../components/StepRow';
import { ErrorState, LoadingState, EmptyState } from '../../components/StatusStates';
import { useTheme } from '../../theme/ThemeProvider';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useStepNavigation } from '../onboarding/stepNavigation';
import { usePcsForms } from './usePcsForms';
import { formGroups, formRowStatus, formsProgress, isReadOnly } from './pcsFormsLogic';

/**
 * PCS Forms — one onboarding step for every Paramount Care form assigned to
 * the applicant, grouped as General Forms, Job Descriptions and Skills
 * Checklists, each opened on its own screen (read and sign, answer and sign,
 * or — the JCAHO handbook — read only). The list shows each form's status; the
 * step completes on the server when every required form is signed (and, when
 * specialty packages are on, the package could be assigned), so nothing here
 * can lose work — answers and signatures are saved as they're made.
 */
export default function PcsFormsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const nav = useStepNavigation();
  const { isConnected } = useNetworkStatus();
  const { state, reload } = usePcsForms();
  const [notice, setNotice] = useState<string | null>(null);

  const progress = state.status === 'ready' ? formsProgress(state.forms) : null;

  function handleComplete() {
    if (!progress) return;
    if (state.status === 'ready' && state.assignmentIssue) {
      setNotice(state.assignmentIssue.message);
      return;
    }
    if (!progress.allSigned) {
      setNotice('Read and sign every form below to continue.');
      return;
    }
    nav.afterComplete();
  }

  return (
    <Screen
      footer={
        <StepActionBar
          completeLabel="Continue"
          onSaveProgress={() => nav.leave()}
          onComplete={handleComplete}
          isSaving={false}
          isCompleting={false}
          disabled={!isConnected || state.status !== 'ready'}
        />
      }
    >
      <Text style={[theme.typography.title, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>PCS Forms</Text>
      <Text style={[theme.typography.body, { color: theme.colors.textMuted, marginBottom: theme.spacing.md }]}>
        Paramount Care forms to complete and sign. Open each one to view the original form, answer any questions, then sign it. Your answers and signatures are saved as you go.
      </Text>

      {state.status === 'loading' ? <LoadingState label="Loading your forms…" /> : null}
      {state.status === 'error' ? <ErrorState message={state.error.message} onRetry={reload} /> : null}

      {state.status === 'ready' && progress ? (
        <>
          <Text accessibilityLiveRegion="polite" testID="pcs-forms-progress" style={[theme.typography.body, { color: theme.colors.textMuted, marginBottom: theme.spacing.md }]}>
            {progress.signed} of {progress.total} {progress.total === 1 ? 'form' : 'forms'} signed
          </Text>
          {state.assignmentIssue ? (
            <Text testID="pcs-forms-assignment-issue" accessibilityLiveRegion="polite" style={[theme.typography.body, { color: theme.colors.warning, marginBottom: theme.spacing.md }]}>
              {state.assignmentIssue.message}
            </Text>
          ) : null}
          {state.forms.length === 0 ? <EmptyState title="No forms to sign" message="There are no Paramount Care forms for you to sign right now." /> : null}
          {formGroups(state.forms).map((group) => (
            <View key={group.key} style={{ marginBottom: theme.spacing.md }}>
              <Text accessibilityRole="header" style={[theme.typography.bodyStrong, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>{group.title}</Text>
              {group.forms.map((form) => (
                <View key={form.id}>
                  <StepRow
                    label={form.title}
                    completed={form.status === 'signed'}
                    status={formRowStatus(form)}
                    required={form.requirement === 'required'}
                    onPress={() => router.push({ pathname: '/onboarding/forms/[formId]', params: { formId: form.id } })}
                  />
                  {isReadOnly(form) ? (
                    <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: -theme.spacing.xs, marginBottom: theme.spacing.sm }]}>For reference — nothing to sign.</Text>
                  ) : null}
                  {form.status === 'needs_resign' ? (
                    <Text style={[theme.typography.caption, { color: theme.colors.warning, marginTop: -theme.spacing.xs, marginBottom: theme.spacing.sm }]}>
                      This form was updated. Please review and sign it again.
                    </Text>
                  ) : null}
                  {form.status === 'not_started' && form.draft ? (
                    <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: -theme.spacing.xs, marginBottom: theme.spacing.sm }]}>Your answers are saved. Finish and sign when ready.</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ))}
          {notice && (!progress.allSigned || state.assignmentIssue) ? (
            <Text accessibilityLiveRegion="assertive" style={[theme.typography.caption, { color: theme.colors.danger, marginTop: theme.spacing.sm }]}>{notice}</Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
