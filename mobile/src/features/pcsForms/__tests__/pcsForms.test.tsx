import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../theme/ThemeProvider';
import { useSession } from '../../onboarding/SessionContext';
import type { SessionResponse } from '../../onboarding/sessionApi';
import { fetchPcsForms, type PcsFormSummary } from '../pcsFormsApi';
import { formContent, ONBOARDING_FORMS, ratingSlots, type ChecklistContent, type QuestionnaireContent } from '@pcs/shared';
import { AppState, ScrollView, StyleSheet, View } from 'react-native';
import {
  answersBlocker, canSign, checklistInstructions, displayDate, DIGITAL_RATING_INSTRUCTION, formGroups, formRowStatus, formsProgress, initialAnswers, isReadOnly,
  parseViewerMessage, ratingLegendLine, rowStatus, signBlocker,
} from '../pcsFormsLogic';
import { correctionFormId } from '../../onboarding/CorrectionScreen';
import PcsFormsScreen from '../PcsFormsScreen';
import PcsFormSignScreen from '../PcsFormSignScreen';
import { VIEWER_REPORT_TIMEOUT_MS } from '../FormPdfViewer';
import { REAL_STEP_SCREENS } from '../../../../app/(app)/onboarding/[stepId]';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockAfterComplete = jest.fn();
const mockLeave = jest.fn();

jest.mock('../../onboarding/SessionContext', () => ({ useSession: jest.fn() }));
jest.mock('../pcsFormsApi', () => ({ ...jest.requireActual('../pcsFormsApi'), fetchPcsForms: jest.fn() }));
jest.mock('../../../services/tokenStore', () => ({ getAccessToken: () => 'access-token-123', setAccessToken: jest.fn() }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn(), navigate: jest.fn(), dismissAll: jest.fn(), canDismiss: () => true }),
  useLocalSearchParams: () => ({}),
  useNavigation: () => ({ addListener: () => () => {}, dispatch: jest.fn() }),
}));
jest.mock('../../onboarding/stepNavigation', () => ({ useStepNavigation: () => ({ afterComplete: mockAfterComplete, leave: mockLeave }) }));
jest.mock('../../../hooks/useNetworkStatus', () => ({ useNetworkStatus: () => ({ isConnected: true }) }));

const ACK = 'I have read, understand the above information, and I will conform, observe, and uphold the fingernail policy as indicated in the foregoing.';
const METRICS = { frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 20, left: 0, right: 0, bottom: 0 } };
const show = (ui: React.ReactElement) => render(<SafeAreaProvider initialMetrics={METRICS}><ThemeProvider>{ui}</ThemeProvider></SafeAreaProvider>);
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function form(overrides: Partial<PcsFormSummary> = {}): PcsFormSummary {
  return {
    id: 'fingernail_policy', title: 'Fingernail Policy', category: 'general', type: 'READ_SIGN', requirement: 'required', signatureRequired: true,
    acknowledgement: ACK, source: { version: 1, revision: '01/18/2023', pages: 1 }, status: 'not_started', signature: null, ...overrides,
  };
}

function session(extra: Partial<SessionResponse> = {}): SessionResponse {
  return {
    sessionId: 's-1', packetId: 'general_rn', packetVersion: 6, firstName: null, lastName: null, email: null, phone: null,
    stepStates: {}, formData: {}, status: 'active', applicationId: null, revision: 3, completionPercent: 50,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...extra,
  } as SessionResponse;
}

const mockSign = jest.fn();
function provide(forms: PcsFormSummary[], s: SessionResponse = session()) {
  (useSession as jest.Mock).mockReturnValue({ session: s, status: 'ready', progress: null, error: null, refresh: jest.fn(), corrections: [], signPcsForm: mockSign });
  (fetchPcsForms as jest.Mock).mockResolvedValue({ ok: true, data: { forms } });
}

beforeEach(() => jest.clearAllMocks());

describe('PCS forms rules', () => {
  it('progress counts required forms; all signed only when every required one is', () => {
    expect(formsProgress([form(), form({ id: 'b', status: 'signed' })])).toEqual({ signed: 1, total: 2, allSigned: false });
    expect(formsProgress([form({ status: 'signed' }), form({ id: 'opt', requirement: 'optional' })])).toEqual({ signed: 1, total: 1, allSigned: true });
  });

  it('row status: signed → completed, needs re-sign → in progress', () => {
    expect(rowStatus('signed')).toBe('completed');
    expect(rowStatus('needs_resign')).toBe('in_progress');
    expect(rowStatus('not_started')).toBe('not_started');
  });

  it('signing needs the displayed version to be the current one, the acknowledgement and a typed name', () => {
    const f = form();
    expect(canSign(f, { viewedVersion: 1, acknowledged: true, typedSignature: 'Jane Doe' })).toBe(true);
    expect(canSign(f, { viewedVersion: null, acknowledged: true, typedSignature: 'Jane Doe' })).toBe(false);
    expect(canSign(f, { viewedVersion: 2, acknowledged: true, typedSignature: 'Jane Doe' })).toBe(false);
    expect(canSign(f, { viewedVersion: 1, acknowledged: false, typedSignature: 'Jane Doe' })).toBe(false);
    expect(canSign(f, { viewedVersion: 1, acknowledged: true, typedSignature: '   ' })).toBe(false);
    expect(signBlocker(f, { viewedVersion: null, acknowledged: false, typedSignature: '' })).toMatch(/finish loading/);
    expect(signBlocker(f, { viewedVersion: 1, acknowledged: false, typedSignature: '' })).toMatch(/acknowledgement/);
    expect(signBlocker(f, { viewedVersion: 1, acknowledged: true, typedSignature: '' })).toMatch(/legal name/);
    expect(signBlocker(f, { viewedVersion: 1, acknowledged: true, typedSignature: 'J' })).toBeNull();
  });

  it('reads only well-formed viewer messages', () => {
    expect(parseViewerMessage('{"type":"loaded","formId":"fingernail_policy","sourceVersion":1,"pages":1}')).toEqual({ type: 'loaded', formId: 'fingernail_policy', sourceVersion: 1, pages: 1 });
    expect(parseViewerMessage('{"type":"error","formId":"fingernail_policy"}')).toEqual({ type: 'error', formId: 'fingernail_policy' });
    expect(parseViewerMessage('{"type":"loaded","formId":"x"}')).toBeNull();
    expect(parseViewerMessage('not json')).toBeNull();
  });

  it('dates read as on the paper form', () => {
    expect(displayDate('2026-11-30')).toBe('11/30/2026');
  });
});

