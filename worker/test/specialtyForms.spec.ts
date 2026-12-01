import { describe, it, expect } from 'vitest';
import {
  ONBOARDING_FORMS, assignOnboardingForms, choiceKey, formContent, getOnboardingForm, liveAssignedForms, parsePcsFormsActivation, pcsFormsAssignmentIssue, ratingSlots,
  specialtyPackageCoverage,
  sanitizeFormAnswers, validateFormAnswers, formAnswerFieldValues, type ChecklistContent,
} from '@pcs/shared';
import { formLayout } from '../src/services/formLayouts';
import { SPECIALTY_CHECKLIST_LAYOUTS, SPECIALTY_CHECKLIST_PAGES } from '../src/services/formLayouts/specialtyChecklistLayouts';
import { JOB_DESCRIPTION_LAYOUTS, JOB_DESCRIPTION_PAGES } from '../src/services/formLayouts/jobDescriptions';

// The specialty Job Descriptions and Skills Checklists as data — runnable in
// CI without any PCS document: each checklist's content and layout agree
// (every rating it asks for has a circle per value, on a real page), the skill
// counts match the audited sources, and packages are assigned only when
// complete, live and approved for the applicant's position.

/** Skills (and rating slots) per checklist, as audited from each source PDF. */
const AUDITED: Record<string, { skills: number; ratings: number; sections: number }> = {
  skills_checklist_cna: { skills: 69, ratings: 69, sections: 11 },
  skills_checklist_med_surg: { skills: 109, ratings: 109, sections: 10 },
  skills_checklist_tele_dou: { skills: 70, ratings: 70, sections: 7 },
  skills_checklist_or: { skills: 90, ratings: 164, sections: 12 },
  skills_checklist_pacu: { skills: 88, ratings: 88, sections: 6 },
  skills_checklist_l_and_d: { skills: 59, ratings: 59, sections: 5 },
  skills_checklist_nursery_nicu: { skills: 106, ratings: 106, sections: 7 },
  skills_checklist_cath_lab: { skills: 93, ratings: 93, sections: 10 },
  skills_checklist_psychiatric: { skills: 52, ratings: 52, sections: 9 },
  skills_checklist_rrt: { skills: 157, ratings: 157, sections: 7 },
  skills_checklist_xray_tech: { skills: 160, ratings: 160, sections: 14 },
  skills_checklist_ct_tech: { skills: 86, ratings: 86, sections: 12 },
  skills_checklist_cst: { skills: 212, ratings: 212, sections: 22 },
  skills_checklist_anesthesia_tech: { skills: 52, ratings: 52, sections: 11 },
};

