import { renderHook, waitFor, act } from '@testing-library/react-native';
import { SessionProvider, useSession } from '../SessionContext';
import * as SessionContextModule from '../SessionContext';
import { useReviewSubmission } from '../useReviewSubmission';
import { defaultEmploymentReference, defaultFormData } from '@pcs/shared';
import { createSessionEnsurer } from '../ensureSession';
import * as sessionApi from '../sessionApi';
import { appError } from '../../../utils/errors';
import type { SessionResponse } from '../sessionApi';
import * as pcsFormsApi from '../../pcsForms/pcsFormsApi';

// SessionContext creates its own ensurer per Provider instance (see
// ensureSession.ts and SessionContext.tsx for why — no module-level
// singleton) via createSessionEnsurer(), so that's what's mocked here.
jest.mock('../ensureSession', () => ({
  createSessionEnsurer: jest.fn(() => ({ ensure: mockEnsure })),
}));
jest.mock('../sessionApi', () => ({
  ...jest.requireActual('../sessionApi'),
  updateSession: jest.fn(),
  associateDocument: jest.fn(),
  removeDocument: jest.fn(),
  submitApplication: jest.fn(),
  getSession: jest.fn(),
  getCorrections: jest.fn(),
}));
jest.mock('../../pcsForms/pcsFormsApi', () => ({ ...jest.requireActual('../../pcsForms/pcsFormsApi'), signPcsForm: jest.fn(), savePcsFormDraft: jest.fn() }));

const mockEnsure = jest.fn();
const mockedUpdateSession = sessionApi.updateSession as jest.Mock;
const mockedAssociateDocument = sessionApi.associateDocument as jest.Mock;
const mockedRemoveDocument = sessionApi.removeDocument as jest.Mock;
const mockedSubmitApplication = sessionApi.submitApplication as jest.Mock;
const mockedGetSession = sessionApi.getSession as jest.Mock;
const mockedGetCorrections = sessionApi.getCorrections as jest.Mock;

