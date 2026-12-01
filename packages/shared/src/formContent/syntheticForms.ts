// SYNTHETIC test forms (registry testOnly — active only in the test
// environment): a questionnaire and a two-page skills checklist with a
// three-option scale, matching worker/test/fixtures/syntheticFormFixture.ts.
// They let the tests run the real questionnaire and checklist pipelines
// without any Paramount Care document in Git.
import type { ChecklistContent, QuestionnaireContent } from '../formContent';

export const SYNTHETIC_QUESTIONNAIRE_V1: QuestionnaireContent = {
  kind: 'questionnaire',
  sections: [{
    questions: [
      {
        id: 'used_before', kind: 'yes_no', prompt: 'Have you ever completed a synthetic test form?', required: true,
        followUps: [{ id: 'used_before_describe', prompt: 'If yes, describe:', when: ['yes'], required: true, maxLength: 200 }],
      },
      {
        id: 'shift', kind: 'single', prompt: 'Choose one:', required: true,
        options: [{ value: 'morning', label: 'Morning' }, { value: 'evening', label: 'Evening' }, { value: 'night', label: 'Night' }],
      },
      {
        id: 'colors', kind: 'multi', prompt: 'Select any that apply (optional):', required: false,
        options: [{ value: 'red', label: 'Red' }, { value: 'blue', label: 'Blue' }, { value: 'green', label: 'Green' }],
      },
    ],
  }],
};

export const SYNTHETIC_CHECKLIST_V1: ChecklistContent = {
  kind: 'skills_checklist',
  title: 'SYNTHETIC SKILLS CHECKLIST TEST FORM',
  instructions: 'Please CIRCLE your level of experience (0, 1, or 2)',
  ratingScale: [{ value: '0', label: 'NEVER' }, { value: '1', label: 'SOMETIMES' }, { value: '2', label: 'OFTEN' }],
  sections: [
    { id: 'a', title: 'A. SYNTHETIC BASICS', items: [
      { id: 'a01', label: 'Operate the synthetic monitor' },
      { id: 'a02', label: 'Document synthetic observations' },
      { id: 'a03', label: 'Calibrate the synthetic pump' },
    ] },
    { id: 'b', title: 'B. SYNTHETIC ADVANCED', items: [
      { id: 'b01', label: 'Respond to a synthetic alarm' },
      { id: 'b02', label: 'Transport a synthetic patient' },
      { id: 'b03', label: 'Hand off a synthetic shift report' },
    ] },
  ],
  attestation: 'The information I have given is true and accurate to the best of my knowledge.',
  reviewerLine: 'Reviewed by PCS Representative',
};

// A SYNTHETIC "rich" checklist (test only), two source versions: two rating
// columns (a row may offer only one), an optional in-row Yes/No and an
// optional text table — the shapes of the OR, Med-Surg and RRT checklists —
// so historical-version recovery is tested on them without PCS documents.
const RICH_SCALE = [{ value: '0', label: 'NEVER' }, { value: '1', label: 'SOMETIMES' }, { value: '2', label: 'OFTEN' }];
const richItems = [
  { id: 'a01', label: 'Rich skill one' },
  { id: 'a02', label: 'Rich skill two (B only)', columns: ['b'] },
  { id: 'a03', label: 'Rich certification?', columns: ['a'], choice: { options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }], required: false } },
];
const richBase = {
  kind: 'skills_checklist' as const,
  title: 'SYNTHETIC RICH CHECKLIST TEST FORM',
  instructions: 'Please CIRCLE your level of experience (0, 1, or 2)',
  ratingScale: RICH_SCALE,
  ratingColumns: [{ value: 'a', label: 'COL A' }, { value: 'b', label: 'COL B' }],
  textTables: [{ id: 'rich_table', title: 'Rich table', labelHeader: 'Item', valueHeader: 'Detail', rows: [{ id: 'r1', label: 'Row one' }, { id: 'r2', label: 'Row two' }], otherRows: 1, otherLabel: 'Others: Please list', maxLength: 40 }],
  attestation: 'The information I have given is true and accurate to the best of my knowledge.',
  reviewerLine: 'Reviewed by PCS Representative',
};
export const SYNTHETIC_RICH_CHECKLIST_V1: ChecklistContent = { ...richBase, sections: [{ id: 'a', title: 'A. RICH SECTION', items: richItems }] };
export const SYNTHETIC_RICH_CHECKLIST_V2: ChecklistContent = {
  ...richBase, sections: [{ id: 'a', title: 'A. RICH SECTION', items: [...richItems, { id: 'a04', label: 'Rich skill four (v2 only)' }] }],
};