describe('specialty skills checklists: content and layout agree', () => {
  for (const layout of SPECIALTY_CHECKLIST_LAYOUTS) {
    it(`${layout.formId}`, () => {
      const content = formContent(layout.formId, 1) as ChecklistContent;
      expect(content?.kind).toBe('skills_checklist');
      const audited = AUDITED[layout.formId];
      expect(content.sections.length).toBe(audited.sections);
      expect(content.sections.flatMap((s) => s.items).length).toBe(audited.skills);
      expect(ratingSlots(content).length).toBe(audited.ratings);
      // ids unique; scale is the source's 0–3; attestation and reviewer line present
      const ids = content.sections.flatMap((s) => s.items.map((i) => i.id));
      expect(new Set(ids).size).toBe(ids.length);
      expect(content.ratingScale.map((o) => o.value)).toEqual(['0', '1', '2', '3']);
      expect(content.attestation).toMatch(/^The information I have given is true and accurate to the best of my knowledge\./);
      expect(content.reviewerLine).toBe('Reviewed by PCS Representative');
      // one circle per rating value per slot, nothing else; every placement on a real page
      const circles = layout.placements.flatMap((p) => (p.kind === 'circle' && p.field.startsWith('rating:') ? [p.field] : [])).sort();
      expect(circles).toEqual(ratingSlots(content).flatMap((s) => content.ratingScale.map((o) => `rating:${s.key}=${o.value}`)).sort());
      const pages = SPECIALTY_CHECKLIST_PAGES[layout.formId];
      expect(pages).toBe(getOnboardingForm(layout.formId)?.source?.pages);
      for (const p of [...layout.placements, ...(layout.reviewerPlacements ?? [])]) expect(p.page >= 1 && p.page <= pages).toBe(true);
      expect(layout.placements.filter((p) => p.kind === 'signature')).toHaveLength(1);
      expect(layout.reviewerPlacements?.map((p) => ('field' in p ? p.field : '')).sort()).toEqual(['reviewerDate', 'reviewerName']);
      // every answer the content accepts can be stamped
      const all = { answers: Object.fromEntries(ratingSlots(content).map((s) => [s.key, '2'])), explanations: {} as Record<string, string> };
      for (const t of content.textTables ?? []) for (const r of t.rows) all.explanations[`${t.id}.${r.id}`] = 'x';
      for (const i of content.sections.flatMap((s) => s.items)) if (i.choice) all.answers[choiceKey(i.id)] = i.choice.options[0].value;
      expect(validateFormAnswers(content, all)).toEqual({});
      const fields = new Set(layout.placements.flatMap((p) => ('field' in p ? [p.field] : [])));
      for (const key of Object.keys(formAnswerFieldValues(content, all))) expect(fields.has(key), key).toBe(true);
    });
  }

  it('a multi-column checklist (OR) asks each column a row offers, and only those', () => {
    const or = formContent('skills_checklist_or', 1) as ChecklistContent;
    const turp = or.sections.flatMap((s) => s.items).find((i) => i.label === 'TURP');
    expect(turp?.columns).toEqual(['circulate']);
    const errors = validateFormAnswers(or, { answers: {} });
    expect(errors[`${turp?.id}.circulate`]).toBeDefined();
    expect(errors[`${turp?.id}.scrub`]).toBeUndefined();
    expect(sanitizeFormAnswers(or, { answers: { [`${turp?.id}.scrub`]: '1' } }).answers).toEqual({});
  });

  it('text tables are optional and length-limited; an in-row choice is optional', () => {
    const rrt = formContent('skills_checklist_rrt', 1) as ChecklistContent;
    expect(rrt.textTables?.map((t) => [t.id, t.rows.length, t.otherRows ?? 0])).toEqual([['ventilators', 12, 5], ['primary_experience', 9, 0]]);
    const answers = Object.fromEntries(ratingSlots(rrt).map((s) => [s.key, '0']));
    expect(validateFormAnswers(rrt, { answers })).toEqual({});
    expect(sanitizeFormAnswers(rrt, { answers, explanations: { 'primary_experience.r1': 'x'.repeat(50), bogus: 'y' } }).explanations).toEqual({ 'primary_experience.r1': 'x'.repeat(20) });
    const ms = formContent('skills_checklist_med_surg', 1) as ChecklistContent;
    const chemo = ms.sections.flatMap((s) => s.items).find((i) => i.choice);
    expect(chemo?.label).toBe('Medications: Chemotherapy certification?');
    expect(validateFormAnswers(ms, { answers: Object.fromEntries(ratingSlots(ms).map((s) => [s.key, '1'])) })).toEqual({});
  });
});

describe('specialty job descriptions', () => {
  for (const layout of JOB_DESCRIPTION_LAYOUTS) {
    it(`${layout.formId}: Read + Sign with the source's acknowledgement; signature, date and name on real pages`, () => {
      const form = getOnboardingForm(layout.formId);
      expect(form?.type).toBe('READ_SIGN');
      expect(form?.acknowledgement).toMatch(/^I have read and (fully )?understand the (duties|responsibilities) of the job description as described above for the position of: \S/);
      expect(JOB_DESCRIPTION_PAGES[layout.formId]).toBe(form?.source?.pages);
      for (const p of layout.placements) expect(p.page >= 1 && p.page <= JOB_DESCRIPTION_PAGES[layout.formId]).toBe(true);
      expect(layout.placements.map((p) => (p.kind === 'signature' ? 'signature' : 'field' in p ? p.field : '')).sort()).toEqual(['applicantName', 'signature', 'signedDate']);
    });
  }
});