function fakeSession(overrides: Partial<SessionResponse> = {}): SessionResponse {
  return {
    sessionId: 'sess-1',
    packetId: 'general_rn',
    packetVersion: 5,
    firstName: null,
    lastName: null,
    email: null,
    phone: null,
    stepStates: { personal_info: 'completed' },
    formData: {},
    status: 'active',
    applicationId: null,
    revision: 3,
    completionPercent: 12,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const VALID_PERSONAL_INFO = {
  firstName: 'Jane', lastName: 'Doe', middleInitial: '', otherLastNames: '',
  email: 'jane@example.com', phone: '555-123-4567',
  address: '123 Main St', aptNumber: '', city: 'Los Angeles', state: 'CA', zip: '90001', dateOfBirth: '1990-01-01',
};

function wrapper({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedGetCorrections.mockResolvedValue({ ok: true, data: [] });
});

describe('SessionContext', () => {
  it('starts loading, then becomes ready with the session and derived progress', async () => {
    // A 'completed' step must carry data that passes the current rules to
    // be shown as completed (steps.ts effectiveStepStates).
    const session = fakeSession({ formData: { personalInfo: VALID_PERSONAL_INFO } });
    mockEnsure.mockResolvedValue({ ok: true, session });

    const { result } = renderHook(() => useSession(), { wrapper });
    expect(result.current.status).toBe('loading');

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.session).toEqual(session);
    expect(result.current.progress?.completedSteps.map((s) => s.id)).toEqual(['personal_info']);
  });

  it('preserves the exact revision the server returned, without modification', async () => {
    const session = fakeSession({ revision: 7 });
    mockEnsure.mockResolvedValue({ ok: true, session });

    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    expect(result.current.session?.revision).toBe(7);
  });

  it('moves to an error state on failure, without a session', async () => {
    mockEnsure.mockResolvedValue({ ok: false, error: appError('network') });

    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));

    expect(result.current.session).toBeNull();
    expect(result.current.error?.code).toBe('network');
  });

  it('refresh() re-runs the ensure flow and can recover from a prior error', async () => {
    mockEnsure.mockResolvedValueOnce({ ok: false, error: appError('network') });
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));

    const session = fakeSession();
    mockEnsure.mockResolvedValueOnce({ ok: true, session });
    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.status).toBe('ready');
    expect(result.current.session).toEqual(session);
    expect(mockEnsure).toHaveBeenCalledTimes(2);
  });

  it('creates a fresh ensurer on every mount, so a new sign-in never inherits a previous identity\'s in-flight state', async () => {
    mockEnsure.mockResolvedValue({ ok: true, session: fakeSession() });

    const first = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('ready'));
    first.unmount(); // e.g. sign-out — the (app) group, and this Provider, unmounts

    const second = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(second.result.current.status).toBe('ready'));

    // One call per mount — proves SessionContext doesn't reuse a single
    // module-level ensurer across a sign-out/sign-back-in cycle.
    expect(createSessionEnsurer).toHaveBeenCalledTimes(2);
  });

  describe('saveStep', () => {
    it('sends the merge-safe patch and replaces the context session with the server response on success', async () => {
      const initial = fakeSession({ revision: 3, formData: { employmentApplication: { positionApplied: 'RN' } }, stepStates: { employment_application: 'in_progress' } });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      const updated = fakeSession({ revision: 4, formData: { employmentApplication: { positionApplied: 'RN' }, personalInfo: { firstName: 'Jane' } }, stepStates: { employment_application: 'in_progress', personal_info: 'completed' } });
      mockedUpdateSession.mockResolvedValue({ ok: true, data: updated });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.saveStep>> | undefined;
      await act(async () => {
        outcome = await result.current.saveStep({ formDataKey: 'personalInfo', stepData: { firstName: 'Jane' }, stepId: 'personal_info', status: 'completed' });
      });

      expect(outcome).toEqual({ status: 'saved', session: updated });
      expect(result.current.session).toEqual(updated); // context now reflects the new revision/data

      const [, payload] = mockedUpdateSession.mock.calls[0];
      expect(payload).toEqual({
        revision: 3, // the revision that was current BEFORE this save
        formData: { employmentApplication: { positionApplied: 'RN' }, personalInfo: { firstName: 'Jane' } }, // full merge, other step preserved
        stepStates: { employment_application: 'in_progress', personal_info: 'completed' }, // full merge, other step preserved
      });
    });

    it('on a 409 conflict, updates the context session to the fresh server state and reports the conflict distinctly', async () => {
      const initial = fakeSession({ revision: 3 });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      const fresh = fakeSession({ revision: 9, formData: { personalInfo: { firstName: 'SomeoneElseEdited' } } });
      mockedUpdateSession.mockResolvedValue({ ok: false, conflict: true, current: fresh });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.saveStep>> | undefined;
      await act(async () => {
        outcome = await result.current.saveStep({ formDataKey: 'personalInfo', stepData: { firstName: 'Mine' }, stepId: 'personal_info' });
      });

      expect(outcome).toEqual({ status: 'conflict', latestSession: fresh });
      // The context reflects the fresh session so a subsequent retry uses
      // the correct revision automatically — but this happens WITHOUT the
      // caller's own local (unsaved) form values being touched by
      // SessionContext itself; only the caller decides what to do with those.
      expect(result.current.session).toEqual(fresh);
    });

    it('on a generic error, leaves the context session untouched', async () => {
      const initial = fakeSession({ revision: 3 });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      mockedUpdateSession.mockResolvedValue({ ok: false, conflict: false, error: appError('server_error') });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.saveStep>> | undefined;
      await act(async () => {
        outcome = await result.current.saveStep({ formDataKey: 'personalInfo', stepData: {}, stepId: 'personal_info' });
      });

      expect(outcome).toEqual({ status: 'error', error: appError('server_error') });
      expect(result.current.session).toEqual(initial); // unchanged
    });
  });

  describe('attachment groups', () => {
    it('saves several files back to back, each with the revision the previous save returned', async () => {
      mockEnsure.mockResolvedValue({ ok: true, session: fakeSession({ revision: 3 }) });
      mockedAssociateDocument
        .mockResolvedValueOnce({ ok: true, data: fakeSession({ revision: 4 }) })
        .mockResolvedValueOnce({ ok: true, data: fakeSession({ revision: 5 }) });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      await act(async () => {
        await result.current.associateDocument('nursing_license', 'uploads/1/a.jpg', { mode: 'add' });
        await result.current.associateDocument('nursing_license', 'uploads/1/b.jpg', { mode: 'add' });
      });

      expect(mockedAssociateDocument.mock.calls).toEqual([
        ['sess-1', 'nursing_license', { objectKey: 'uploads/1/a.jpg', revision: 3, mode: 'add' }],
        ['sess-1', 'nursing_license', { objectKey: 'uploads/1/b.jpg', revision: 4, mode: 'add' }],
      ]);
    });

    it('passes the attachment to replace, and the one attachment to remove', async () => {
      mockEnsure.mockResolvedValue({ ok: true, session: fakeSession({ revision: 3 }) });
      mockedAssociateDocument.mockResolvedValue({ ok: true, data: fakeSession({ revision: 4 }) });
      mockedRemoveDocument.mockResolvedValue({ ok: true, data: fakeSession({ revision: 5 }) });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      await act(async () => {
        await result.current.associateDocument('cpr_cert', 'uploads/1/new.jpg', { replaceObjectKey: 'uploads/1/old.jpg' });
        await result.current.removeDocument('cpr_cert', 'uploads/1/other.jpg');
      });

      expect(mockedAssociateDocument).toHaveBeenCalledWith('sess-1', 'cpr_cert', { objectKey: 'uploads/1/new.jpg', revision: 3, replaceObjectKey: 'uploads/1/old.jpg' });
      expect(mockedRemoveDocument).toHaveBeenCalledWith('sess-1', 'cpr_cert', { revision: 4, objectKey: 'uploads/1/other.jpg' });
    });
  });

  describe('associateDocument (M13 hardening)', () => {
    it('sends the current revision to the ownership-verified document endpoint and updates context on success', async () => {
      const initial = fakeSession({ revision: 3, formData: {} });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      const updated = fakeSession({ revision: 4, formData: { directDepositProofDocument: { name: 'check.jpg', size: 100, type: 'image/jpeg', objectKey: 'uploads/1/x.jpg', uploadedAt: '2026-01-01T00:00:00.000Z' } } });
      mockedAssociateDocument.mockResolvedValue({ ok: true, data: updated });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.associateDocument>> | undefined;
      await act(async () => {
        outcome = await result.current.associateDocument('direct_deposit_voided_check', 'uploads/1/x.jpg');
      });

      expect(outcome).toEqual({ status: 'saved', session: updated });
      expect(result.current.session).toEqual(updated);
      expect(mockedAssociateDocument).toHaveBeenCalledWith('sess-1', 'direct_deposit_voided_check', { objectKey: 'uploads/1/x.jpg', revision: 3 });
    });

    it('on a 409 conflict, updates the context session and reports the conflict distinctly', async () => {
      const initial = fakeSession({ revision: 3 });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      const fresh = fakeSession({ revision: 9 });
      mockedAssociateDocument.mockResolvedValue({ ok: false, conflict: true, current: fresh });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.associateDocument>> | undefined;
      await act(async () => {
        outcome = await result.current.associateDocument('direct_deposit_voided_check', 'uploads/1/x.jpg');
      });

      expect(outcome).toEqual({ status: 'conflict', latestSession: fresh });
      expect(result.current.session).toEqual(fresh);
    });

    it('on a generic error, leaves the context session untouched', async () => {
      const initial = fakeSession({ revision: 3 });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      mockedAssociateDocument.mockResolvedValue({ ok: false, conflict: false, error: appError('server_error') });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.associateDocument>> | undefined;
      await act(async () => {
        outcome = await result.current.associateDocument('direct_deposit_voided_check', 'uploads/1/x.jpg');
      });

      expect(outcome).toEqual({ status: 'error', error: appError('server_error') });
      expect(result.current.session).toEqual(initial);
    });
  });

  describe('removeDocument (M13 hardening)', () => {
    it('sends the current revision and updates context on success', async () => {
      const initial = fakeSession({ revision: 5, formData: { directDepositProofDocument: { name: 'check.jpg', size: 1, type: 'image/jpeg' } } });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      const updated = fakeSession({ revision: 6, formData: { directDepositProofDocument: null } });
      mockedRemoveDocument.mockResolvedValue({ ok: true, data: updated });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.removeDocument>> | undefined;
      await act(async () => {
        outcome = await result.current.removeDocument('direct_deposit_voided_check');
      });

      expect(outcome).toEqual({ status: 'saved', session: updated });
      expect(result.current.session).toEqual(updated);
      expect(mockedRemoveDocument).toHaveBeenCalledWith('sess-1', 'direct_deposit_voided_check', { revision: 5 });
    });

    it('on a 409 conflict, updates the context session and reports the conflict distinctly', async () => {
      const initial = fakeSession({ revision: 5 });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      const fresh = fakeSession({ revision: 11 });
      mockedRemoveDocument.mockResolvedValue({ ok: false, conflict: true, current: fresh });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.removeDocument>> | undefined;
      await act(async () => {
        outcome = await result.current.removeDocument('direct_deposit_voided_check');
      });

      expect(outcome).toEqual({ status: 'conflict', latestSession: fresh });
      expect(result.current.session).toEqual(fresh);
    });
  });

  describe('submitApplication (M16, ADR-029)', () => {
    it('on success, re-fetches the session BY ID (not refresh()/ensureSession) so context reflects the real post-submission state', async () => {
      const initial = fakeSession({ revision: 5, status: 'active', applicationId: null });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      mockedSubmitApplication.mockResolvedValue({ ok: true, data: { applicationId: 'PCS-2026-ABCD', submittedAt: '2026-01-01T00:00:00.000Z', alreadySubmitted: false } });
      const submitted = fakeSession({ revision: 6, status: 'submitted', applicationId: 'PCS-2026-ABCD', stepStates: { personal_info: 'completed', review: 'completed' } });
      mockedGetSession.mockResolvedValue({ ok: true, data: submitted });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.submitApplication>> | undefined;
      await act(async () => {
        outcome = await result.current.submitApplication();
      });

      expect(mockedSubmitApplication).toHaveBeenCalledWith('sess-1', { revision: 5 });
      expect(outcome).toEqual({ status: 'submitted', data: { applicationId: 'PCS-2026-ABCD', submittedAt: '2026-01-01T00:00:00.000Z', alreadySubmitted: false } });
      expect(mockedGetSession).toHaveBeenCalledWith('sess-1');
      expect(result.current.session).toEqual(submitted);
      // ensureSession's get-or-create flow (mockEnsure) is never invoked
      // again just to observe a successful submission.
      expect(mockEnsure).toHaveBeenCalledTimes(1);
    });

    it('treats an idempotent "already submitted" response the same way — still re-fetches and updates context', async () => {
      const initial = fakeSession({ revision: 5, status: 'active' });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      mockedSubmitApplication.mockResolvedValue({ ok: true, data: { applicationId: 'PCS-2026-ABCD', submittedAt: null, alreadySubmitted: true } });
      const submitted = fakeSession({ revision: 6, status: 'submitted', applicationId: 'PCS-2026-ABCD' });
      mockedGetSession.mockResolvedValue({ ok: true, data: submitted });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.submitApplication>> | undefined;
      await act(async () => {
        outcome = await result.current.submitApplication();
      });

      expect(outcome).toEqual({ status: 'submitted', data: { applicationId: 'PCS-2026-ABCD', submittedAt: null, alreadySubmitted: true } });
      expect(result.current.session).toEqual(submitted);
    });

    it('on a 409 conflict, updates the context session and reports the conflict distinctly — never re-fetches by id', async () => {
      const initial = fakeSession({ revision: 5 });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      const fresh = fakeSession({ revision: 9 });
      mockedSubmitApplication.mockResolvedValue({ ok: false, conflict: true, incomplete: false, current: fresh });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.submitApplication>> | undefined;
      await act(async () => {
        outcome = await result.current.submitApplication();
      });

      expect(outcome).toEqual({ status: 'conflict', latestSession: fresh });
      expect(result.current.session).toEqual(fresh);
      expect(mockedGetSession).not.toHaveBeenCalled();
    });

    it('on a server-side incomplete rejection, leaves the context session untouched and reports the server\'s incompleteSteps', async () => {
      const initial = fakeSession({ revision: 5 });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      mockedSubmitApplication.mockResolvedValue({ ok: false, conflict: false, incomplete: true, incompleteSteps: [{ id: 'w4', label: 'Tax Forms / W-4' }] });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.submitApplication>> | undefined;
      await act(async () => {
        outcome = await result.current.submitApplication();
      });

      expect(outcome).toEqual({ status: 'incomplete', incompleteSteps: [{ id: 'w4', label: 'Tax Forms / W-4' }] });
      expect(result.current.session).toEqual(initial);
    });

    it('on a generic error, leaves the context session untouched', async () => {
      const initial = fakeSession({ revision: 5 });
      mockEnsure.mockResolvedValue({ ok: true, session: initial });
      mockedSubmitApplication.mockResolvedValue({ ok: false, conflict: false, incomplete: false, error: appError('server_error') });

      const { result } = renderHook(() => useSession(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('ready'));

      let outcome: Awaited<ReturnType<typeof result.current.submitApplication>> | undefined;
      await act(async () => {
        outcome = await result.current.submitApplication();
      });

      expect(outcome).toEqual({ status: 'error', error: appError('server_error') });
      expect(result.current.session).toEqual(initial);
    });
  });
});

