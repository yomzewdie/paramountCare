import { describe, it, expect } from 'vitest';
import {
  ONBOARDING_FORMS, formContent, getOnboardingForm, itemColumns, liveAssignedForms, parsePcsFormsActivation, pcsFormStatus, pcsFormsAssignmentIssue,
  pcsFormsProgress, ratingKey, specialtyPackageCoverage, unavailableSpecialtiesNotice, validateFormAnswers, validatePcsForms,
  type OnboardingFormDefinition,
} from '@pcs/shared';

// Multi-specialty assignment (PCS decision, Dec 2026): an applicant gets the
// general forms once plus the package for EVERY selected specialty whose
// package is available — complete, approved for the position, live and
// active. An unavailable package is reported (with why), never given in part,
// never marked complete, and — during UAT — never stops onboarding. Saved
// signatures and drafts are never deleted when selections change.

const on = parsePcsFormsActivation('true', null, { specialtyEnabledVar: 'true' });
const app = (positionApplied: string, specialtyPreference: string[] = []) => ({ employmentApplication: { positionApplied, specialtyPreference } });
const GENERAL_LIVE = ONBOARDING_FORMS.filter((f) => f.appliesTo.positions === 'all' && !f.appliesTo.specialties && !f.testOnly && f.live === true).map((f) => f.id);

const assigned = (formData: unknown) => liveAssignedForms(formData as Parameters<typeof liveAssignedForms>[0], on.formIds).map((f) => f.id);
const packageIds = (formData: unknown) => assigned(formData).filter((id) => !GENERAL_LIVE.includes(id));

function registered(id: string): OnboardingFormDefinition {
  const f = getOnboardingForm(id);
  if (!f || !f.source) throw new Error(`no registered source for ${id}`);
  return f;
}

/** A complete, valid signature on a form's current source (a checklist gets every rating). */
function signature(id: string) {
  const f = registered(id);
  const base = { sourceVersion: f.source?.version, sourceSha256: f.source?.sha256, acknowledged: true, typedSignature: 'Jane Doe', signedAt: '2026-12-01T18:00:00.000Z', signedDate: '2026-12-01' };
  const content = formContent(f.id, f.source?.version ?? 0);
  if (!content) return base;
  if (content.kind === 'questionnaire') {
    // Every question answered "No" / its first option — no follow-up is then called for.
    const answers: Record<string, string | string[]> = {};
    for (const q of content.sections.flatMap((x) => x.questions)) answers[q.id] = q.kind === 'yes_no' ? 'no' : q.kind === 'multi' ? [q.options?.[0]?.value ?? ''] : q.options?.[0]?.value ?? '';
    expect(validateFormAnswers(content, { answers })).toEqual({});
    return { ...base, answers };
  }
  const answers: Record<string, string> = {};
  for (const section of content.sections) for (const item of section.items) for (const column of itemColumns(content, item)) answers[ratingKey(item.id, column)] = content.ratingScale[0].value;
  expect(validateFormAnswers(content, { answers })).toEqual({});
  return { ...base, answers };
}

describe('multi-specialty assignment: the confirmed examples', () => {
  const EXAMPLES: [string, string[], string[]][] = [
    ['RN', ['icu'], ['job_description_icu', 'skills_checklist_icu']],
    ['RN', ['icu', 'or'], ['job_description_icu', 'skills_checklist_icu', 'job_description_or', 'skills_checklist_or']],
    ['RN', ['med_surg', 'icu', 'pacu'], ['job_description_med_surg', 'skills_checklist_med_surg', 'job_description_icu', 'skills_checklist_icu', 'job_description_pacu', 'skills_checklist_pacu']],
    ['Tech', ['rrt', 'xray_tech'], ['job_description_xray_tech', 'skills_checklist_xray_tech', 'job_description_rrt', 'skills_checklist_rrt']],
    ['CNA', [], ['job_description_cna', 'skills_checklist_cna']],
    ['CNA', ['cna'], ['job_description_cna', 'skills_checklist_cna']],
  ];
  for (const [position, specialties, expected] of EXAMPLES) {
    it(`${position} ${specialties.join(' + ') || '(CNA)'}: every selected package, general forms once`, () => {
      const ids = assigned(app(position, specialties));
      expect(packageIds(app(position, specialties)).sort()).toEqual([...expected].sort());
      for (const id of GENERAL_LIVE) expect(ids.filter((x) => x === id), id).toHaveLength(1);
      expect(new Set(ids).size).toBe(ids.length);
      expect(pcsFormsAssignmentIssue(app(position, specialties), on)).toBeNull();
      expect(validatePcsForms(app(position, specialties), on.formIds, { specialtyPackages: true })._specialty).toBeUndefined();
    });
  }

  it('lists packages in the order the specialties appear on screen, Job Description before Skills Checklist', () => {
    expect(packageIds(app('RN', ['pacu', 'icu']))).toEqual(['job_description_icu', 'skills_checklist_icu', 'job_description_pacu', 'skills_checklist_pacu']);
  });

  it('duplicate or stale selections never duplicate or add a package', () => {
    expect(packageIds(app('RN', ['icu', 'icu', 'or', 'or']))).toEqual(['job_description_icu', 'skills_checklist_icu', 'job_description_or', 'skills_checklist_or']);
    // RN units kept after switching to Tech are inactive drafts.
    expect(packageIds(app('Tech', ['icu', 'rrt']))).toEqual(['job_description_rrt', 'skills_checklist_rrt']);
  });

  it('is driven by the Specialty / Unit Preference only — never Preferred Primary Specialties or employment / shift preferences', () => {
    const formData = { employmentApplication: { positionApplied: 'RN', specialtyPreference: ['icu'], primaryClinicalSpecialty: ['or', 'pacu'], employmentType: ['travel_assignment'], shiftPreference: ['am'] } };
    expect(packageIds(formData)).toEqual(['job_description_icu', 'skills_checklist_icu']);
  });
});