describe('the PCS Forms step', () => {
  it('is the screen for the pcs_forms step', () => {
    expect(REAL_STEP_SCREENS.pcs_forms).toBe(PcsFormsScreen);
  });

  it('lists each assigned form with its status and progress, and opens a form on tap', async () => {
    provide([form()]);
    show(<PcsFormsScreen />);
    await flush();
    expect(screen.getByTestId('pcs-forms-progress').props.children.join('')).toBe('0 of 1 form signed');
    fireEvent.press(screen.getByText('Fingernail Policy'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/onboarding/forms/[formId]', params: { formId: 'fingernail_policy' } });
  });

  it('Continue waits until every required form is signed', async () => {
    provide([form()]);
    show(<PcsFormsScreen />);
    await flush();
    fireEvent.press(screen.getByText('Continue'));
    expect(mockAfterComplete).not.toHaveBeenCalled();
    expect(screen.getByText('Read and sign every form below to continue.')).toBeTruthy();
  });

  it('with every form signed, Continue moves on; a form needing a re-sign says so', async () => {
    provide([form({ status: 'signed', signature: { typedSignature: 'Jane Doe', signedAt: '2026-11-30T20:00:00.000Z', signedDate: '2026-11-30' } })]);
    show(<PcsFormsScreen />);
    await flush();
    fireEvent.press(screen.getByText('Continue'));
    expect(mockAfterComplete).toHaveBeenCalledTimes(1);

    provide([form({ status: 'needs_resign' })]);
    show(<PcsFormsScreen />);
    await flush();
    expect(screen.getByText('This form was updated. Please review and sign it again.')).toBeTruthy();
  });

  it('a load failure offers a retry', async () => {
    (useSession as jest.Mock).mockReturnValue({ session: session(), status: 'ready', progress: null, error: null, refresh: jest.fn(), corrections: [] });
    (fetchPcsForms as jest.Mock).mockResolvedValue({ ok: false, error: { kind: 'network', message: 'No connection.' } });
    show(<PcsFormsScreen />);
    await flush();
    expect(screen.getByText('No connection.')).toBeTruthy();
  });
});

describe('signing a PCS form', () => {
  const viewer = () => screen.getByTestId('form-viewer');
  const loaded = (formId = 'fingernail_policy', sourceVersion = 1) =>
    act(() => { viewer().props.webviewProps.onMessage({ nativeEvent: { data: JSON.stringify({ type: 'loaded', formId, sourceVersion, pages: 1 }) } }); });
  const signButton = () => screen.getByRole('button', { name: 'Sign Fingernail Policy' });

  it('shows the original form through the authenticated viewer, with the exact wording and today\'s date', async () => {
    provide([form()]);
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    const props = viewer().props.webviewProps;
    expect(props.source.uri).toMatch(/\/api\/sessions\/s-1\/forms\/fingernail_policy\/viewer$/);
    expect(props.source.headers).toEqual({ Authorization: 'Bearer access-token-123' });
    // Only the viewer page itself may load: links can't navigate away.
    expect(props.onShouldStartLoadWithRequest({ url: props.source.uri })).toBe(true);
    expect(props.onShouldStartLoadWithRequest({ url: 'https://example.com' })).toBe(false);
    expect(screen.getByText(ACK)).toBeTruthy();
    expect(screen.getByTestId('pcs-form-date').props.children.join('')).toMatch(/^Date: \d{2}\/\d{2}\/\d{4}$/);
  });

  it('signing stays unavailable until the viewer reports this form\'s current version fully displayed', async () => {
    provide([form()]);
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    expect(signButton().props.accessibilityState.disabled).toBe(true);
    loaded('some_other_form');
    expect(signButton().props.accessibilityState.disabled).toBe(true);
    loaded('fingernail_policy', 1);
    expect(signButton().props.accessibilityState.disabled).toBe(false);
  });

  it('signs with the version shown and the trimmed typed name, then returns to the list', async () => {
    provide([form()]);
    mockSign.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    loaded();
    fireEvent.press(screen.getByRole('checkbox'));
    fireEvent.changeText(screen.getByPlaceholderText('Type your full legal name to sign'), '  Jane Doe  ');
    await act(async () => { fireEvent.press(signButton()); });
    expect(mockSign).toHaveBeenCalledWith('fingernail_policy', { sourceVersion: 1, typedSignature: 'Jane Doe' });
    expect(mockBack).toHaveBeenCalled();
  });

  it('does not sign without the acknowledgement and a name', async () => {
    provide([form()]);
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    loaded();
    await act(async () => { fireEvent.press(signButton()); });
    expect(mockSign).not.toHaveBeenCalled();
    expect(screen.getByText('You must acknowledge this form before signing')).toBeTruthy();
    expect(screen.getByText('Your typed signature is required')).toBeTruthy();
  });

  it('a version shown that is not current cannot be signed', async () => {
    provide([form()]);
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    loaded('fingernail_policy', 0);
    fireEvent.press(screen.getByRole('checkbox'));
    fireEvent.changeText(screen.getByPlaceholderText('Type your full legal name to sign'), 'Jane Doe');
    await act(async () => { fireEvent.press(signButton()); });
    expect(mockSign).not.toHaveBeenCalled();
  });

  it('if the form changed while open, asks the applicant to review the new version', async () => {
    provide([form()]);
    mockSign.mockResolvedValue({ status: 'source_changed' });
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    loaded();
    fireEvent.press(screen.getByRole('checkbox'));
    fireEvent.changeText(screen.getByPlaceholderText('Type your full legal name to sign'), 'Jane Doe');
    await act(async () => { fireEvent.press(signButton()); });
    await flush();
    expect(mockBack).not.toHaveBeenCalled();
    expect(screen.getByText('This form was updated while you had it open. Please review the new version and sign again.')).toBeTruthy();
  });

  it('a signed form shows its signature; after submission an unsigned form is read-only', async () => {
    provide([form({ status: 'signed', signature: { typedSignature: 'Jane Doe', signedAt: '2026-11-30T20:00:00.000Z', signedDate: '2026-11-30' } })]);
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    expect(screen.getByText('Signed as Jane Doe on 11/30/2026')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();

    provide([form()], session({ status: 'submitted' }));
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    expect(screen.getByText('Your application has been submitted; this form can no longer be changed.')).toBeTruthy();
  });

  it('a viewer failure offers a retry that reloads (renewing sign-in) and never enables signing', async () => {
    provide([form()]);
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    act(() => { viewer().props.webviewProps.onMessage({ nativeEvent: { data: JSON.stringify({ type: 'error', formId: 'fingernail_policy' }) } }); });
    expect(screen.getByTestId('form-viewer-error')).toBeTruthy();
    const calls = (fetchPcsForms as jest.Mock).mock.calls.length;
    await act(async () => { fireEvent.press(screen.getByText('Try again')); });
    await flush();
    expect((fetchPcsForms as jest.Mock).mock.calls.length).toBe(calls + 1);
    expect(signButton().props.accessibilityState.disabled).toBe(true);
  });

  it('an expired sign-in (HTTP error) shows the retry, not a broken page', async () => {
    provide([form()]);
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    act(() => { viewer().props.webviewProps.onHttpError({ nativeEvent: { statusCode: 401 } }); });
    expect(screen.getByTestId('form-viewer-error')).toBeTruthy();
  });

  it('the viewer\'s content process ending (iOS memory) shows the retry instead of a blank view; signing stays off', async () => {
    provide([form()]);
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    act(() => { viewer().props.webviewProps.onContentProcessDidTerminate({ nativeEvent: {} }); });
    expect(screen.getByTestId('form-viewer-error')).toBeTruthy();
    expect(signButton().props.accessibilityState.disabled).toBe(true);
  });

  it('Android: the render process going away shows the retry', async () => {
    provide([form()]);
    show(<PcsFormSignScreen formId="fingernail_policy" />);
    await flush();
    act(() => { viewer().props.webviewProps.onRenderProcessGone({ nativeEvent: { didCrash: false } }); });
    expect(screen.getByTestId('form-viewer-error')).toBeTruthy();
  });

  it('a page that never reports (blank) times out into the retry; a page that reported "loaded" does not', async () => {
    jest.useFakeTimers();
    try {
      provide([form()]);
      show(<PcsFormSignScreen formId="fingernail_policy" />);
      await act(async () => { await Promise.resolve(); });
      act(() => { jest.advanceTimersByTime(VIEWER_REPORT_TIMEOUT_MS - 1); });
      expect(screen.queryByTestId('form-viewer-error')).toBeNull();
      act(() => { jest.advanceTimersByTime(1); });
      expect(screen.getByTestId('form-viewer-error')).toBeTruthy();
      expect(signButton().props.accessibilityState.disabled).toBe(true);

      // Retry: this time the page reports in time, and no timeout follows.
      await act(async () => { fireEvent.press(screen.getByText('Try again')); });
      loaded();
      act(() => { jest.advanceTimersByTime(VIEWER_REPORT_TIMEOUT_MS * 2); });
      expect(screen.queryByTestId('form-viewer-error')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('a form not assigned to the applicant is not offered', async () => {
    provide([form()]);
    show(<PcsFormSignScreen formId="job_description_icu" />);
    await flush();
    expect(screen.getByText("This form isn't part of your onboarding.")).toBeTruthy();
  });
});

// ── Questionnaires, skills checklists, the handbook, grouping ──────────────


const QUESTIONNAIRE = formContent('synthetic_questionnaire', 1) as QuestionnaireContent;
const CHECKLIST = formContent('synthetic_skills_checklist', 1) as ChecklistContent;
const questionnaire = (o: Partial<PcsFormSummary> = {}) => form({ id: 'synthetic_questionnaire', title: 'Synthetic Questionnaire', type: 'QUESTIONNAIRE', acknowledgement: 'I certify that my answers above are true.', content: QUESTIONNAIRE, ...o });
const checklist = (o: Partial<PcsFormSummary> = {}) => form({ id: 'synthetic_skills_checklist', title: 'Synthetic Checklist', category: 'skills_checklist', type: 'SKILLS_CHECKLIST', acknowledgement: null, content: CHECKLIST, ...o });
const handbook = () => form({ id: 'jcaho_orientation_handbook', title: 'JCAHO Orientation Handbook', type: 'HANDBOOK', requirement: 'read_only', signatureRequired: false, acknowledgement: null });
const mockDraft = jest.fn();
function provideAnswers(forms: PcsFormSummary[], s: SessionResponse = session(), assignmentIssue: { code: string; message: string } | null = null, unavailableSpecialtiesNotice: string | null = null) {
  (useSession as jest.Mock).mockReturnValue({ session: s, status: 'ready', progress: null, error: null, refresh: jest.fn(), corrections: [], signPcsForm: mockSign, savePcsFormDraft: mockDraft });
  (fetchPcsForms as jest.Mock).mockResolvedValue({ ok: true, data: { forms, assignmentIssue, unavailableSpecialtiesNotice } });
}

describe('PCS form groups and answer rules', () => {
  it('groups General Forms, Job Descriptions, Skills Checklists in that order, leaving out empty groups', () => {
    const jd = form({ id: 'job_description_icu', category: 'job_description' });
    expect(formGroups([checklist(), form(), jd]).map((g) => [g.title, g.forms.map((f) => f.id)])).toEqual([
      ['General Forms', ['fingernail_policy']], ['Job Descriptions', ['job_description_icu']], ['Skills Checklists', ['synthetic_skills_checklist']],
    ]);
    expect(formGroups([form()]).map((g) => g.title)).toEqual(['General Forms']);
  });

  it('the handbook is a read-only reference: never counted, never "to sign"', () => {
    expect(isReadOnly(handbook())).toBe(true);
    expect(formsProgress([handbook(), form({ status: 'signed' })])).toEqual({ signed: 1, total: 1, allSigned: true });
    expect(formRowStatus(handbook())).toBe('not_started');
  });

  it('resumes from the draft, else the answers last signed — never preselected', () => {
    expect(initialAnswers(checklist())).toEqual({ answers: {}, explanations: {} });
    expect(initialAnswers(checklist({ draft: { answers: { a01: '1' }, explanations: {}, savedAt: 'x' } })).answers).toEqual({ a01: '1' });
    expect(initialAnswers(checklist({ signature: { typedSignature: 'J', signedAt: 'x', signedDate: '2026-11-30', answers: { a01: '2' }, explanations: null } })).answers).toEqual({ a01: '2' });
    expect(formRowStatus(checklist({ draft: { answers: { a01: '1' }, explanations: {}, savedAt: 'x' } }))).toBe('in_progress');
  });

  it('signing waits for every answer (and each follow-up an answer calls for), the statement and a name', () => {
    const r = { acknowledged: true, typedSignature: 'Jane' };
    expect(answersBlocker(CHECKLIST, { answers: { a01: '0' } }, r)).toBe('Rate every skill to continue (5 left).');
    expect(answersBlocker(QUESTIONNAIRE, { answers: { used_before: 'yes', shift: 'night' } }, r)).toBe('Answer every question to continue (1 left).');
    expect(answersBlocker(QUESTIONNAIRE, { answers: { used_before: 'no', shift: 'night' } }, { ...r, acknowledged: false })).toMatch(/statement/);
    expect(answersBlocker(QUESTIONNAIRE, { answers: { used_before: 'no', shift: 'night' } }, r)).toBeNull();
  });
});

describe('the grouped PCS Forms step', () => {
  it('shows each group with its forms, the handbook as reference, and a saved draft', async () => {
    provideAnswers([form(), handbook(), checklist({ draft: { answers: { a01: '1' }, explanations: {}, savedAt: 'x' } })]);
    show(<PcsFormsScreen />);
    await flush();
    expect(screen.getByText('General Forms')).toBeTruthy();
    expect(screen.getByText('Skills Checklists')).toBeTruthy();
    expect(screen.getByText('For reference — nothing to sign.')).toBeTruthy();
    expect(screen.getByText('Your answers are saved. Finish and sign when ready.')).toBeTruthy();
    expect(screen.getByTestId('pcs-forms-progress').props.children.join('')).toBe('0 of 2 forms signed');
  });

  it('an unavailable specialty is told once, as information, and does not stop Continue; no recruiter promise', async () => {
    const notice = "The specialty forms for ER aren't available in the app yet, so they aren't included below. You can complete the forms listed here and continue.";
    provideAnswers([form({ status: 'signed', signature: { typedSignature: 'J', signedAt: 'x', signedDate: '2026-11-30' } })], session(), null, notice);
    show(<PcsFormsScreen />);
    await flush();
    expect(screen.getAllByText(notice)).toHaveLength(1);
    expect(screen.queryByText(/recruiter/i)).toBeNull();
    fireEvent.press(screen.getByText('Continue'));
    expect(mockAfterComplete).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('pcs-forms-continue-error')).toBeNull();
  });

  it('only a real blocker (no specialty chosen) stops Continue, shown once by Continue', async () => {
    const message = 'Choose your specialty in Applicant Details so we can assign your specialty forms.';
    provideAnswers([form({ status: 'signed', signature: { typedSignature: 'J', signedAt: 'x', signedDate: '2026-11-30' } })], session(), { code: 'no_specialty', message });
    show(<PcsFormsScreen />);
    await flush();
    expect(screen.queryByText(message)).toBeNull();
    fireEvent.press(screen.getByText('Continue'));
    expect(mockAfterComplete).not.toHaveBeenCalled();
    expect(screen.getAllByText(message)).toHaveLength(1);
  });

  it('several specialties: each group shows its forms and its own progress', async () => {
    const jd = (id: string, title: string, status: 'signed' | 'not_started') => form({ id, title, category: 'job_description', status, ...(status === 'signed' ? { signature: { typedSignature: 'J', signedAt: 'x', signedDate: '2026-11-30' } } : {}) });
    provideAnswers([
      form({ status: 'signed', signature: { typedSignature: 'J', signedAt: 'x', signedDate: '2026-11-30' } }),
      jd('job_description_icu', 'ICU Job Description', 'signed'),
      jd('job_description_or', 'OR Job Description', 'not_started'),
    ]);
    show(<PcsFormsScreen />);
    await flush();
    expect(screen.getByText('ICU Job Description')).toBeTruthy();
    expect(screen.getByText('OR Job Description')).toBeTruthy();
    expect(screen.getByTestId('pcs-forms-group-progress-general').props.children).toBe('1 of 1 signed');
    expect(screen.getByTestId('pcs-forms-group-progress-job_description').props.children).toBe('1 of 2 signed');
    expect(screen.getByTestId('pcs-forms-progress').props.children.join('')).toBe('2 of 3 forms signed');
    fireEvent.press(screen.getByText('Continue'));
    expect(mockAfterComplete).not.toHaveBeenCalled();
    expect(screen.getByTestId('pcs-forms-continue-error').props.children).toBe('Read and sign every form below to continue.');
  });
});

describe('answering and signing a questionnaire or checklist', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const flushTimers = () => act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });

  it('the handbook opens in the viewer with nothing to sign', async () => {
    provideAnswers([handbook()]);
    show(<PcsFormSignScreen formId="jcaho_orientation_handbook" />);
    await flushTimers();
    expect(screen.getByTestId('pcs-form-reference')).toBeTruthy();
    expect(screen.getByTestId('form-viewer')).toBeTruthy();
    // The handbook gets the whole remaining height, not the fixed in-form box.
    expect(screen.getByTestId('form-viewer-frame').props.style).toMatchObject({ flex: 1 });
    expect(screen.getByTestId('form-viewer-frame').props.style.height).toBeUndefined();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('nothing is preselected; the follow-up appears only for the answer that asks for it; answers save as a draft', async () => {
    provideAnswers([questionnaire()]);
    mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    show(<PcsFormSignScreen formId="synthetic_questionnaire" />);
    await flushTimers();
    expect(screen.getAllByRole('button', { name: /^(Yes|No), required$/ }).every((b) => !b.props.accessibilityState?.selected)).toBe(true);
    expect(screen.queryByText(/If yes, describe:/)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Yes, required' }));
    expect(screen.getByText(/If yes, describe:/)).toBeTruthy();
    expect(mockDraft).not.toHaveBeenCalled();
    await flushTimers();
    expect(mockDraft).toHaveBeenCalledWith('synthetic_questionnaire', { sourceVersion: 1, answers: { used_before: 'yes' }, explanations: {} });
    await flushTimers();
    expect(screen.getByTestId('pcs-draft-state').props.children).toBe('Your answers are saved.');
  });

  it('signing with missing answers marks them and never calls the Worker; a complete form signs with its answers', async () => {
    provideAnswers([questionnaire()]);
    mockSign.mockResolvedValue({ status: 'signed', session: session({ revision: 5 }) });
    mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    show(<PcsFormSignScreen formId="synthetic_questionnaire" />);
    await flushTimers();
    fireEvent.press(screen.getByRole('checkbox', { name: /I certify that my answers above are true/ }));
    fireEvent.changeText(screen.getByPlaceholderText('Type your full legal name to sign'), 'Jane Doe');
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Sign Synthetic Questionnaire' })); });
    expect(mockSign).not.toHaveBeenCalled();
    expect(screen.getAllByText('Answer this question.').length).toBe(2);

    fireEvent.press(screen.getByRole('button', { name: 'No, required' }));
    fireEvent.press(screen.getByRole('radio', { name: 'Night' }));
    await flushTimers(); // the button's double-tap guard, and the draft save
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Sign Synthetic Questionnaire' })); });
    expect(mockSign).toHaveBeenCalledWith('synthetic_questionnaire', { sourceVersion: 1, typedSignature: 'Jane Doe', answers: { used_before: 'no', shift: 'night' }, explanations: {} });
    expect(mockBack).toHaveBeenCalled();
  });

  it('a checklist shows the source\'s scale by section with progress; unrated skills are flagged; the Worker\'s own errors are shown', async () => {
    provideAnswers([checklist()]);
    mockSign.mockResolvedValue({ status: 'invalid', fieldErrors: { a02: 'Choose your level of experience.' } });
    show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    // The paper's "CIRCLE" instruction is shown in its digital form; the form content keeps the printed wording.
    expect(CHECKLIST.instructions).toBe('Please CIRCLE your level of experience (0, 1, or 2)');
    expect(screen.queryByText(/CIRCLE/i)).toBeNull();
    expect(screen.getByText('Please select your level of experience for each skill.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'A. SYNTHETIC BASICS, 0 of 3 rated' })).toBeTruthy();
    expect(screen.getAllByRole('radio', { name: /, NEVER$/ }).every((r) => !r.props.accessibilityState?.selected)).toBe(true);
    fireEvent.press(screen.getAllByRole('radio', { name: '2, OFTEN' })[0]);
    expect(screen.getByRole('button', { name: 'A. SYNTHETIC BASICS, 1 of 3 rated' })).toBeTruthy();
    // The attestation is the source's own.
    expect(screen.getByText(CHECKLIST.attestation)).toBeTruthy();
    fireEvent.press(screen.getByRole('checkbox', { name: /The information I have given/ }));
    fireEvent.changeText(screen.getByPlaceholderText('Type your full legal name to sign'), 'Jane Doe');
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Sign Synthetic Checklist' })); });
    expect(mockSign).not.toHaveBeenCalled();
    expect(screen.getByText('Rate every skill to continue (5 left).')).toBeTruthy();
  });

  it('after submission a form is read-only — unless a correction reopened it, which says why', async () => {
    const signed = { typedSignature: 'Jane Doe', signedAt: 'x', signedDate: '2026-11-30', answers: { a01: '0', a02: '0', a03: '0', b01: '0', b02: '0', b03: '0' }, explanations: null };
    provideAnswers([checklist({ status: 'signed', signature: signed, editable: false })], session({ status: 'submitted' }));
    show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    expect(screen.getByText('Your application has been submitted; this form can no longer be changed.')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();

    provideAnswers([checklist({ status: 'signed', signature: signed, editable: true, correction: { note: 'Please re-check section B.' } })], session({ status: 'submitted' }));
    show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    expect(screen.getByTestId('pcs-form-correction')).toBeTruthy();
    expect(screen.getByText('Please re-check section B.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign Synthetic Checklist' })).toBeTruthy();
  });

  it('the Guidelines Review links to the handbook it acknowledges', async () => {
    provideAnswers([form({ id: 'jcaho_guidelines_review', title: 'JCAHO Guidelines Review', relatedForms: ['jcaho_orientation_handbook'] }), handbook()]);
    show(<PcsFormSignScreen formId="jcaho_guidelines_review" />);
    await flushTimers();
    fireEvent.press(screen.getByRole('button', { name: 'Open the JCAHO Orientation Handbook' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/onboarding/forms/[formId]', params: { formId: 'jcaho_orientation_handbook' } });
  });
});


describe('a correction on a PCS form', () => {
  it('is answered by re-signing the form, never by uploading', () => {
    expect(correctionFormId('form:skills_checklist_icu')).toBe('skills_checklist_icu');
    expect(correctionFormId('form:')).toBeNull();
    expect(correctionFormId('nursing_license')).toBeNull();
  });
});


describe('specialty checklists in the one generic engine', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const flushTimers = () => act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });
  const OR = formContent('skills_checklist_or', 1) as ChecklistContent;
  const RRT = formContent('skills_checklist_rrt', 1) as ChecklistContent;
  const MS = formContent('skills_checklist_med_surg', 1) as ChecklistContent;
  const as = (id: string, content: ChecklistContent, o: Partial<PcsFormSummary> = {}) => checklist({ id, title: id, content, ...o });
  beforeEach(() => { mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) }); });

  it('a multi-column checklist shows each column a row offers (OR: Scrub / Circulate), counted per rating', async () => {
    provideAnswers([as('skills_checklist_or', OR)]);
    show(<PcsFormSignScreen formId="skills_checklist_or" />);
    await flushTimers();
    expect(screen.getByRole('button', { name: 'A. EAR, NOSE & THROAT, 0 of 10 rated' })).toBeTruthy();
    // 5 skills x 2 columns open in section A, each with the source's four ratings.
    expect(screen.getAllByRole('radio', { name: '0, THEORY ONLY' })).toHaveLength(10);
    expect(screen.getAllByText('SCRUB')).toHaveLength(5);
    expect(screen.getAllByText('CIRCULATE')).toHaveLength(5);
    fireEvent.press(screen.getAllByRole('radio', { name: '3, VERY CONFIDENT' })[1]);
    expect(screen.getByRole('button', { name: 'A. EAR, NOSE & THROAT, 1 of 10 rated' })).toBeTruthy();
    expect(screen.getByText(/0 of 164 skills rated|1 of 164 skills rated/)).toBeTruthy();
  });

  it('text tables are optional, with the source\'s own headings (RRT)', async () => {
    provideAnswers([as('skills_checklist_rrt', RRT)]);
    show(<PcsFormSignScreen formId="skills_checklist_rrt" />);
    await flushTimers();
    expect(screen.getByTestId('text-table-ventilators')).toBeTruthy();
    expect(screen.getByText('Experience with the Following Ventilators')).toBeTruthy();
    expect(screen.getByText('Others: Please list')).toBeTruthy();
    expect(answersBlocker(RRT, { answers: Object.fromEntries(ratingSlots(RRT).map((r) => [r.key, '0'])) }, { acknowledged: true, typedSignature: 'J' })).toBeNull();
    // The rating scale is the source's ("3 = EXPERT"): in the legend and atop the open section.
    expect(within(screen.getByTestId('rating-legend')).getByText(/EXPERT/)).toBeTruthy();
    expect(screen.getByTestId('section-rating-legend').props.children).toMatch(/3 = EXPERT/);
  });

  it('an in-row choice (Med-Surg chemotherapy certification) is offered, optional, and saved with the answers', async () => {
    provideAnswers([as('skills_checklist_med_surg', MS)]);
    mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    show(<PcsFormSignScreen formId="skills_checklist_med_surg" />);
    await flushTimers();
    const onc = MS.sections.find((x) => x.title === 'J. ONCOLOGY');
    fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${onc?.title}, 0 of`) }));
    fireEvent.press(screen.getByRole('radio', { name: 'Yes' }));
    await flushTimers();
    const chemo = onc?.items.find((i) => i.choice);
    expect(mockDraft).toHaveBeenCalledWith('skills_checklist_med_surg', expect.objectContaining({ answers: { [`${chemo?.id}:choice`]: 'yes' } }));
  });

  it('an unchanged draft is never re-sent; backgrounding the app saves a pending change at once', async () => {
    const listeners: ((s: string) => void)[] = [];
    // React Native's jest preset already mocks addEventListener; swap it for this test and put the original back.
    const original = AppState.addEventListener;
    AppState.addEventListener = ((_e: string, fn: (s: string) => void) => { listeners.push(fn); return { remove: jest.fn() }; }) as unknown as typeof AppState.addEventListener;
    provideAnswers([checklist({ draft: { answers: { a01: '1' }, explanations: {}, savedAt: 'x' } })]);
    mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    // Re-choosing the saved rating changes nothing: no request.
    fireEvent.press(screen.getAllByRole('radio', { name: '1, SOMETIMES' })[0]);
    await flushTimers();
    expect(mockDraft).not.toHaveBeenCalled();
    // A real change, then the app goes to the background before the delay: saved immediately.
    fireEvent.press(screen.getAllByRole('radio', { name: '2, OFTEN' })[0]);
    await act(async () => { listeners.forEach((fn) => fn('background')); await Promise.resolve(); });
    expect(mockDraft).toHaveBeenCalledTimes(1);
    expect(mockDraft).toHaveBeenCalledWith('synthetic_skills_checklist', expect.objectContaining({ sourceVersion: 1, answers: { a01: '2' } }));
    AppState.addEventListener = original;
  });
});

describe('skills checklist rating controls (digital presentation only)', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const flushTimers = () => act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });
  const CNA = formContent('skills_checklist_cna', 1) as ChecklistContent;
  const OR = formContent('skills_checklist_or', 1) as ChecklistContent;
  const MS = formContent('skills_checklist_med_surg', 1) as ChecklistContent;
  const as = (id: string, content: ChecklistContent, o: Partial<PcsFormSummary> = {}) => checklist({ id, title: id, content, ...o });
  const chipText = (chip: ReturnType<typeof screen.getByRole>) => within(chip).getByText(/./).props.children;
  beforeEach(() => { mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) }); });

  it('every checklist with a paper "circle" instruction is shown the digital one; other wording is untouched', () => {
    const checklists = ONBOARDING_FORMS.flatMap((f) => (f.source ? [formContent(f.id, f.source.version)] : [])).filter((c): c is ChecklistContent => c?.kind === 'skills_checklist');
    expect(checklists.length).toBeGreaterThan(10);
    for (const c of checklists) {
      expect(c.instructions).toMatch(/CIRCLE/); // the form content keeps the printed wording
      expect(checklistInstructions(c.instructions)).toBe(DIGITAL_RATING_INSTRUCTION);
    }
    expect(checklistInstructions('Rate each skill below.')).toBe('Rate each skill below.');
    expect(ratingLegendLine(CNA.ratingScale)).toBe('0 = THEORY ONLY · 1 = LIMITED · 2 = CONFIDENT · 3 = VERY CONFIDENT');
  });

  it('rating chips show only the number, at equal width, with the full rating for screen readers; the legend spells out the scale', async () => {
    provideAnswers([as('skills_checklist_cna', CNA)]);
    show(<PcsFormSignScreen formId="skills_checklist_cna" />);
    await flushTimers();
    expect(screen.getByText(DIGITAL_RATING_INSTRUCTION)).toBeTruthy();
    const legend = screen.getByTestId('rating-legend');
    for (const o of CNA.ratingScale) expect(within(legend).getByText(`${o.value}  ${o.label}`)).toBeTruthy();
    expect(screen.getByTestId('section-rating-legend').props.children).toBe(ratingLegendLine(CNA.ratingScale));
    const chips = screen.getAllByTestId('rating-chip');
    expect(chips.length).toBeGreaterThan(0);
    for (const chip of chips) {
      expect(['0', '1', '2', '3']).toContain(chipText(chip));
      expect(within(chip).queryByText(/THEORY|LIMITED|CONFIDENT/)).toBeNull();
      const style = StyleSheet.flatten(chip.props.style);
      expect(style).toMatchObject({ flex: 1, flexBasis: 0, alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 44 });
    }
    expect(screen.getAllByRole('radio', { name: '2, CONFIDENT' }).length).toBe(chips.length / 4);
    expect(chips.every((c) => !c.props.accessibilityState?.selected)).toBe(true); // nothing preselected
  });

  it('selecting a rating saves its value and highlights it; a saved rating is restored highlighted', async () => {
    provideAnswers([as('skills_checklist_cna', CNA)]);
    show(<PcsFormSignScreen formId="skills_checklist_cna" />);
    await flushTimers();
    const first = CNA.sections[0].items[0].id;
    fireEvent.press(within(screen.getByTestId(`skill-${first}`)).getByRole('radio', { name: '2, CONFIDENT' }));
    await flushTimers();
    expect(mockDraft).toHaveBeenCalledWith('skills_checklist_cna', expect.objectContaining({ answers: { [first]: '2' } }));
    const picked = within(screen.getByTestId(`skill-${first}`)).getByRole('radio', { name: '2, CONFIDENT' });
    expect(picked.props.accessibilityState.selected).toBe(true);
    expect(StyleSheet.flatten(picked.props.style).backgroundColor).toBe('#0B5FFF');

    provideAnswers([as('skills_checklist_cna', CNA, { draft: { answers: { [first]: '3' }, explanations: {}, savedAt: 'x' } })]);
    show(<PcsFormSignScreen formId="skills_checklist_cna" />);
    await flushTimers();
    const radios = within(screen.getByTestId(`skill-${first}`)).getAllByRole('radio');
    expect(radios.map((r) => r.props.accessibilityState.selected)).toEqual([false, false, false, true]);
  });

  it('OR shows number-only chips per column (Scrub / Circulate), each column named for screen readers', async () => {
    provideAnswers([as('skills_checklist_or', OR)]);
    show(<PcsFormSignScreen formId="skills_checklist_or" />);
    await flushTimers();
    const item = OR.sections[0].items[0];
    const row = screen.getByTestId(`skill-${item.id}`);
    expect(within(row).getAllByTestId('rating-chip').map(chipText)).toEqual(['0', '1', '2', '3', '0', '1', '2', '3']);
    expect(within(row).getByLabelText(`${item.label}, SCRUB`)).toBeTruthy();
    expect(within(row).getByLabelText(`${item.label}, CIRCULATE`)).toBeTruthy();
  });

  it('Med-Surg\'s optional Yes/No keeps its words (only ratings become numbers)', async () => {
    provideAnswers([as('skills_checklist_med_surg', MS)]);
    show(<PcsFormSignScreen formId="skills_checklist_med_surg" />);
    await flushTimers();
    const onc = MS.sections.find((x) => x.title === 'J. ONCOLOGY');
    fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${onc?.title}, 0 of`) }));
    const yes = screen.getByRole('radio', { name: 'Yes' });
    expect(within(yes).getByText('Yes')).toBeTruthy();
    expect(yes.props.testID).toBeUndefined();
  });
});

describe('opening another checklist section scrolls to that section, never past it', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const flushTimers = () => act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });
  const CNA = formContent('skills_checklist_cna', 1) as ChecklistContent;
  // A simple layout model of the screen: content above the checklist, then each section's
  // header, plus its skills only while it is open. Sections differ in length.
  const TOP = 640, HEADER = 56, ROW = 96, GAP = 8;
  const layout = { open: 'a' as string | null };
  const sectionTop = (id: string) => {
    let y = TOP;
    for (const sec of CNA.sections) {
      if (sec.id === id) return y;
      y += HEADER + (layout.open === sec.id ? sec.items.length * ROW : 0);
    }
    throw new Error(`no section ${id}`);
  };
  const container = { measureLayout: jest.fn() };
  const measuredAgainst: unknown[] = [];
  // Jest's View is a mock class: its instances' measureLayout reports the model's position for a section card.
  const testIdOf = (instance: unknown): string => {
    const props: unknown = typeof instance === 'object' && instance !== null && 'props' in instance ? instance.props : null;
    return typeof props === 'object' && props !== null && 'testID' in props && typeof props.testID === 'string' ? props.testID : '';
  };
  beforeEach(() => {
    jest.spyOn(View.prototype, 'measureLayout').mockImplementation(function measureLayout(this: unknown, relative: unknown, ok: (x: number, y: number, w: number, h: number) => void) {
      measuredAgainst.push(relative);
      const testID = testIdOf(this);
      if (testID.startsWith('section-')) ok(0, sectionTop(testID.slice('section-'.length)), 360, HEADER);
    });
  });
  afterEach(() => { jest.restoreAllMocks(); });
  const header = (id: string) => {
    const title = CNA.sections.find((x) => x.id === id)?.title ?? id;
    return screen.getByRole('button', { name: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, `) });
  };
  const open = async (id: string, spy: jest.SpyInstance) => {
    layout.open = id; // the layout once this press has re-rendered
    spy.mockClear();
    fireEvent.press(header(id));
    await flushTimers();
  };

  async function setup(draft?: Record<string, string>) {
    layout.open = 'a';
    measuredAgainst.length = 0;
    provideAnswers([checklist({ id: 'skills_checklist_cna', title: 'CNA', content: CNA, draft: draft ? { answers: draft, explanations: {}, savedAt: 'x' } : null })]);
    mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    show(<PcsFormSignScreen formId="skills_checklist_cna" />);
    await flushTimers(); // loaded: the form's own Screen (the loading one is gone)
    const scroll = screen.UNSAFE_getByType(ScrollView).instance as ScrollView;
    Object.defineProperty(scroll, 'getInnerViewRef', { configurable: true, value: () => container });
    return jest.spyOn(scroll, 'scrollTo').mockImplementation(() => {});
  }

  it('sections of different lengths: forward and backward, each lands on the section heading', async () => {
    expect(new Set(CNA.sections.slice(0, 4).map((x) => x.items.length)).size).toBeGreaterThan(1);
    const spy = await setup();
    // The section open on arrival is not scrolled to (nothing was waiting to be revealed).
    expect(measuredAgainst).toEqual([]);

    // Forward, A (open, above) → B: A's skills no longer push B down.
    await open('b', spy);
    expect(spy.mock.calls).toEqual([[{ y: TOP + HEADER - GAP, animated: true }]]);
    expect(header('b').props.accessibilityState.expanded).toBe(true);
    expect(header('a').props.accessibilityState.expanded).toBe(false);
    // Forward again, B → D (skipping C).
    await open('d', spy);
    expect(spy.mock.calls).toEqual([[{ y: TOP + 3 * HEADER - GAP, animated: true }]]);
    // Backward, D → A (the open section is below; A is the first).
    await open('a', spy);
    expect(spy.mock.calls).toEqual([[{ y: Math.max(0, TOP - GAP), animated: true }]]);
    // Backward to a middle section, from a long one above it... A → C, then back to B.
    await open('c', spy);
    expect(spy.mock.calls).toEqual([[{ y: TOP + 2 * HEADER - GAP, animated: true }]]);
    await open('b', spy);
    expect(spy.mock.calls).toEqual([[{ y: TOP + HEADER - GAP, animated: true }]]);
    // Positions are measured within the scroll content (independent of the current offset).
    expect(measuredAgainst.every((r) => r === container)).toBe(true);
  });

  it('closing a section, rating a skill and saving the draft never scroll', async () => {
    const spy = await setup();
    await open('b', spy);
    spy.mockClear();
    fireEvent.press(within(screen.getByTestId(`skill-${CNA.sections[1].items[0].id}`)).getByRole('radio', { name: '1, LIMITED' }));
    await flushTimers(); // the draft save
    expect(mockDraft).toHaveBeenCalled();
    layout.open = null;
    fireEvent.press(header('b'));
    await flushTimers();
    expect(spy).not.toHaveBeenCalled();
  });

  it('ratings and section progress survive moving between sections', async () => {
    const a0 = CNA.sections[0].items[0].id;
    const spy = await setup({ [a0]: '3' });
    const total = (id: string) => CNA.sections.find((x) => x.id === id)?.items.length;
    await open('b', spy);
    const b0 = CNA.sections[1].items[0].id;
    fireEvent.press(within(screen.getByTestId(`skill-${b0}`)).getByRole('radio', { name: '2, CONFIDENT' }));
    await open('a', spy);
    expect(within(screen.getByTestId(`skill-${a0}`)).getByRole('radio', { name: '3, VERY CONFIDENT' }).props.accessibilityState.selected).toBe(true);
    expect(header('a').props.accessibilityLabel).toMatch(new RegExp(`1 of ${total('a')} rated$`));
    expect(header('b').props.accessibilityLabel).toMatch(new RegExp(`1 of ${total('b')} rated$`));
    await open('b', spy);
    expect(within(screen.getByTestId(`skill-${b0}`)).getByRole('radio', { name: '2, CONFIDENT' }).props.accessibilityState.selected).toBe(true);
    // The number-only chips, legend and digital instruction are unchanged.
    expect(screen.getByText(DIGITAL_RATING_INSTRUCTION)).toBeTruthy();
    expect(screen.getByTestId('rating-legend')).toBeTruthy();
  });
});

describe('draft saving: the latest answers are never silently lost', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const flushTimers = () => act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); await Promise.resolve(); });
  const rate = (label: string, index = 0) => fireEvent.press(screen.getAllByRole('radio', { name: label })[index]);
  const signChecklist = async () => {
    fireEvent.press(screen.getByRole('checkbox', { name: /The information I have given/ }));
    fireEvent.changeText(screen.getByPlaceholderText('Type your full legal name to sign'), 'Jane Doe');
  };
  const ALL = { a01: '0', a02: '1', a03: '2', b01: '2', b02: '1', b03: '0' };

  it('rapid selections are saved once, with the final answers', async () => {
    provideAnswers([checklist()]);
    mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    rate('0, NEVER'); rate('1, SOMETIMES'); rate('2, OFTEN'); rate('1, SOMETIMES', 1);
    await flushTimers();
    expect(mockDraft).toHaveBeenCalledTimes(1);
    expect(mockDraft).toHaveBeenCalledWith('synthetic_skills_checklist', expect.objectContaining({ answers: { a01: '2', a02: '1' } }));
  });

  it('moving between sections keeps every answer; leaving the screen saves what is pending at once', async () => {
    provideAnswers([checklist()]);
    mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    const view = show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    rate('2, OFTEN');
    fireEvent.press(screen.getByRole('button', { name: /^B\. SYNTHETIC ADVANCED/ }));
    rate('0, NEVER');
    fireEvent.press(screen.getByRole('button', { name: /^A\. SYNTHETIC BASICS, 1 of 3/ }));
    expect(screen.getAllByRole('radio', { name: '2, OFTEN' })[0].props.accessibilityState.selected).toBe(true);
    expect(mockDraft).not.toHaveBeenCalled();
    await act(async () => { view.unmount(); await Promise.resolve(); });
    expect(mockDraft).toHaveBeenCalledWith('synthetic_skills_checklist', expect.objectContaining({ answers: { a01: '2', b01: '0' } }));
  });

  it('a temporary network failure keeps the answers pending and retries by itself', async () => {
    provideAnswers([checklist()]);
    mockDraft.mockResolvedValueOnce({ status: 'error', error: { kind: 'network', message: 'Offline' } }).mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    rate('1, SOMETIMES');
    await flushTimers();
    expect(screen.getByTestId('pcs-draft-state').props.children).toMatch(/couldn't be saved/);
    await flushTimers(); // the automatic retry
    await flushTimers();
    expect(mockDraft).toHaveBeenCalledTimes(2);
    expect(mockDraft).toHaveBeenLastCalledWith('synthetic_skills_checklist', expect.objectContaining({ answers: { a01: '1' } }));
    expect(screen.getByTestId('pcs-draft-state').props.children).toBe('Your answers are saved.');
  });

  it('signing while a save is pending: the signature carries the answers, and no draft is written after it', async () => {
    provideAnswers([checklist({ draft: { answers: ALL, explanations: {}, savedAt: '2026-11-30T20:00:00.000Z' } })]);
    mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    mockSign.mockResolvedValue({ status: 'signed', session: session({ revision: 5 }) });
    const view = show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    rate('1, SOMETIMES', 0); // a change, not yet saved
    await signChecklist();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Sign Synthetic Checklist' })); });
    expect(mockSign).toHaveBeenCalledWith('synthetic_skills_checklist', expect.objectContaining({ answers: { ...ALL, a01: '1' } }));
    await act(async () => { view.unmount(); await Promise.resolve(); });
    await flushTimers();
    expect(mockDraft).not.toHaveBeenCalled();
  });

  it('a draft that meets a newer session is not re-sent blindly; the latest answers are retried', async () => {
    provideAnswers([checklist()]);
    mockDraft.mockResolvedValueOnce({ status: 'conflict' }).mockResolvedValue({ status: 'signed', session: session({ revision: 6 }) });
    show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    rate('0, NEVER');
    await flushTimers(); // conflict
    rate('2, OFTEN', 1); // a newer change before the retry
    await flushTimers();
    await flushTimers();
    expect(mockDraft).toHaveBeenLastCalledWith('synthetic_skills_checklist', expect.objectContaining({ answers: { a01: '0', a02: '2' } }));
  });

  it('a failed signature keeps the answers: they are saved as a draft', async () => {
    provideAnswers([checklist({ draft: { answers: ALL, explanations: {}, savedAt: '2026-11-30T20:00:00.000Z' } })]);
    mockDraft.mockResolvedValue({ status: 'signed', session: session({ revision: 4 }) });
    mockSign.mockResolvedValue({ status: 'error', error: { kind: 'network', message: 'Offline' } });
    show(<PcsFormSignScreen formId="synthetic_skills_checklist" />);
    await flushTimers();
    rate('2, OFTEN', 0);
    await signChecklist();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Sign Synthetic Checklist' })); });
    await flushTimers();
    expect(screen.getByText('Offline')).toBeTruthy();
    expect(mockDraft).toHaveBeenCalledWith('synthetic_skills_checklist', expect.objectContaining({ answers: { ...ALL, a01: '2' } }));
  });

  it('reopening after a signature resumes from what was signed, not an older draft', () => {
    const signed = { typedSignature: 'J', signedAt: '2026-12-01T10:00:00.000Z', signedDate: '2026-12-01', answers: { a01: '2' }, explanations: null };
    expect(initialAnswers(checklist({ signature: signed, draft: { answers: { a01: '0' }, explanations: {}, savedAt: '2026-12-01T09:59:59.000Z' } })).answers).toEqual({ a01: '2' });
    expect(initialAnswers(checklist({ signature: signed, draft: { answers: { a01: '1' }, explanations: {}, savedAt: '2026-12-01T10:05:00.000Z' } })).answers).toEqual({ a01: '1' });
  });
});