// UAT follow-up: Home's progress (this context's `progress`) must agree with
// Review and with final submission for steps completed under older rules.
describe('SessionContext — progress uses the current rules (Home)', () => {
  const VALID_APPLICATION = {
    ...defaultFormData.employmentApplication,
    positionApplied: 'RN', specialtyPreference: ['icu'], shiftPreference: ['am'], employmentType: ['per_diem_assignment'],
    totalYearsExperience: '3', primaryClinicalSpecialty: ['med_surg'],
    licenseType: 'RN', licenseNumber: 'RN1', licenseState: 'CA', licenseExpiration: '2028-03-15',
    authorizedToWork: true, hasConviction: false, hasLicenseDiscipline: false, hasLicenseRevocation: false, underInvestigation: false,
    emergencyContactName: 'Jane', emergencyContactRelationship: 'Spouse', emergencyContactPhone: '555-000-1111',
  };
  const LEGACY_APPLICATION = {
    ...VALID_APPLICATION,
    positionApplied: 'RN — Med/Surg', specialtyPreference: 'Med-Surg', shiftPreference: 'day', employmentType: 'full_time',
  };
  const VALID_REFERENCE = {
    ...defaultEmploymentReference,
    employerName: 'Hospital',
    supervisorName: 'Pat', supervisorPhone: '555-000-1111', supervisorTitle: 'Nurse Manager',
    permissionGranted: true,
  };
  const { supervisorTitle: _omit, ...referenceWithoutTitle } = VALID_REFERENCE;
  const LEGACY_REFERENCE = { ...referenceWithoutTitle, reasonForLeaving: 'Relocation' };
  const STEP_STATES = { resume: 'completed', personal_info: 'completed', employment_application: 'completed', employment_ref_1: 'completed' };
  const RESUME = { name: 'resume.pdf', size: 100, type: 'application/pdf', objectKey: 'uploads/1/x-resume.pdf', uploadedAt: '2026-01-01T00:00:00.000Z' };

  async function loadProgress(formData: Record<string, unknown>, stepStates: Record<string, string> = STEP_STATES) {
    const session = fakeSession({ stepStates, formData: { personalInfo: VALID_PERSONAL_INFO, resumeDocument: RESUME, ...formData } });
    const before = JSON.stringify(session);
    mockEnsure.mockResolvedValue({ ok: true, session });
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const completed = (id: string) => result.current.progress!.steps.find((s) => s.id === id)!.completed;
    return { result, session, before, completed };
  }

  it('a legacy Employment Application stored as completed is NOT complete on Home, and becomes the next step', async () => {
    const { result, completed } = await loadProgress({ employmentApplication: LEGACY_APPLICATION, employmentReferences: { employment_ref_1: VALID_REFERENCE } });
    expect(completed('employment_application')).toBe(false);
    expect(completed('employment_ref_1')).toBe(true);
    expect(result.current.progress!.nextStep?.id).toBe('employment_application');
    expect(result.current.progress!.isComplete).toBe(false);
  });

  it('a session from the manual (v5) flow keeps its completed About You steps; the resume is next', async () => {
    const { supervisorTitle: _t, ...rest } = VALID_REFERENCE;
    const { result, completed } = await loadProgress(
      { resumeDocument: null, employmentApplication: { ...VALID_APPLICATION, yearsExperience: '3-5', primarySpecialty: 'icu' }, employmentReferences: { employment_ref_1: { ...rest, supervisorTitle: 'Charge RN', positionHeld: 'RN', employmentDateFrom: '01/2020' } } },
      { personal_info: 'completed', employment_application: 'completed', employment_ref_1: 'completed' },
    );
    expect(completed('employment_application')).toBe(true);
    expect(completed('employment_ref_1')).toBe(true);
    expect(completed('resume')).toBe(false);
    expect(result.current.progress!.nextStep?.id).toBe('resume');
  });

  it('a resume step stored as completed with no resume on file is NOT complete on Home', async () => {
    const { completed } = await loadProgress({ resumeDocument: null, employmentApplication: VALID_APPLICATION, employmentReferences: { employment_ref_1: VALID_REFERENCE } });
    expect(completed('resume')).toBe(false);
  });

  it('a legacy Employment Reference without supervisorTitle stored as completed is NOT complete on Home', async () => {
    const { completed } = await loadProgress({ employmentApplication: VALID_APPLICATION, employmentReferences: { employment_ref_1: LEGACY_REFERENCE } });
    expect(completed('employment_ref_1')).toBe(false);
    expect(completed('employment_application')).toBe(true);
  });

  it('once fixed and saved, the steps show complete again', async () => {
    const { completed } = await loadProgress({ employmentApplication: VALID_APPLICATION, employmentReferences: { employment_ref_1: VALID_REFERENCE } });
    expect(completed('personal_info')).toBe(true);
    expect(completed('employment_application')).toBe(true);
    expect(completed('employment_ref_1')).toBe(true);
  });

  it('never alters the stored session data or step statuses', async () => {
    const { result, session, before } = await loadProgress({ employmentApplication: LEGACY_APPLICATION, employmentReferences: { employment_ref_1: LEGACY_REFERENCE } });
    expect(JSON.stringify(session)).toBe(before);
    expect(result.current.session?.stepStates).toEqual(STEP_STATES);
    expect(mockedUpdateSession).not.toHaveBeenCalled();
  });

  it('Home (progress) and Review (useReviewSubmission) derive the same completion state for the same session', async () => {
    const { result } = await loadProgress({ employmentApplication: LEGACY_APPLICATION, employmentReferences: { employment_ref_1: LEGACY_REFERENCE } });
    const progress = result.current.progress!;
    const homeState = Object.fromEntries(progress.steps.map((s) => [s.id, s.completed]));

    const spy = jest.spyOn(SessionContextModule, 'useSession').mockReturnValue(result.current);
    const { result: review } = renderHook(() => useReviewSubmission());
    const reviewState = Object.fromEntries(review.current.steps.map((s) => [s.id, s.completed]));
    spy.mockRestore();

    expect(reviewState).toEqual(homeState);
    expect(review.current.incompleteRequiredSteps.map((s) => s.id)).toEqual(
      progress.steps.filter((s) => s.required && s.id !== 'review' && !s.completed).map((s) => s.id),
    );
    expect(homeState.employment_application).toBe(false);
    expect(homeState.employment_ref_1).toBe(false);
  });
});

