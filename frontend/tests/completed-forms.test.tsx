import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { labelDocuments } from '@/lib/admin-api';
import { describeAuditEvent } from '@/lib/clinician-workflow';
import { CompletedForms } from '@/app/admin/applications/[applicationId]/ApplicantDocuments';

// Completed PCS forms in the Admin Portal: listed by form name, source
// version and revision, with the secure viewer and download — never a
// storage key.

const completed = {
  id: 41, docType: 'form:fingernail_policy', fileName: 'fingernail_policy-v1-r1-PCS-1.pdf', fileSize: 2048, uploadedAt: '2026-11-30T20:15:00.000Z',
  completedForm: { formId: 'fingernail_policy', title: 'Fingernail Policy', sourceVersion: 1, revision: 1, sourceRevision: '01/18/2023' },
};

describe('completed PCS forms', () => {
  it('are read from the Worker by form, version and revision, labelled with the form name', () => {
    const [doc] = labelDocuments([completed]);
    expect(doc.completedForm).toEqual({ formId: 'fingernail_policy', title: 'Fingernail Policy', category: null, sourceVersion: 1, revision: 1, sourceRevision: '01/18/2023' });
    expect(doc.label).toBe('Fingernail Policy');
  });

  it('a malformed reference is ignored rather than trusted', () => {
    const [doc] = labelDocuments([{ ...completed, completedForm: { formId: 'x', title: 7 } }]);
    expect(doc.completedForm).toBeNull();
    expect(labelDocuments([{ ...completed, completedForm: undefined }])[0].completedForm).toBeNull();
  });

  it('show name, version, revision and completion time (Pacific), with View and Download through the protected routes', () => {
    const html = renderToStaticMarkup(<CompletedForms source={{ kind: 'application', applicationId: 'PCS-1' }} documents={labelDocuments([completed])} />);
    expect(html).toContain('Fingernail Policy');
    expect(html).toContain('Version 1 (PCS revised 01/18/2023) · revision 1 · completed Nov 30, 2026, 12:15 PM PST');
    expect(html).toContain('aria-label="View Fingernail Policy"');
    expect(html).toContain('href="/api/admin/documents/PCS-1/41"');
    expect(html).not.toMatch(/forms\/completed|forms\/sources/);
  });

  it('says so when there are none', () => {
    expect(renderToStaticMarkup(<CompletedForms source={{ kind: 'application', applicationId: 'PCS-1' }} documents={[]} />)).toContain('No completed PCS forms yet.');
  });

  it('the audit history names the form and its version', () => {
    expect(describeAuditEvent('pcs_form_completed', { formId: 'fingernail_policy', sourceVersion: 1, revision: 2 }))
      .toEqual({ title: 'Completed PCS form recorded: Fingernail Policy', details: ['Source version 1, revision 2'] });
    expect(describeAuditEvent('pcs_form_completed', { formId: 'unknown' }).title).toBe('Completed PCS form recorded');
  });
});