describe('specialty packages', () => {
  const on = parsePcsFormsActivation('true', null, { specialtyEnabledVar: 'true' });
  const app = (positionApplied: string, specialtyPreference: string[] = []) => ({ employmentApplication: { positionApplied, specialtyPreference } });
  const pkg = (position: string, specialty: string) =>
    assignOnboardingForms({ positionApplied: position, specialtyPreference: [specialty] }).forms.filter((f) => f.appliesTo.specialties).map((f) => f.id).sort();

  const COMPLETE: [string, string][] = [
    ['CNA', 'cna'], ['RN', 'icu'], ['RN', 'med_surg'], ['RN', 'tele_dou'], ['RN', 'or'], ['RN', 'pacu'], ['RN', 'l_and_d'], ['RN', 'nursery_nicu'],
    ['RN', 'cath_lab'], ['RN', 'psychiatric'], ['Tech', 'rrt'], ['Tech', 'xray_tech'], ['Tech', 'anesthesia_tech'],
  ];
  for (const [position, specialty] of COMPLETE) {
    it(`${position} / ${specialty}: a complete, live package (Job Description + Skills Checklist) is assigned`, () => {
      expect(pkg(position, specialty)).toEqual([`job_description_${specialty}`, `skills_checklist_${specialty}`]);
      expect(pcsFormsAssignmentIssue(app(position, [specialty]), on)).toBeNull();
      expect(specialtyPackageCoverage(app(position, [specialty]), on)).toEqual([{ specialty, status: 'assigned', formIds: [`job_description_${specialty}`, `skills_checklist_${specialty}`], reason: null }]);
      for (const id of pkg(position, specialty)) expect(on.formIds).toContain(id);
    });
  }

  const UNAVAILABLE: [string, string, string][] = [
    ['NP', 'icu', 'RN wording, not approved for NP'], ['NP', 'med_surg', 'RN wording'], ['LVN', 'med_surg', 'RN wording'], ['LVN', 'tele_dou', 'RN wording'], ['LVN', 'er', 'RN wording'],
    ['RN', 'er', 'scanned checklist'], ['RN', 'picu', 'no checklist'], ['RN', 'acute_dialysis', 'evaluator record'], ['RN', 'gi_lab', 'technician wording'],
    ['RN', 'sds', 'no sources'], ['RN', 'interventional_radiology', 'no sources'], ['Tech', 'ct_tech', 'no job description'], ['Tech', 'emt', 'wrong checklist source'],
    ['Tech', 'cst', 'awaiting PCS decision'],
  ];
  for (const [position, specialty, why] of UNAVAILABLE) {
    it(`${position} / ${specialty} (${why}): never assigned, not even in part — reported unavailable, never a blocker`, () => {
      expect(specialtyPackageCoverage(app(position, [specialty]), on)).toEqual([expect.objectContaining({ specialty, status: 'unavailable', formIds: [] })]);
      expect(liveAssignedForms(app(position, [specialty]), on.formIds).some((f) => f.appliesTo.specialties)).toBe(false);
      expect(pcsFormsAssignmentIssue(app(position, [specialty]), on)).toBeNull();
    });
  }

  it('several specialties: every available package is assigned (multiSpecialtyAssignment.spec.ts)', () => {
    expect(pcsFormsAssignmentIssue(app('RN', ['icu', 'med_surg']), on)).toBeNull();
    expect(liveAssignedForms(app('Tech', ['rrt', 'xray_tech']), on.formIds).filter((f) => f.appliesTo.specialties)).toHaveLength(4);
  });

  it('with the specialty switch off (the committed setting) no package form is active and nothing stops the step', () => {
    const off = parsePcsFormsActivation('true');
    expect(off.formIds.filter((id) => getOnboardingForm(id)?.appliesTo.specialties)).toEqual([]);
    expect(pcsFormsAssignmentIssue(app('RN', ['icu', 'med_surg']), off)).toBeNull();
  });

  it('prepared-but-inactive forms are never live; held positions are recorded with a reason', () => {
    for (const id of ['job_description_er', 'job_description_picu', 'job_description_acute_dialysis', 'job_description_gi_lab', 'job_description_emt', 'job_description_cst', 'skills_checklist_ct_tech', 'skills_checklist_cst', 'skills_checklist_er', 'skills_checklist_acute_dialysis', 'skills_checklist_gi_lab', 'skills_checklist_emt', 'tb_questionnaire']) {
      expect(getOnboardingForm(id)?.live, id).not.toBe(true);
    }
    for (const f of ONBOARDING_FORMS.filter((x) => x.activationHeldFor)) expect(f.activationHeldFor?.reason.length, f.id).toBeGreaterThan(10);
    expect(getOnboardingForm('skills_checklist_icu')?.activationHeldFor?.positions).toEqual(['NP']);
    expect(getOnboardingForm('job_description_med_surg')?.activationHeldFor?.positions).toEqual(['NP', 'LVN']);
  });

  it('every live package form has a layout', () => {
    for (const f of ONBOARDING_FORMS.filter((x) => x.live && x.appliesTo.specialties)) expect(formLayout(f.id, f.source?.version ?? 0), f.id).not.toBeNull();
  });
});