describe('SessionContext corrections', () => {
  const CORRECTION = { requirement: 'cpr_cert', label: 'CPR / BLS certification', docTypes: ['cpr_cert'], status: 'needs_correction', note: 'Card is expired', requestedAt: '2026-11-01T00:00:00.000Z' };

  it('loads the documents a recruiter sent back with the session', async () => {
    mockEnsure.mockResolvedValue({ ok: true, session: fakeSession() });
    mockedGetCorrections.mockResolvedValue({ ok: true, data: [CORRECTION] });
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.corrections).toEqual([CORRECTION]));
    expect(mockedGetCorrections).toHaveBeenCalledWith('sess-1');
  });

  it('re-reads them after a document is saved, and keeps the last known list if a read fails', async () => {
    mockEnsure.mockResolvedValue({ ok: true, session: fakeSession() });
    mockedGetCorrections.mockResolvedValueOnce({ ok: true, data: [CORRECTION] });
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.corrections).toHaveLength(1));

    mockedAssociateDocument.mockResolvedValue({ ok: true, data: fakeSession({ revision: 4 }) });
    mockedGetCorrections.mockResolvedValueOnce({ ok: true, data: [{ ...CORRECTION, status: 'pending' }] });
    await act(async () => {
      await result.current.associateDocument('cpr_cert', 'uploads/1/new.jpg');
    });
    await waitFor(() => expect(result.current.corrections[0].status).toBe('pending'));

    mockedRemoveDocument.mockResolvedValue({ ok: true, data: fakeSession({ revision: 5 }) });
    mockedGetCorrections.mockResolvedValueOnce({ ok: false, error: appError('network') });
    await act(async () => {
      await result.current.removeDocument('cpr_cert');
    });
    expect(result.current.corrections[0].status).toBe('pending');
  });
});

