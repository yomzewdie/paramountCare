import { View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Screen } from '../../../src/components/Screen';
import { Button } from '../../../src/components/Button';
import { EmptyState } from '../../../src/components/StatusStates';
import { OnboardingHeader } from '../../../src/components/OnboardingHeader';
import { useTheme } from '../../../src/theme/ThemeProvider';
import { useSession } from '../../../src/features/onboarding/SessionContext';
import { groupStepsIntoPhases } from '../../../src/features/onboarding/phases';
import { useStepNavigation } from '../../../src/features/onboarding/stepNavigation';
import type { StepDisplayItem } from '../../../src/features/onboarding/steps';
import PersonalInfoScreen from '../../../src/features/onboarding/PersonalInfoScreen';
import EmploymentApplicationScreen from '../../../src/features/onboarding/EmploymentApplicationScreen';
import AcknowledgementScreen from '../../../src/features/onboarding/AcknowledgementScreen';
import EmploymentReferenceScreen from '../../../src/features/onboarding/EmploymentReferenceScreen';
import W4Screen from '../../../src/features/onboarding/W4Screen';
import I9Screen from '../../../src/features/onboarding/I9Screen';
import VaccineDeclinationScreen from '../../../src/features/onboarding/VaccineDeclinationScreen';
import DirectDepositScreen from '../../../src/features/onboarding/DirectDepositScreen';
import DocumentsScreen from '../../../src/features/onboarding/DocumentsScreen';
import IdentityDocumentsScreen from '../../../src/features/onboarding/IdentityDocumentsScreen';
import PcsFormsScreen from '../../../src/features/pcsForms/PcsFormsScreen';
import ResumeScreen from '../../../src/features/onboarding/ResumeScreen';
import SafetyAcknowledgementsScreen from '../../../src/features/onboarding/SafetyAcknowledgementsScreen';
import ReviewScreen from '../../../src/features/onboarding/ReviewScreen';

