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
import { formGroups, formRowStatus, formsProgress, groupProgressLabel, isReadOnly } from './pcsFormsLogic';

/**
 * PCS Forms — one onboarding step for every Paramount Care form assigned to
 * the applicant, grouped as General Forms, Job Descriptions and Skills
 * Checklists (one Job Description and one Skills Checklist per selected
 * specialty whose package is available), each opened on its own screen (read
 * and sign, answer and sign, or — the JCAHO handbook — read only). The list
 * shows each form's status and each group's progress; the step completes on
 * the server when every required form is signed, so nothing here can lose
 * work — answers and signatures are saved as they're made.
 *
 * Messages: a selected specialty whose forms aren't available yet is told
 * ONCE, as information (it never stops Continue during UAT); the red message
 * by Continue is only for what actually stops the step.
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
          {state.unavailableNotice ? (
            <View testID="pcs-forms-unavailable-notice" style={{ backgroundColor: theme.colors.surfaceAlt, borderRadius: theme.radii.sm, padding: theme.spacing.sm, marginBottom: theme.spacing.md }}>
              <Text style={[theme.typography.caption, { color: theme.colors.text }]}>{state.unavailableNotice}</Text>
            </View>
          ) : null}
          {state.forms.length === 0 ? <EmptyState title="No forms to sign" message="There are no Paramount Care forms for you to sign right now." /> : null}
          {formGroups(state.forms).map((group) => (
            <View key={group.key} style={{ marginBottom: theme.spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: theme.spacing.xs }}>
                <Text accessibilityRole="header" style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>{group.title}</Text>
                {groupProgressLabel(group.forms) ? (
                  <Text testID={`pcs-forms-group-progress-${group.key}`} style={[theme.typography.caption, { color: theme.colors.textMuted }]}>{groupProgressLabel(group.forms)}</Text>
                ) : null}
              </View>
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
            <Text testID="pcs-forms-continue-error" accessibilityLiveRegion="assertive" style={[theme.typography.caption, { color: theme.colors.danger, marginTop: theme.spacing.sm }]}>{notice}</Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
