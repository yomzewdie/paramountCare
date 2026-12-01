import { describe, it, expect } from 'vitest';
import {
  ONBOARDING_FORMS, formAnswerFieldValues, formAnswerProgress, formContent, getOnboardingForm, pcsFormStatus, pcsFormsAssignmentIssue,
  sanitizeFormAnswers, validateFormAnswers, validatePcsForms, type ChecklistContent, type QuestionnaireContent,
} from '@pcs/shared';
import { formLayout } from '../src/services/formLayouts';

// The questionnaire / skills-checklist engine (shared formContent.ts) — the
// same validation the app runs before it submits and the Worker runs before
// it records a signature — and the specialty package rules.

const questionnaire = formContent('synthetic_questionnaire', 1) as QuestionnaireContent;
const checklist = formContent('synthetic_skills_checklist', 1) as ChecklistContent;

describe('questionnaire answers', () => {
  it('a required question must be answered; a follow-up only when its answer calls for it', () => {
    expect(Object.keys(validateFormAnswers(questionnaire, { answers: {} })).sort()).toEqual(['shift', 'used_before']);
    expect(validateFormAnswers(questionnaire, { answers: { used_before: 'yes', shift: 'morning' } })).toEqual({ used_before_describe: 'Please answer.' });
    expect(validateFormAnswers(questionnaire, { answers: { used_before: 'yes', shift: 'morning' }, explanations: { used_before_describe: 'Yes, once' } })).toEqual({});
    expect(validateFormAnswers(questionnaire, { answers: { used_before: 'no', shift: 'morning' } })).toEqual({});
  });

  it('unknown ids, values the question doesn\'t offer and follow-ups that no longer apply are dropped', () => {
    expect(sanitizeFormAnswers(questionnaire, {
      answers: { used_before: 'no', shift: 'noon', colors: ['red', 'pink', 'red'], extra: 'x', __proto__: 'y' },
      explanations: { used_before_describe: 'stale text' },
    })).toEqual({ answers: { used_before: 'no', colors: ['red'] }, explanations: {} });
    // Long text is cut to the follow-up's own limit.
    const long = sanitizeFormAnswers(questionnaire, { answers: { used_before: 'yes' }, explanations: { used_before_describe: 'x'.repeat(500) } });
    expect(long.explanations?.used_before_describe).toHaveLength(200);
    expect(sanitizeFormAnswers(questionnaire, null)).toEqual({ answers: {}, explanations: {} });
  });

  it('answers map onto the layout\'s fields, and every chosen value has a place on the PDF', () => {
    const values = formAnswerFieldValues(questionnaire, { answers: { used_before: 'yes', shift: 'night', colors: ['blue'] }, explanations: { used_before_describe: 'Once' } });
    expect(values).toEqual({ 'used_before=yes': true, 'shift=night': true, 'colors=blue': true, used_before_describe: 'Once' });
    const fields = new Set((formLayout('synthetic_questionnaire', 1)?.placements ?? []).flatMap((p) => ('field' in p ? [p.field] : [])));
    for (const key of Object.keys(values)) expect(fields.has(key)).toBe(true);
  });

  it('progress counts required questions only', () => {
    expect(formAnswerProgress(questionnaire, { answers: { used_before: 'no' } })).toEqual({ answered: 1, total: 2 });
  });
});