describe('signing a PCS form', () => {
  const mockedSign = pcsFormsApi.signPcsForm as jest.Mock;

  it('signs at the current revision and adopts the returned session', async () => {
    mockEnsure.mockResolvedValue({ ok: true, session: fakeSession({ revision: 3 }) });
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    mockedSign.mockResolvedValue({ ok: true, data: fakeSession({ revision: 4, stepStates: { pcs_forms: 'completed' } }) });
    let outcome: unknown;
    await act(async () => { outcome = await result.current.signPcsForm?.('fingernail_policy', { sourceVersion: 1, typedSignature: 'Jane Doe' }); });
    expect(mockedSign).toHaveBeenCalledWith('sess-1', 'fingernail_policy', { revision: 3, sourceVersion: 1, typedSignature: 'Jane Doe' });
    expect(outcome).toMatchObject({ status: 'signed' });
    expect(result.current.session?.revision).toBe(4);
  });

  it('on a revision conflict adopts the newer session and retries once with its revision', async () => {
    mockEnsure.mockResolvedValue({ ok: true, session: fakeSession({ revision: 3 }) });
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    mockedSign
      .mockResolvedValueOnce({ ok: false, kind: 'conflict', current: fakeSession({ revision: 7 }) })
      .mockResolvedValueOnce({ ok: true, data: fakeSession({ revision: 8 }) });
    await act(async () => { await result.current.signPcsForm?.('fingernail_policy', { sourceVersion: 1, typedSignature: 'Jane Doe' }); });
    expect(mockedSign.mock.calls.map((c) => c[2].revision)).toEqual([3, 7]);
    expect(result.current.session?.revision).toBe(8);
  });

  it('a changed source is reported, not retried', async () => {
    mockEnsure.mockResolvedValue({ ok: true, session: fakeSession() });
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    mockedSign.mockResolvedValue({ ok: false, kind: 'source_changed' });
    let outcome: unknown;
    await act(async () => { outcome = await result.current.signPcsForm?.('fingernail_policy', { sourceVersion: 1, typedSignature: 'Jane Doe' }); });
    expect(outcome).toEqual({ status: 'source_changed' });
    expect(mockedSign).toHaveBeenCalledTimes(1);
  });
});