// A real form for a migrated step, an honest placeholder for everything
// else — one small registry, so slotting in the next migrated step means
// adding one entry here, not restructuring how a step is reached (M5
// instructions §11, §14/M4's own note about this route's purpose). This
// registry is keyed by step id only — the applicant-facing ORDER a step
// appears in is entirely derived from packet.steps (see steps.ts /
// onboarding/index.tsx), never from this map or from implementation
// history, so employment_ref_1 (built in M6) correctly stays in its real
// packet position even though its real predecessor, employment_application,
// wasn't migrated until M7.
// employment_ref_1, employment_ref_2, AND employment_ref_3 share the exact
// same screen — EmploymentReferenceScreen was written stepId-generic in M6
// specifically so any reference instance needs no new component, only a
// registry entry. employment_ref_3 exists only in travel_rn and is
// OPTIONAL (packets.ts) — being wired in here does not make it the
// applicant's primary "next required action" (see steps.ts's
// resolveNextRequiredStep(), M10 / ADR-022); it just means the applicant
// can open and complete it if they choose to.
// application_statement, background_auth, AND health_info_auth share
// AcknowledgementScreen — generalized in M10 from M8's step-specific
// ApplicationStatementScreen once a second real example (Background
// Authorization) proved they were genuinely identical except
// stepId/heading/legal text; health_info_auth (M11) was independently
// re-confirmed against source to share the exact same model before being
// added here (ADR-022's own instruction: every new acknowledgement step
// needs its own confirmation, not an assumption from the name). See
// ADR-023 for M11's findings.
// w4 (M11) is General RN/LVN's and ICU/ER/Travel's first genuinely
// branch-diverging next step — health_info_auth exists only in
// general_rn/lvn, w4 is reached directly after background_auth for
// icu_rn/er_rn/travel_rn. Both entries below are correct simultaneously;
// which one an applicant actually reaches is entirely determined by their
// own packet (packets.ts), never by a mobile-side role check.
// patient_bill_of_rights (M12) is a fifth real example reusing
// AcknowledgementScreen — identical model, independently re-confirmed.
// i9 (M12) is ICU/ER/Travel's next step after w4, Section 1 only —
// Section 2 (employer/document verification) is Paramount staff's
// responsibility and is deliberately not represented anywhere in this
// app. See ADR-024.
// hep_b_declination (M13) is General RN/LVN's next step after i9 — the
// first required vaccine declination step. VaccineDeclinationScreen is
// stepId-generic (same reasoning as EmploymentReferenceScreen/
// AcknowledgementScreen) so tdap_declination/flu_declination need only a
// registry entry, not new code, once their own metadata is confirmed and
// added to VaccineDeclinationScreen's VACCINE_META. Only hep_b_declination
// is wired in here per "earliest missing step only." See ADR-025.
// direct_deposit (M13) is ICU/ER/Travel's next step after i9 — sourced
// directly from Paramount's real Direct Deposit Authorization form (not
// left as the prior "coming soon" placeholder). Its own next step
// (`documents`) remains an honest placeholder — it has no mobile
// implementation yet and is out of scope for this milestone. See ADR-025.
// tdap_declination (M14) is General RN/LVN's next step after
// hep_b_declination — confirmed structurally identical to it (same
// decision values, same declining/proof-upload behavior, only the copy
// differs), so it reuses VaccineDeclinationScreen with zero new code, per
// the exact reuse-readiness this registry's own hep_b_declination comment
// already anticipated. flu_declination was confirmed and wired in M15 —
// see its own comment below. See ADR-027.
// documents (M14) is ICU/ER/Travel's next step after direct_deposit — the
// real "License & Credential Uploads" checklist (I-9 identity, nursing
// license, CPR/BLS certification), sourced from packets.ts's own
// `i9Uploads`/`requiredUploads` config and the existing web
// UploadSection.tsx's document catalog, not invented. General RN/LVN also
// have this exact step later in their own sequence (after the three
// vaccine declinations + W-4 + I-9) — this one registry entry, keyed by
// step id, correctly serves both branches once each reaches it, the same
// way direct_deposit already does. See ADR-027.
// flu_declination (M15) is General RN/LVN's next step after
// tdap_declination — directly compared (not assumed) against both hep_b
// and tdap and confirmed identical in every structural respect (decision
// values, declining/proof-upload behavior, requiresSignature), differing
// only in copy already added to VaccineDeclinationScreen's VACCINE_META.
// No new component or hook needed, same as tdap's own reuse. See ADR-028.
// safety_acknowledgements (M15) is ICU/ER/Travel's next step after
// documents, AND General RN/LVN's own later step after jcaho_review
// (M16). One registry entry, keyed by step id, correctly serves both
// branches once each reaches it — same pattern as direct_deposit/documents
// above. Deliberately NOT built on AcknowledgementScreen/
// useAcknowledgementForm: the real source model (frontend/components/
// onboarding/SafetySection.tsx) is 8 independent topic checkboxes plus one
// final attestation checkbox, with no typed signature anywhere — a
// genuinely different shape, not a relabeled AcknowledgementEntry. Its own
// already-existing shared validator (validateSafety) and data shape
// (SafetyEducationData) required zero shared-package changes. The
// optional safety_exam step (General RN/LVN only, required: false, real
// label "Clinical Competency Exam" — a different exam from
// safety_acknowledgements' own "Safety & Education Exam" label) remains
// unimplemented and never blocks packet completion — resolveNextRequiredStep
// already filters it out. See ADR-028.
// jcaho_review (M16) is General RN/LVN's next step after documents —
// freshly compared against source (packets.ts) and found structurally
// IDENTICAL to background_auth/health_info_auth/patient_bill_of_rights:
// `{acknowledgementId, requiresSignature: true, text}`, no hasDeclination,
// no per-item structure. Reuses AcknowledgementScreen/useAcknowledgementForm
// with zero new code, exactly like patient_bill_of_rights (M12) — the
// shared validation/completion layer already dispatches it through the
// same generic acknowledgement path. Not present in ICU/ER/Travel's
// packet at all. See ADR-029.
// review (M16) is every packet's final required step — "Review & Submit."
// Confirmed from the real web product (frontend/app/onboarding/demo/page.tsx
// + ReviewSection.tsx) that Review is not merely a read-only summary: its
// own Submit action IS the real final-submission boundary (calls
// /api/submit-onboarding there). ReviewScreen mirrors that same boundary
// for the authenticated mobile session architecture via a new, dedicated
// POST /api/sessions/:sessionId/submit endpoint — server-authoritative,
// idempotent, and never gated on a client-supplied "ready" flag. See
// ADR-029.
// Exported (not just used locally) so the registry mapping itself is
// directly unit-testable without a full screen render — see
// __tests__/stepId.test.ts.
// resume (packet v6) is every packet's first step and the whole "About You &
// Work History" phase — a single PDF upload replacing manual work-history
// entry (see packets.ts).
export const REAL_STEP_SCREENS: Partial<Record<string, React.ComponentType>> = {
  resume: ResumeScreen,
  personal_info: PersonalInfoScreen,
  employment_application: EmploymentApplicationScreen,
  application_statement: AcknowledgementScreen,
  employment_ref_1: EmploymentReferenceScreen,
  employment_ref_2: EmploymentReferenceScreen,
  employment_ref_3: EmploymentReferenceScreen,
  background_auth: AcknowledgementScreen,
  health_info_auth: AcknowledgementScreen,
  w4: W4Screen,
  patient_bill_of_rights: AcknowledgementScreen,
  i9: I9Screen,
  hep_b_declination: VaccineDeclinationScreen,
  tdap_declination: VaccineDeclinationScreen,
  flu_declination: VaccineDeclinationScreen,
  direct_deposit: DirectDepositScreen,
  identity_documents: IdentityDocumentsScreen,
  pcs_forms: PcsFormsScreen,
  documents: DocumentsScreen,
  safety_acknowledgements: SafetyAcknowledgementsScreen,
  jcaho_review: AcknowledgementScreen,
  review: ReviewScreen,
};