describe('skills checklist answers', () => {
  it('every item needs a rating from the source\'s own scale; nothing is preselected', () => {
    expect(Object.keys(validateFormAnswers(checklist, { answers: {} }))).toHaveLength(6);
    expect(Object.keys(validateFormAnswers(checklist, { answers: { a01: '3' } }))).toContain('a01');
    expect(formAnswerProgress(checklist, { answers: { a01: '0', b03: '2' } })).toEqual({ answered: 2, total: 6 });
    expect(formAnswerFieldValues(checklist, { answers: { a01: '0' } })).toEqual({ 'rating:a01=0': true });
  });

  it('the ICU checklist keeps the source\'s sections, scale and attestation, and every rating has a circle on the PDF', () => {
    const icu = formContent('skills_checklist_icu', 1) as ChecklistContent;
    expect(icu.ratingScale.map((o) => `${o.value} ${o.label}`)).toEqual(['0 THEORY ONLY', '1 LIMITED', '2 CONFIDENT', '3 VERY CONFIDENT']);
    expect(icu.sections).toHaveLength(7);
    const items = icu.sections.flatMap((s) => s.items);
    expect(items).toHaveLength(97);
    expect(new Set(items.map((i) => i.id)).size).toBe(97);
    expect(icu.attestation).toMatch(/^The information I have given is true and accurate/);
    const circles = new Set((formLayout('skills_checklist_icu', 1)?.placements ?? []).filter((p) => p.kind === 'circle').map((p) => ('field' in p ? p.field : '')));
    for (const item of items) for (const o of icu.ratingScale) expect(circles.has(`rating:${item.id}=${o.value}`)).toBe(true);
    expect(formLayout('skills_checklist_icu', 1)?.reviewerPlacements?.length).toBeGreaterThan(0);
  });

  it('every questionnaire and checklist in the registry has content and a layout for its current source version', () => {
    for (const form of ONBOARDING_FORMS.filter((f) => f.type === 'QUESTIONNAIRE' || f.type === 'SKILLS_CHECKLIST')) {
      if (!form.source || !form.live) continue;
      expect(formContent(form.id, form.source.version), form.id).not.toBeNull();
      expect(formLayout(form.id, form.source.version), form.id).not.toBeNull();
    }
  });
});

describe('signature status with answers', () => {
  const found = getOnboardingForm('synthetic_skills_checklist');
  if (!found?.source) throw new Error('synthetic checklist missing');
  const form = found;
  const base = { sourceVersion: 1, sourceSha256: found.source.sha256, acknowledged: true, typedSignature: 'J', signedAt: '2026-01-01T00:00:00Z', signedDate: '2026-01-01' };

  it('a signature without complete answers doesn\'t count', () => {
    expect(pcsFormStatus(form, { pcsForms: { [form.id]: { ...base, answers: { a01: '1' } } } })).not.toBe('signed');
    const all = { a01: '0', a02: '0', a03: '0', b01: '0', b02: '0', b03: '0' };
    expect(pcsFormStatus(form, { pcsForms: { [form.id]: { ...base, answers: all } } })).toBe('signed');
  });
});

describe('specialty package assignment', () => {
  const app = (positionApplied: string, specialtyPreference: string[]) => ({ employmentApplication: { positionApplied, specialtyPreference } });
  const icuActive = { formIds: ['job_description_icu', 'skills_checklist_icu'], specialtyPackages: true };

  it('off: never an issue', () => {
    expect(pcsFormsAssignmentIssue(app('RN', ['icu', 'er']), { ...icuActive, specialtyPackages: false })).toBeNull();
  });

  it('on: one specialty with its whole package is assigned; anything else stops the step', () => {
    expect(pcsFormsAssignmentIssue(app('RN', ['icu']), icuActive)).toBeNull();
    expect(pcsFormsAssignmentIssue(app('RN', ['icu', 'er']), icuActive)).toBe('multiple_specialties');
    expect(pcsFormsAssignmentIssue(app('RN', []), icuActive)).toBe('no_specialty');
    // A specialty whose package isn't complete or active is never silently skipped.
    expect(pcsFormsAssignmentIssue(app('RN', ['icu']), { formIds: ['job_description_icu'], specialtyPackages: true })).toBe('package_unavailable');
    expect(pcsFormsAssignmentIssue(app('RN', ['er']), icuActive)).toBe('package_unavailable');
    expect(validatePcsForms(app('RN', ['icu', 'er']), icuActive.formIds, { specialtyPackages: true })._specialty).toMatch(/more than one specialty/);
  });
});
