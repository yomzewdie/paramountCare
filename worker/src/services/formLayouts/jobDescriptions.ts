// Job Description signature blocks (Read + Sign), measured on each source's own rules (the underscore baselines):
// signature and date on the "Employee Signature" / "Date" rules, the printed name on the "Print Name" rule.
// Where a source breaks the block across a page, each value goes on the page its rule is printed on.
import type { FormLayout } from '../formPdf';

export const JOB_DESCRIPTION_LAYOUTS: readonly FormLayout[] = [
  { formId: 'job_description_cna', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 497.8, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.2, y: 497.8, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 457.5, maxWidth: 171.8 },
  ] },
  { formId: 'job_description_med_surg', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 361.4, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 298.2, y: 361.4, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 321.1, maxWidth: 171.8 },
  ] },
  { formId: 'job_description_tele_dou', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 200.2, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 298.2, y: 200.2, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 159.9, maxWidth: 171.8 },
  ] },
  { formId: 'job_description_er', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 321.2, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.0, y: 321.2, maxWidth: 160.7 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 280.9, maxWidth: 171.6 },
  ] },
  { formId: 'job_description_or', sourceVersion: 1, placements: [
    { kind: 'signature', page: 3, x: 45.2, y: 617.0, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 3, x: 334.2, y: 617.0, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 3, x: 46.2, y: 576.8, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_pacu', sourceVersion: 1, placements: [
    { kind: 'signature', page: 4, x: 45.2, y: 159.9, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 4, x: 334.3, y: 159.9, maxWidth: 160.9 },
    { kind: 'text', field: 'applicantName', page: 4, x: 46.2, y: 119.6, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_l_and_d', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 118.9, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.2, y: 118.9, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 78.6, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_nursery_nicu', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 129.8, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.2, y: 129.8, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 89.6, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_picu', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 321.6, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.2, y: 321.6, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 281.3, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_cath_lab', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 65.8, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.2, y: 65.8, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 3, x: 46.2, y: 607.7, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_acute_dialysis', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 238.2, width: 190, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 298.0, y: 238.2, maxWidth: 175.9 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 194.1, maxWidth: 187.8 },
  ] },
  { formId: 'job_description_psychiatric', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 316.0, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.2, y: 316.0, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 275.6, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_gi_lab', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 325.9, width: 190, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 298.2, y: 325.9, maxWidth: 176.2 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 282.0, maxWidth: 188.2 },
  ] },
  { formId: 'job_description_rrt', sourceVersion: 1, placements: [
    { kind: 'signature', page: 3, x: 45.2, y: 280.1, width: 180, height: 22 },
    { kind: 'text', field: 'signedDate', page: 3, x: 334.2, y: 280.1, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 3, x: 46.2, y: 239.7, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_emt', sourceVersion: 1, placements: [
    { kind: 'signature', page: 3, x: 45.2, y: 185.5, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 3, x: 334.2, y: 185.5, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 3, x: 46.2, y: 145.3, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_xray_tech', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 369.6, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.2, y: 369.6, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 329.3, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_cst', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 92.0, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.2, y: 92.0, maxWidth: 161.0 },
    { kind: 'text', field: 'applicantName', page: 3, x: 46.2, y: 630.4, maxWidth: 171.9 },
  ] },
  { formId: 'job_description_anesthesia_tech', sourceVersion: 1, placements: [
    { kind: 'signature', page: 2, x: 45.2, y: 510.4, width: 175, height: 22 },
    { kind: 'text', field: 'signedDate', page: 2, x: 334.3, y: 510.4, maxWidth: 160.9 },
    { kind: 'text', field: 'applicantName', page: 2, x: 46.2, y: 470.1, maxWidth: 171.9 },
  ] },
];

/** Source page counts (every placement must fall on one of them). */
export const JOB_DESCRIPTION_PAGES: Readonly<Record<string, number>> = {"job_description_cna": 2, "job_description_med_surg": 2, "job_description_tele_dou": 2, "job_description_er": 2, "job_description_or": 3, "job_description_pacu": 4, "job_description_l_and_d": 2, "job_description_nursery_nicu": 2, "job_description_picu": 2, "job_description_cath_lab": 3, "job_description_acute_dialysis": 2, "job_description_psychiatric": 2, "job_description_gi_lab": 2, "job_description_rrt": 3, "job_description_emt": 3, "job_description_xray_tech": 2, "job_description_cst": 3, "job_description_anesthesia_tech": 2};
