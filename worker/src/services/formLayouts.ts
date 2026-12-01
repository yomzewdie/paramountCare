import type { FormLayout } from './formPdf';
import { ICU_SKILLS_CHECKLIST_LAYOUT_V1, SYNTHETIC_CHECKLIST_LAYOUT_V1 } from './formLayouts/checklists';
import { JOB_DESCRIPTION_LAYOUTS } from './formLayouts/jobDescriptions';
import { SPECIALTY_CHECKLIST_LAYOUTS, expandChecklistLayout } from './formLayouts/specialtyChecklistLayouts';
import { SYNTHETIC_RICH_CHECKLIST_LAYOUT_DATA } from './formLayouts/syntheticRichChecklist';

// Where each PCS form's applicant values go, per source VERSION — measured
// from the source PDF's own text positions (PDF points, origin bottom-left).
// A new source version needs its own layout; a completed form is always
// rendered with the layout of the version it was signed on.
//
// Only forms brought online appear here. Fingernail Policy is the first
// (the Read + Sign proof).

const LAYOUTS: readonly FormLayout[] = [
  {
    formId: 'fingernail_policy',
    sourceVersion: 1,
    placements: [
      // "Name ______" — rule from x 109.6 to 337.6, baseline ~591.6.
      { kind: 'text', field: 'applicantName', page: 1, x: 112, y: 594, maxWidth: 224 },
      // "Employee Signature" rule x 72.1–205.9, "Date" rule x 360.4–532.6, both on baseline ~333.5.
      { kind: 'signature', page: 1, x: 74, y: 335, width: 130, height: 26 },
      { kind: 'text', field: 'signedDate', page: 1, x: 362, y: 337, maxWidth: 168 },
    ],
  },
  // The synthetic test form (registry testOnly) — two versions, laid out
  // differently, so tests can tell which version a signed copy used.
  {
    formId: 'synthetic_read_sign',
    sourceVersion: 1,
    placements: [
      { kind: 'text', field: 'applicantName', page: 1, x: 112, y: 651, maxWidth: 226 },
      { kind: 'signature', page: 1, x: 74, y: 482, width: 160, height: 24 },
      { kind: 'text', field: 'signedDate', page: 1, x: 362, y: 483, maxWidth: 165 },
    ],
  },
  {
    formId: 'synthetic_read_sign',
    sourceVersion: 2,
    placements: [
      { kind: 'text', field: 'applicantName', page: 1, x: 112, y: 651, maxWidth: 226 },
      { kind: 'signature', page: 1, x: 74, y: 402, width: 160, height: 24 },
      { kind: 'text', field: 'signedDate', page: 1, x: 362, y: 403, maxWidth: 165 },
    ],
  },
  // Orientation Handbook & JCAHO Guidelines Review [Revised 01/17/2023], v1:
  // "Signature:" rule x 122.5–363.6, "Date:" rule x 425.2–491.1 (baseline ~118.6),
  // "Printed Name:" rule x 141.8–366.4 (baseline ~93.1).
  {
    formId: 'jcaho_guidelines_review',
    sourceVersion: 1,
    placements: [
      { kind: 'signature', page: 1, x: 125, y: 120, width: 236, height: 22 },
      { kind: 'text', field: 'signedDate', page: 1, x: 428, y: 121, maxWidth: 62 },
      { kind: 'text', field: 'applicantName', page: 1, x: 144, y: 95.5, maxWidth: 220 },
    ],
  },
  // Latex Allergy Assessment [Revised 01/18/2023], v1: Name rule x 109–336
  // (baseline ~592.5); each question's "Yes____" blank x ~162–217 and
  // "No ____" blank x 269.7–323.7 (baselines ~504.2 and ~283.1); signature
  // rule x 72–203.4 and date rule x 360–530 (baseline ~226).
  {
    formId: 'latex_allergy_assessment',
    sourceVersion: 1,
    placements: [
      { kind: 'text', field: 'applicantName', page: 1, x: 112, y: 595, maxWidth: 222 },
      { kind: 'check', field: 'latex_reaction=yes', page: 1, x: 185, y: 505.5 },
      { kind: 'check', field: 'latex_reaction=no', page: 1, x: 292, y: 505.5 },
      { kind: 'check', field: 'food_reaction=yes', page: 1, x: 185, y: 284.5 },
      { kind: 'check', field: 'food_reaction=no', page: 1, x: 292, y: 284.5 },
      { kind: 'signature', page: 1, x: 74, y: 228, width: 128, height: 22 },
      { kind: 'text', field: 'signedDate', page: 1, x: 362, y: 228.5, maxWidth: 166 },
    ],
  },
  // Annual TB Screening Questionnaire [Revised 01/18/2023], v1 — the
  // unambiguous questions only (the form stays inactive until PCS clarifies
  // the rest; see formContent.ts pendingClarification). A check on each
  // Yes/No blank; follow-up text on its own rule.
  {
    formId: 'tb_questionnaire',
    sourceVersion: 1,
    placements: [
      { kind: 'text', field: 'applicantName', page: 1, x: 128, y: 618, maxWidth: 224 },
      { kind: 'check', field: 'cough=yes', page: 1, x: 354.4, y: 554.0 },
      { kind: 'check', field: 'cough=no', page: 1, x: 403.9, y: 554.0 },
      { kind: 'check', field: 'sputum=yes', page: 1, x: 278.5, y: 529.0 },
      { kind: 'check', field: 'sputum=no', page: 1, x: 327.9, y: 529.0 },
      { kind: 'check', field: 'blood_sputum=yes', page: 1, x: 287.5, y: 505.0 },
      { kind: 'check', field: 'blood_sputum=no', page: 1, x: 333.6, y: 505.0 },
      { kind: 'check', field: 'weight_loss=yes', page: 1, x: 294.3, y: 481.0 },
      { kind: 'check', field: 'weight_loss=no', page: 1, x: 341.1, y: 481.0 },
      { kind: 'check', field: 'fever=yes', page: 1, x: 201.1, y: 458.0 },
      { kind: 'check', field: 'fever=no', page: 1, x: 253.6, y: 458.0 },
      { kind: 'check', field: 'fatigue=yes', page: 1, x: 261.2, y: 434.0 },
      { kind: 'check', field: 'fatigue=no', page: 1, x: 310.7, y: 434.0 },
      { kind: 'check', field: 'night_sweats=yes', page: 1, x: 234.9, y: 410.0 },
      { kind: 'check', field: 'night_sweats=no', page: 1, x: 284.4, y: 410.0 },
      { kind: 'check', field: 'short_breath=yes', page: 1, x: 268.0, y: 386.0 },
      { kind: 'check', field: 'short_breath=no', page: 1, x: 317.5, y: 386.0 },
      { kind: 'check', field: 'positive_test=yes', page: 1, x: 360.4, y: 339.0 },
      { kind: 'check', field: 'positive_test=no', page: 1, x: 409.1, y: 339.0 },
      { kind: 'check', field: 'active_tb=yes', page: 1, x: 445.9, y: 292.0 },
      { kind: 'check', field: 'active_tb=no', page: 1, x: 495.4, y: 292.0 },
      { kind: 'check', field: 'medication=yes', page: 1, x: 295.8, y: 268.0 },
      { kind: 'check', field: 'medication=no', page: 1, x: 345.2, y: 268.0 },
      { kind: 'check', field: 'travel=yes', page: 1, x: 345.4, y: 140.0 },
      { kind: 'check', field: 'travel=no', page: 1, x: 394.8, y: 140.0 },
      { kind: 'text', field: 'positive_test_year', page: 1, x: 171, y: 317, maxWidth: 320 },
      { kind: 'text', field: 'medication_which', page: 1, x: 217, y: 248, maxWidth: 156 },
      { kind: 'text', field: 'medication_year', page: 1, x: 445, y: 248, maxWidth: 48 },
      { kind: 'text', field: 'travel_where', page: 1, x: 157, y: 119, maxWidth: 360 },
      { kind: 'signature', page: 1, x: 74, y: 79, width: 130, height: 20 },
      { kind: 'text', field: 'signedDate', page: 1, x: 362, y: 79.5, maxWidth: 168 },
    ],
  },
  // ICU (Critical Care) Job Description [Revised 01/18/2023], v1 — page 2:
  // "Employee Signature" rule x 43.2–174.6 and "Date" rule x 295.2–465.1
  // (baseline ~227.9); "Print Name" rule x 43.2–223.9 (baseline ~187.6).
  {
    formId: 'job_description_icu',
    sourceVersion: 1,
    placements: [
      { kind: 'signature', page: 2, x: 45, y: 230, width: 128, height: 22 },
      { kind: 'text', field: 'signedDate', page: 2, x: 298, y: 230.5, maxWidth: 165 },
      { kind: 'text', field: 'applicantName', page: 2, x: 45, y: 190, maxWidth: 177 },
    ],
  },
  ICU_SKILLS_CHECKLIST_LAYOUT_V1,
  // The synthetic questionnaire (test only).
  {
    formId: 'synthetic_questionnaire',
    sourceVersion: 1,
    placements: [
      { kind: 'text', field: 'applicantName', page: 1, x: 112, y: 651, maxWidth: 226 },
      { kind: 'check', field: 'used_before=yes', page: 1, x: 416.5, y: 600 },
      { kind: 'check', field: 'used_before=no', page: 1, x: 484.5, y: 600 },
      { kind: 'text', field: 'used_before_describe', page: 1, x: 175, y: 578, maxWidth: 340 },
      { kind: 'circle', field: 'shift=morning', page: 1, x: 220, y: 544, rx: 26, ry: 9 },
      { kind: 'circle', field: 'shift=evening', page: 1, x: 309, y: 544, rx: 25, ry: 9 },
      { kind: 'circle', field: 'shift=night', page: 1, x: 395, y: 544, rx: 20, ry: 9 },
      { kind: 'check', field: 'colors=red', page: 1, x: 301, y: 499, size: 8 },
      { kind: 'check', field: 'colors=blue', page: 1, x: 381, y: 499, size: 8 },
      { kind: 'check', field: 'colors=green', page: 1, x: 461, y: 499, size: 8 },
      { kind: 'signature', page: 1, x: 74, y: 402, width: 160, height: 22 },
      { kind: 'text', field: 'signedDate', page: 1, x: 362, y: 403, maxWidth: 165 },
    ],
  },
  SYNTHETIC_CHECKLIST_LAYOUT_V1,
  ...JOB_DESCRIPTION_LAYOUTS,
  ...SPECIALTY_CHECKLIST_LAYOUTS,
  // The synthetic rich checklist (test only), both versions.
  ...SYNTHETIC_RICH_CHECKLIST_LAYOUT_DATA.map(expandChecklistLayout),
];

export function formLayout(formId: string, sourceVersion: number): FormLayout | null {
  return LAYOUTS.find((l) => l.formId === formId && l.sourceVersion === sourceVersion) ?? null;
}