describe('available and unavailable packages', () => {
  it('RN ICU + OR + ER: ICU and OR are given; ER is reported unavailable, never given in part', () => {
    const formData = app('RN', ['icu', 'er', 'or']);
    expect(packageIds(formData)).toEqual(['job_description_icu', 'skills_checklist_icu', 'job_description_or', 'skills_checklist_or']);
    expect(specialtyPackageCoverage(formData, on)).toEqual([
      { specialty: 'icu', status: 'assigned', formIds: ['job_description_icu', 'skills_checklist_icu'], reason: null },
      { specialty: 'er', status: 'unavailable', formIds: [], reason: 'not_live' },
      { specialty: 'or', status: 'assigned', formIds: ['job_description_or', 'skills_checklist_or'], reason: null },
    ]);
    // Not a blocker, and nothing about ER is required.
    expect(pcsFormsAssignmentIssue(formData, on)).toBeNull();
    expect(Object.keys(validatePcsForms(formData, on.formIds, { specialtyPackages: true })).some((k) => k.includes('_er'))).toBe(false);
  });

  it('records why each unavailable package is unavailable', () => {
    const reason = (position: string, specialty: string) => specialtyPackageCoverage(app(position, [specialty]), on)[0]?.reason;
    expect(reason('NP', 'icu')).toBe('not_approved_for_position'); // "Registered Nurse" wording, not approved for NP
    expect(reason('LVN', 'med_surg')).toBe('not_approved_for_position');
    expect(reason('RN', 'sds')).toBe('missing_source');
    expect(reason('RN', 'picu')).toBe('missing_source'); // no PICU checklist
    expect(reason('Tech', 'ct_tech')).toBe('missing_source'); // no CT Tech JD
    expect(reason('Tech', 'emt')).toBe('not_live'); // wrong checklist source, not approved
    expect(reason('RN', 'gi_lab')).toBe('not_live');
  });

  it('a package with a document not active in this environment is unavailable whole', () => {
    const narrowed = parsePcsFormsActivation('true', [...GENERAL_LIVE, 'job_description_or'].join(','), { specialtyEnabledVar: 'true' });
    expect(specialtyPackageCoverage(app('RN', ['or']), narrowed)).toEqual([{ specialty: 'or', status: 'unavailable', formIds: [], reason: 'not_active' }]);
    expect(liveAssignedForms(app('RN', ['or']), narrowed.formIds).map((f) => f.id)).not.toContain('job_description_or');
  });

  it('an applicant whose every specialty is unavailable gets the general forms and can complete the step', () => {
    for (const formData of [app('RN', ['er']), app('NP', ['icu', 'or']), app('LVN', ['med_surg', 'tele_dou', 'er'])]) {
      expect(packageIds(formData)).toEqual([]);
      expect(pcsFormsAssignmentIssue(formData, on)).toBeNull();
      const signed = { ...formData, pcsForms: Object.fromEntries(GENERAL_LIVE.filter((id) => registered(id).requirement === 'required').map((id) => [id, signature(id)])) };
      expect(validatePcsForms(signed, on.formIds, { specialtyPackages: true })).toEqual({});
    }
  });

  it('only a missing specialty selection stops the step', () => {
    expect(pcsFormsAssignmentIssue(app('RN', []), on)).toBe('no_specialty');
    expect(validatePcsForms(app('RN', []), on.formIds, { specialtyPackages: true })._specialty).toMatch(/Choose your specialty/);
    expect(pcsFormsAssignmentIssue(app('RN', ['icu', 'or']), on)).toBeNull();
    expect(pcsFormsAssignmentIssue(app('RN', ['icu', 'or']), { ...on, specialtyPackages: false })).toBeNull();
  });

  it('with the specialty switch off: no coverage, no packages, no notice', () => {
    const off = parsePcsFormsActivation('true');
    expect(specialtyPackageCoverage(app('RN', ['icu', 'er']), off)).toEqual([]);
    expect(liveAssignedForms(app('RN', ['icu']), off.formIds).some((f) => f.appliesTo.specialties)).toBe(false);
  });
});