export interface PhaseStepPosition {
  phaseLabel: string;
  stepNumber: number;
  totalSteps: number;
}

/** 1-based position of `stepId` within its OWN PHASE (see phases.ts), not
 * the full packet — the 4-phase journey pass deliberately replaced the old
 * global "Step X of 19" framing, since the applicant should think "I'm on
 * section 3 of 4," not "6 of 19 forms left." Never hardcoded: both the
 * phase label and the count are derived from the real, packet-ordered step
 * list (steps.ts's deriveProgress) via groupStepsIntoPhases(). Returns null
 * when the position isn't knowable yet (session/progress still loading) or
 * the id isn't in the list, so the header can fall back to showing nothing
 * rather than a misleading "Step 0 of 0". Exported (like REAL_STEP_SCREENS
 * above) so this is directly unit-testable without a full screen render —
 * see __tests__/stepId.test.ts. */
export function computePhaseStepPosition(steps: StepDisplayItem[] | undefined, stepId: string | undefined): PhaseStepPosition | null {
  if (!stepId || !steps || steps.length === 0) return null;
  const phases = groupStepsIntoPhases(steps);
  for (const phase of phases) {
    const stepIndex = phase.steps.findIndex((s) => s.id === stepId);
    if (stepIndex >= 0) {
      return { phaseLabel: phase.label, stepNumber: stepIndex + 1, totalSteps: phase.steps.length };
    }
  }
  return null;
}

export default function OnboardingStep() {
  const theme = useTheme();
  const { progress } = useSession();
  const { stepId } = useLocalSearchParams<{ stepId: string }>();
  const nav = useStepNavigation((id) => !!REAL_STEP_SCREENS[id]);

  const RealScreen = stepId ? REAL_STEP_SCREENS[stepId] : undefined;
  const stepPosition = computePhaseStepPosition(progress?.steps, stepId);

  if (RealScreen) {
    return (
      <>
        {stepPosition ? (
          <Stack.Screen
            options={{
              header: () => (
                <OnboardingHeader
                  phaseLabel={stepPosition.phaseLabel}
                  stepNumber={stepPosition.stepNumber}
                  totalSteps={stepPosition.totalSteps}
                  onBack={nav.leave}
                  previousLabel={nav.previous?.label}
                  onPrevious={nav.previous ? nav.goPrevious : undefined}
                />
              ),
            }}
          />
        ) : null}
        <RealScreen />
      </>
    );
  }

  const step = progress?.steps.find((s) => s.id === stepId);

  return (
    <Screen>
      <EmptyState
        title={step?.label ?? 'This step'}
        message="This step will be available in an upcoming mobile release. Please check back soon."
      />
      <View style={{ marginTop: theme.spacing.lg }}>
        <Button label="Back to Onboarding" variant="secondary" onPress={nav.leave} />
      </View>
    </Screen>
  );
}