describe('missing signed forms', () => {
  it('reads only well-formed entries from the Worker', async () => {
    const { readMissingArtifacts } = await import('@/lib/admin-api');
    expect(readMissingArtifacts([{ key: 'w4', label: 'Signed W-4' }, { key: 1 }, null, 'x', { key: 'i9', label: 'Signed I-9', problem: 'Why' }])).toEqual([{ key: 'w4', label: 'Signed W-4' }, { key: 'i9', label: 'Signed I-9', problem: 'Why' }]);
    expect(readMissingArtifacts(undefined)).toEqual([]);
  });

  it('lists what is missing with a repair action, and shows nothing when complete', async () => {
    const { MissingArtifacts } = await import('@/app/admin/applications/[applicationId]/MissingArtifacts');
    const html = renderToStaticMarkup(<MissingArtifacts applicationId="PCS-1" missing={[{ key: 'pcs_form:fingernail_policy', label: 'Signed Fingernail Policy' }]} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Signed forms missing');
    expect(html).toContain('Signed Fingernail Policy');
    expect(html).toContain('Generate missing forms');
    expect(html).toContain('Clearance waits until they are generated.');
    expect(renderToStaticMarkup(<MissingArtifacts applicationId="PCS-1" missing={[]} />)).toBe('');
  });

  it('shows why a required form can\'t be generated, and offers a historical one as optional — never as a blocker', async () => {
    const { MissingArtifacts } = await import('@/app/admin/applications/[applicationId]/MissingArtifacts');
    const required = renderToStaticMarkup(<MissingArtifacts applicationId="PCS-1" missing={[{ key: 'pcs_form:x', label: 'Signed X (version 1)', problem: 'The source PDF for version 1 of the X is missing from storage.' }]} />);
    expect(required).toContain('The source PDF for version 1 of the X is missing from storage.');
    const historical = renderToStaticMarkup(<MissingArtifacts applicationId="PCS-1" missing={[]} recoverable={[{ key: 'w4', label: 'Signed W-4' }]} />);
    expect(historical).toContain('Not generated at submission');
    expect(historical).toContain("don&#x27;t block clearance");
    expect(historical).toContain('Generate from signed data');
    expect(historical).not.toContain('role="alert"');
  });
});

import { readFormResponses } from '@/lib/admin-api';
import { PcsFormResponses } from '@/app/admin/applications/[applicationId]/PcsFormResponses';

describe('questionnaire and skills checklist answers', () => {
  const checklistDoc = {
    id: 51, docType: 'form:skills_checklist_icu', fileName: 'skills_checklist_icu-v1-r1-PCS-1.pdf', fileSize: 4096, uploadedAt: '2026-11-30T20:15:00.000Z',
    completedForm: { formId: 'skills_checklist_icu', title: 'Critical Care (ICU) Skills Checklist', sourceVersion: 1, revision: 1, sourceRevision: '01/18/2023' },
  };
  const signoffDoc = {
    id: 52, docType: 'form-review:skills_checklist_icu', fileName: 'signoff.pdf', fileSize: 4096, uploadedAt: '2026-12-01T18:00:00.000Z',
    reviewedForm: { formId: 'skills_checklist_icu', title: 'Critical Care (ICU) Skills Checklist', sourceVersion: 1, revision: 1 },
  };
  const responses = readFormResponses([
    { formId: 'skills_checklist_icu', title: 'Critical Care (ICU) Skills Checklist', type: 'SKILLS_CHECKLIST', sourceVersion: 1, signedAt: '2026-11-30T20:15:00Z', signedDate: '2026-11-30', answers: { a01: '3' }, explanations: {} },
    { formId: 'latex_allergy_assessment', title: 'Latex Allergy Assessment', type: 'QUESTIONNAIRE', sourceVersion: 1, signedDate: '2026-11-30', answers: { latex_reaction: 'no', food_reaction: 'yes' }, explanations: {} },
  ]);

  it('are read with the shared content for the version signed; anything malformed is dropped', () => {
    expect(responses.map((r) => r.formId)).toEqual(['skills_checklist_icu', 'latex_allergy_assessment']);
    expect(readFormResponses([{ formId: 'skills_checklist_icu', title: 'x', type: 'SKILLS_CHECKLIST', sourceVersion: 9, answers: {} }])).toEqual([]);
    expect(readFormResponses([{ formId: 'skills_checklist_icu', title: 'x', type: 'SKILLS_CHECKLIST', sourceVersion: 1, answers: { a01: 3 } }])).toEqual([]);
    expect(readFormResponses('nope')).toEqual([]);
  });

  it('show checklist ratings by section with the source\'s labels, questionnaire answers, and offer a signoff of the current revision', () => {
    const [completed] = labelDocuments([checklistDoc]);
    const html = renderToStaticMarkup(<PcsFormResponses applicationId="PCS-1" source={{ kind: 'application', applicationId: 'PCS-1' }} responses={responses} completed={[completed]} reviewed={[]} />);
    expect(html).toContain('A. GENERAL');
    expect(html).toContain('Admit unstable patient');
    expect(html).toContain('3 = VERY CONFIDENT');
    expect(html).toContain('Not rated');
    expect(html).toContain('Have you ever had a reaction or allergy to natural rubber latex products');
    expect(html).toContain('Reviewed by PCS Representative');
    expect(html).toContain('aria-label="Sign off Critical Care (ICU) Skills Checklist"');
    expect(html).toContain('separate signed-off copy of revision 1');
  });

  it('once signed off, the signoff copy is listed (View / Download) and no second signoff is offered', () => {
    const [completed, reviewed] = labelDocuments([checklistDoc, signoffDoc]);
    expect(reviewed.label).toBe('Critical Care (ICU) Skills Checklist (PCS Representative signoff)');
    const html = renderToStaticMarkup(<PcsFormResponses applicationId="PCS-1" source={{ kind: 'application', applicationId: 'PCS-1' }} responses={responses} completed={[completed]} reviewed={[reviewed]} />);
    expect(html).toContain('Signed off copy of revision 1');
    expect(html).toContain('href="/api/admin/documents/PCS-1/52"');
    expect(html).not.toContain('aria-label="Sign off');
    expect(html).not.toMatch(/forms\/(reviewed|completed)/);
  });

  it('the signoff is in the audit history with who and which revision', () => {
    expect(describeAuditEvent('pcs_form_reviewed', { formId: 'skills_checklist_icu', revision: 1, reviewerName: 'Pat Staff' })).toEqual({
      title: 'Signed off by PCS Representative: Critical Care (ICU) Skills Checklist', details: ['Pat Staff', 'Applicant copy revision 1'],
    });
  });
});

describe('specialty checklist answers in Admin (one generic view)', () => {
  it('shows each column of a multi-column row, text-table entries and an in-row choice', () => {
    const [or, rrt, ms] = readFormResponses([
      { formId: 'skills_checklist_or', title: 'Operating Room Skills Checklist', type: 'SKILLS_CHECKLIST', sourceVersion: 1, answers: { 'a01.scrub': '1', 'a01.circulate': '3' }, explanations: {} },
      { formId: 'skills_checklist_rrt', title: 'RRT Skills Checklist', type: 'SKILLS_CHECKLIST', sourceVersion: 1, answers: {}, explanations: { 'ventilators.r1': 'Series 7', 'primary_experience.r3': '4' } },
      { formId: 'skills_checklist_med_surg', title: 'Med-Surg Skills Checklist', type: 'SKILLS_CHECKLIST', sourceVersion: 1, answers: { 'i05:choice': 'yes' }, explanations: {} },
    ]);
    const html = renderToStaticMarkup(<PcsFormResponses applicationId="PCS-1" source={{ kind: 'application', applicationId: 'PCS-1' }} responses={[or, rrt, ms]} completed={[]} reviewed={[]} />);
    expect(html).toMatch(/Caldwell – Luc<span class="text-slate-400"> · (<!-- -->)?SCRUB/);
    expect(html).toMatch(/Caldwell – Luc<span class="text-slate-400"> · (<!-- -->)?CIRCULATE/);
    expect(html).toContain('1 = LIMITED');
    expect(html).toContain('3 = VERY CONFIDENT');
    expect(html).toContain('B. GENERAL SURGERY SCRUB CIRCULATE');
    expect(html).toContain('Experience with the Following Ventilators');
    expect(html).toContain('Series 7');
    expect(html).toContain('Intensive Care Unit');
    expect(html).toContain('3 = EXPERT');
    expect(html).toContain('Medications: Chemotherapy certification?');
    expect(html).toMatch(/— (<!-- -->)?Yes/);
  });
});

describe('completed PCS forms: category and revision history', () => {
  it('show the category, and earlier revisions under their form (not as replaced uploads)', () => {
    const r1 = { id: 70, docType: 'form:skills_checklist_or', fileName: 'or-r1.pdf', fileSize: 1, uploadedAt: '2026-11-30T20:15:00.000Z', supersededAt: '2026-12-02T18:00:00.000Z',
      completedForm: { formId: 'skills_checklist_or', title: 'Operating Room Skills Checklist', category: 'skills_checklist', sourceVersion: 1, revision: 1, sourceRevision: '05/27/15' } };
    const r2 = { ...r1, id: 71, fileName: 'or-r2.pdf', uploadedAt: '2026-12-02T18:00:00.000Z', supersededAt: null, completedForm: { ...r1.completedForm, revision: 2 } };
    const [earlier, current] = labelDocuments([r1, r2]);
    expect(current.completedForm?.category).toBe('skills_checklist');
    const html = renderToStaticMarkup(<CompletedForms source={{ kind: 'application', applicationId: 'PCS-1' }} documents={[current]} earlier={[earlier]} />);
    expect(html).toContain('Skills Checklist · Version 1');
    expect(html).toContain('revision 2');
    expect(html).toMatch(/Earlier revision (<!-- -->)?1/);
    expect(html).toContain('href="/api/admin/documents/PCS-1/70"');
    expect(html).toContain('href="/api/admin/documents/PCS-1/71"');
  });
});

describe('specialty coverage recorded at submission', () => {
  it('is read only when well formed, and is absent (null) for an older submission', async () => {
    const { readSpecialtyCoverage } = await import('@/lib/admin-api');
    expect(readSpecialtyCoverage(undefined)).toBeNull();
    expect(readSpecialtyCoverage([
      { specialty: 'icu', label: 'ICU', status: 'assigned', forms: [{ formId: 'job_description_icu', title: 'ICU Job Description' }], reasonLabel: null },
      { specialty: 'er', label: 'ER', status: 'unavailable', forms: [], reasonLabel: 'Source not yet approved for use' },
      { specialty: 'x', label: 'X', status: 'maybe', forms: [] },
    ])).toEqual([
      { specialty: 'icu', label: 'ICU', status: 'assigned', forms: [{ formId: 'job_description_icu', title: 'ICU Job Description' }], reasonLabel: null },
      { specialty: 'er', label: 'ER', status: 'unavailable', forms: [], reasonLabel: 'Source not yet approved for use' },
    ]);
  });

  it('shows the forms given per specialty and marks an unavailable package as such — never as completed', async () => {
    const { SpecialtyCoverage } = await import('@/app/admin/applications/[applicationId]/SpecialtyCoverage');
    const html = renderToStaticMarkup(<SpecialtyCoverage coverage={[
      { specialty: 'icu', label: 'ICU', status: 'assigned', forms: [{ formId: 'job_description_icu', title: 'ICU Job Description' }, { formId: 'skills_checklist_icu', title: 'ICU Skills Checklist' }], reasonLabel: null },
      { specialty: 'er', label: 'ER', status: 'unavailable', forms: [], reasonLabel: 'Source not yet approved for use' },
    ]} />);
    expect(html).toContain('ICU</span><span class="text-slate-600"> — ICU Job Description, ICU Skills Checklist');
    expect(html).toContain('ER</span><span class="text-amber-700"> — not available: Source not yet approved for use (no forms assigned)');
    expect(renderToStaticMarkup(<SpecialtyCoverage coverage={[]} />)).toBe('');
  });
});