describe('saving a PCS form draft', () => {
  const mockedDraft = pcsFormsApi.savePcsFormDraft as jest.Mock;

  it('a draft that meets a newer session adopts it and is NOT re-sent (it may be older than a signature just made)', async () => {
    mockEnsure.mockResolvedValue({ ok: true, session: fakeSession({ revision: 3 }) });
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    mockedDraft.mockResolvedValueOnce({ ok: false, kind: 'conflict', current: fakeSession({ revision: 9 }) });
    let outcome: unknown;
    await act(async () => { outcome = await result.current.savePcsFormDraft?.('skills_checklist_icu', { sourceVersion: 1, answers: { a01: '1' } }); });
    expect(outcome).toEqual({ status: 'conflict' });
    expect(mockedDraft).toHaveBeenCalledTimes(1);
    expect(result.current.session?.revision).toBe(9);
  });

  it('a saved draft adopts the returned session', async () => {
    mockEnsure.mockResolvedValue({ ok: true, session: fakeSession({ revision: 3 }) });
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    mockedDraft.mockResolvedValueOnce({ ok: true, data: fakeSession({ revision: 4 }) });
    await act(async () => { await result.current.savePcsFormDraft?.('skills_checklist_icu', { sourceVersion: 1, answers: { a01: '1' } }); });
    expect(mockedDraft).toHaveBeenCalledWith('sess-1', 'skills_checklist_icu', { revision: 3, sourceVersion: 1, answers: { a01: '1' } });
    expect(result.current.session?.revision).toBe(4);
  });
});