describe('the applicant notice for unavailable packages', () => {
  it('names each unavailable specialty once, promises nothing, and is absent when all are available', () => {
    expect(unavailableSpecialtiesNotice(specialtyPackageCoverage(app('RN', ['icu', 'or']), on))).toBeNull();
    const one = unavailableSpecialtiesNotice(specialtyPackageCoverage(app('RN', ['icu', 'er']), on));
    expect(one).toBe("The specialty forms for ER aren't available in the app yet, so they aren't included below. You can complete the forms listed here and continue.");
    const several = unavailableSpecialtiesNotice(specialtyPackageCoverage(app('RN', ['er', 'picu', 'sds']), on)) ?? '';
    expect(several).toContain('for ER, SDS (Same-Day Surgery) and PICU aren');
    expect(several).not.toMatch(/recruiter|contact/i);
  });
});

describe('changing selections keeps saved work; completion follows the current selection', () => {
  const REQUIRED_GENERAL = GENERAL_LIVE.filter((id) => registered(id).requirement === 'required');

  it('adding a specialty adds its forms; removing one takes its forms out of the requirements; progress is recalculated', () => {
    const progress = (specialties: string[], pcsForms: Record<string, unknown> = {}) => pcsFormsProgress({ ...app('RN', specialties), pcsForms }, on.formIds, { specialtyPackages: true });
    expect(progress(['icu'])).toEqual({ completed: 0, total: REQUIRED_GENERAL.length + 2 });
    expect(progress(['icu', 'or'])).toEqual({ completed: 0, total: REQUIRED_GENERAL.length + 4 });
    expect(progress(['icu', 'or', 'er'])).toEqual({ completed: 0, total: REQUIRED_GENERAL.length + 4 }); // ER unavailable: not counted, not complete
    const icuSigned = { job_description_icu: signature('job_description_icu'), skills_checklist_icu: signature('skills_checklist_icu') };
    expect(progress(['icu', 'or'], icuSigned)).toEqual({ completed: 2, total: REQUIRED_GENERAL.length + 4 });
    expect(progress(['or'], icuSigned)).toEqual({ completed: 0, total: REQUIRED_GENERAL.length + 2 });
  });

  it('removing and re-selecting a specialty before submission restores its signatures and draft (same source version)', () => {
    const pcsForms = { job_description_icu: signature('job_description_icu') };
    const pcsFormDrafts = { skills_checklist_icu: { sourceVersion: registered('skills_checklist_icu').source?.version, answers: { a: '1' }, savedAt: '2026-12-01T18:00:00.000Z' } };
    const withIcu = { ...app('RN', ['icu', 'or']), pcsForms, pcsFormDrafts };
    expect(pcsFormStatus(registered('job_description_icu'), withIcu)).toBe('signed');

    const withoutIcu = { ...withIcu, employmentApplication: { positionApplied: 'RN', specialtyPreference: ['or'] } };
    expect(packageIds(withoutIcu)).toEqual(['job_description_or', 'skills_checklist_or']);
    expect(Object.keys(validatePcsForms(withoutIcu, on.formIds, { specialtyPackages: true })).filter((k) => k.includes('icu'))).toEqual([]);
    // Nothing saved is touched by the assignment.
    expect(withoutIcu.pcsForms).toBe(pcsForms);
    expect(withoutIcu.pcsFormDrafts).toBe(pcsFormDrafts);

    const reselected = { ...withoutIcu, employmentApplication: { positionApplied: 'RN', specialtyPreference: ['or', 'icu'] } };
    expect(packageIds(reselected)).toContain('job_description_icu');
    expect(pcsFormStatus(registered('job_description_icu'), reselected)).toBe('signed');
    expect(validatePcsForms(reselected, on.formIds, { specialtyPackages: true }).job_description_icu).toBeUndefined();
  });

  it('a signature on a different source than the current version must be signed again, even after re-selecting', () => {
    const stale = { ...signature('job_description_icu'), sourceSha256: '0'.repeat(64) };
    const formData = { ...app('RN', ['icu']), pcsForms: { job_description_icu: stale } };
    expect(pcsFormStatus(registered('job_description_icu'), formData)).toBe('needs_resign');
    expect(validatePcsForms(formData, on.formIds, { specialtyPackages: true }).job_description_icu).toMatch(/updated/);
  });

  it('server enforcement: every assigned package form is required, for every selected specialty', () => {
    const general = Object.fromEntries(REQUIRED_GENERAL.map((id) => [id, signature(id)]));
    const formData = (pcsForms: Record<string, unknown>) => ({ ...app('Tech', ['rrt', 'xray_tech']), pcsForms });
    const errors = validatePcsForms(formData(general), on.formIds, { specialtyPackages: true });
    expect(Object.keys(errors).sort()).toEqual(['job_description_rrt', 'job_description_xray_tech', 'skills_checklist_rrt', 'skills_checklist_xray_tech']);
    const all = { ...general, ...Object.fromEntries(['job_description_rrt', 'job_description_xray_tech', 'skills_checklist_rrt', 'skills_checklist_xray_tech'].map((id) => [id, signature(id)])) };
    expect(validatePcsForms(formData(all), on.formIds, { specialtyPackages: true })).toEqual({});
  });
});
