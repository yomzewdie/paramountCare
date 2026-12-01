# PCS Onboarding Forms Expansion — Source & Architecture Audit (Phase A)

**Scope:** initial onboarding only (annual renewal out of scope). **Baseline:** `platform/mobile-app` @ `2d6ca9c`, working tree only — nothing committed, deployed or migrated.
**Source of truth:** `docs/Forms` (54 PDFs). Note: that folder exists in `~/GitHub/paramountCare` (untracked), **not** in the live repo `~/nursing-onboarding-poc`; it was read from there.

The registry in `packages/shared/src/forms.ts` is the machine-readable version of this audit: every source's sha256, pages, revision, classification, applicability and open gaps. The matrices below are generated from it.

## 1–2. Inventory and deduplication

- **54 PDFs → 48 unique sources** (by sha256). The 6 duplicates are the LVN copies of the RN/NP **Med-Surg, Tele-DOU and ER** Job Descriptions and Skills Checklists — byte-identical, so one registry entry each.
- **No source has AcroForm fields** (except a leftover empty DocuSign signature field in the PACU Job Description). Completed forms are produced by stamping values onto the original pages at measured positions.
- **3 scanned, image-only sources** (no text layer): JCAHO Orientation Handbook (73 pp), COVID-19 Booster Declination, ER Skills Checklist (6 pp, a DocuSign copy).
- **20 sources carry a "Docusign Envelope ID" stamp** (exported from envelopes). The stamp would remain visible on completed forms; clean masters are preferable.
- Composition: 10 general forms (Application, JCAHO Review, JCAHO Handbook, TB, Fingernail, Hep-B/Tdap/Flu, Latex, MMR, Varicella, COVID Booster) + 19 Job Descriptions + 19 Skills Checklists (unique).
- **Expected but missing from `docs/Forms`:** Employment Reference #1/#2, Direct Deposit Authorization, every exam / question bank, Application pages 3–4, PICU checklist, CT Tech JD, SDS and Interventional Radiology JD + checklist. (Candidate copies of References, Direct Deposit and a Critical Care Exam exist in `~/Downloads/PCS Form/…` and `frontend/reference-docs/` — not treated as approved.)

## 3. Classification and source-gap matrices

### Classification matrix (all registry entries)

| Form | Type | Classification | Applies to | Source (pages · PCS revision) | Signature | Existing steps |
|---|---|---|---|---|---|---|
| PCS Employment Application | APPLICATION | 3 Existing — modify | All | 5p · 06/19/17 | Yes | personal_info, employment_application, application_statement, background_auth, health_info_auth, patient_bill_of_rights |
| Orientation Handbook & JCAHO Guidelines Review | READ_SIGN | 3 Existing — modify | All | 1p · 01/17/2023 | Yes | jcaho_review |
| JCAHO Orientation Handbook | HANDBOOK | 4 Read + Sign | All | 73p · no date · scanned | No | — |
| Tuberculosis Screening Questionnaire | QUESTIONNAIRE | 5 Questionnaire | All | 1p · 01/18/2023 | Yes | — |
| Fingernail Policy | READ_SIGN | 4 Read + Sign | All | 1p · 01/18/2023 | Yes | — |
| Hepatitis B, Tdap & Influenza Declination | QUESTIONNAIRE | 3 Existing — modify | All | 1p · no date | Yes | hep_b_declination, tdap_declination, flu_declination |
| Latex Allergy Assessment | QUESTIONNAIRE | 5 Questionnaire | All | 1p · 01/18/2023 | Yes | — |
| Measles, Mumps & Rubella (MMR) Declination | QUESTIONNAIRE | 5 Questionnaire | All | 1p · 01/18/2023 | Yes | — |
| Varicella Vaccine Declination | QUESTIONNAIRE | 9 Source/business gap | All | 1p · 01/18/2023 | Yes | — |
| COVID-19 Booster Declination (2025-2026) | QUESTIONNAIRE | 5 Questionnaire | All | 1p · 2025-2026 · scanned | Yes | — |
| Form I-9 (Section 1) | EXISTING_FEATURE | 1 Existing — reuse | All | — | Yes | i9 |
| Form W-4 | EXISTING_FEATURE | 1 Existing — reuse | All | — | Yes | w4 |
| Direct Deposit Authorization | EXISTING_FEATURE | 2 Existing + official PDF | All | — | Yes | direct_deposit |
| Employment Reference Check #1 | EXISTING_FEATURE | 2 Existing + official PDF | All | — | Yes | employment_ref_1 |
| Employment Reference Check #2 | EXISTING_FEATURE | 2 Existing + official PDF | All | — | Yes | employment_ref_2 |
| Driver's License | EXISTING_FEATURE | 1 Existing — reuse | All | — | No | identity_documents |
| Social Security Card | EXISTING_FEATURE | 1 Existing — reuse | All | — | No | identity_documents |
| Professional License | EXISTING_FEATURE | 1 Existing — reuse | All | — | No | documents |
| CNA Job Description | READ_SIGN | 4 Read + Sign | CNA · cna | 2p · 01/18/2023 · DocuSign stamp | Yes | — |
| CNA Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | CNA · cna | 3p · 04/14/2023 · DocuSign stamp | Yes | — |
| Med-Surg Job Description | READ_SIGN | 4 Read + Sign | RN/NP/LVN · med_surg | 2p · 01/18/2023 · DocuSign stamp | Yes | — |
| Med-Surg Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP/LVN · med_surg | 5p · 01/18/2023 · DocuSign stamp | Yes | — |
| Tele-DOU Job Description | READ_SIGN | 4 Read + Sign | RN/NP/LVN · tele_dou | 2p · 01/18/2023 · DocuSign stamp | Yes | — |
| Tele-DOU Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP/LVN · tele_dou | 3p · 01/18/2023 · DocuSign stamp | Yes | — |
| ER Job Description | READ_SIGN | 4 Read + Sign | RN/NP/LVN · er | 2p · 01/18/2023 · DocuSign stamp | Yes | — |
| ER Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP/LVN · er | 6p · 10/18/2023 · scanned · DocuSign stamp | Yes | — |
| Critical Care (ICU) Job Description | READ_SIGN | 4 Read + Sign | RN/NP · icu | 2p · 01/18/2023 · DocuSign stamp | Yes | — |
| Critical Care (ICU) Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP · icu | 4p · 01/18/2023 · DocuSign stamp | Yes | — |
| Operating Room Job Description | READ_SIGN | 4 Read + Sign | RN/NP · or | 3p · 01/18/2023 · DocuSign stamp | Yes | — |
| Operating Room Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP · or | 4p · 05/27/15 · DocuSign stamp | Yes | — |
| PACU Job Description | READ_SIGN | 4 Read + Sign | RN/NP · pacu | 4p · 01/18/2026 · DocuSign stamp | Yes | — |
| PACU Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP · pacu | 4p · 01/18/2023 · DocuSign stamp | Yes | — |
| L&D / Post-Partum Job Description | READ_SIGN | 4 Read + Sign | RN/NP · l_and_d | 2p · 01/18/2023 · DocuSign stamp | Yes | — |
| L&D / Post-Partum Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP · l_and_d | 3p · 01/18/2023 · DocuSign stamp | Yes | — |
| Nursery / NICU Job Description | READ_SIGN | 4 Read + Sign | RN/NP · nursery_nicu | 2p · 01/18/2023 | Yes | — |
| Nursery / NICU Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP · nursery_nicu | 5p · 01/18/2023 | Yes | — |
| PICU Job Description | READ_SIGN | 4 Read + Sign | RN/NP · picu | 2p · 01/18/2023 | Yes | — |
| Cath Lab Job Description | READ_SIGN | 4 Read + Sign | RN/NP · cath_lab | 3p · 01/18/2023 | Yes | — |
| Cath Lab Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP · cath_lab | 4p · 01/18/2023 | Yes | — |
| Acute Dialysis Job Description | READ_SIGN | 4 Read + Sign | RN/NP · acute_dialysis | 2p · 11/15/2024 | Yes | — |
| Acute Dialysis Skills Checklist | SKILLS_CHECKLIST | 9 Source/business gap | RN/NP · acute_dialysis | 4p · 11/15/2024 | Yes | — |
| Psychiatric Job Description | READ_SIGN | 4 Read + Sign | RN/NP · psychiatric | 2p · 01/18/2023 | Yes | — |
| Psychiatric Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP · psychiatric | 3p · no date | Yes | — |
| GI Lab Job Description | READ_SIGN | 4 Read + Sign | RN/NP · gi_lab | 2p · 01/09/2025 · DocuSign stamp | Yes | — |
| GI Lab Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | RN/NP · gi_lab | 2p · 01/03/25 · DocuSign stamp | Yes | — |
| Respiratory Therapist (RRT) Job Description | READ_SIGN | 4 Read + Sign | Tech · rrt | 3p · 01/18/2023 · DocuSign stamp | Yes | — |
| Respiratory Therapist (RRT) Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | Tech · rrt | 7p · 01/18/2023 · DocuSign stamp | Yes | — |
| EMT Job Description | READ_SIGN | 4 Read + Sign | Tech · emt | 3p · 01/18/2023 | Yes | — |
| EMT Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | Tech · emt | 4p · 01/18/2023 | Yes | — |
| X-Ray Tech Job Description | READ_SIGN | 4 Read + Sign | Tech · xray_tech | 2p · 01/18/2023 | Yes | — |
| X-Ray Tech Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | Tech · xray_tech | 7p · 01/18/2023 | Yes | — |
| CT Tech Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | Tech · ct_tech | 4p · 01/18/2023 | Yes | — |
| OR Tech (CST) Job Description | READ_SIGN | 4 Read + Sign | Tech · cst | 3p · 01/18/2023 | Yes | — |
| OR Tech (CST) Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | Tech · cst | 6p · 07/17/15 | Yes | — |
| Anesthesia Tech Job Description | READ_SIGN | 4 Read + Sign | Tech · anesthesia_tech | 2p · 12/18/2025 | Yes | — |
| Anesthesia Tech Skills Checklist | SKILLS_CHECKLIST | 6 Skills Checklist | Tech · anesthesia_tech | 3p · 12/18/2025 | Yes | — |

### Source-gap matrix (position × specialty; NP = RN)

| Position | Specialty | Job Description | Skills Checklist | Exam | Status |
|---|---|---|---|---|---|
| CNA | cna | ✓ | ✓ | ✗ none in docs/Forms | Ready to build |
| Tech | cst | ✓ | ✓ | ✗ none in docs/Forms | Checklist is "OR Technician II", revision 07/17/15 |
| Tech | anesthesia_tech | ✓ | ✓ | ✗ none in docs/Forms | Ready to build |
| Tech | ct_tech | ✗ missing | ✓ | ✗ none in docs/Forms | JD source missing |
| Tech | xray_tech | ✓ | ✓ | ✗ none in docs/Forms | Ready to build |
| Tech | rrt | ✓ | ✓ | ✗ none in docs/Forms | Rating 3 is "EXPERT" (not "Very Confident") |
| Tech | emt | ✓ | ✓ | ✗ none in docs/Forms | Page footer reads "CT Technician Skills Checklist" (source copy error). |
| LVN | med_surg | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse"; Titled "RN Skills Checklist" |
| LVN | tele_dou | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse"; Titled "RN Skills Checklist" |
| LVN | er | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse"; Scanned DocuSign copy (no text layer): competency rows must be transcribed or a native PDF supplied. |
| RN / NP | med_surg | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse"; Titled "RN Skills Checklist" |
| RN / NP | tele_dou | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse"; Titled "RN Skills Checklist" |
| RN / NP | icu | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse" |
| RN / NP | er | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse"; Scanned DocuSign copy (no text layer): competency rows must be transcribed or a native PDF supplied. |
| RN / NP | or | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse"; Checklist revision 05/27/15 is the oldest in the set |
| RN / NP | pacu | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse" |
| RN / NP | sds | ✗ missing | ✗ missing | ✗ none in docs/Forms | JD source missing; Checklist source missing |
| RN / NP | l_and_d | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse" |
| RN / NP | nursery_nicu | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse" |
| RN / NP | picu | ✓ | ✗ missing | ✗ none in docs/Forms | Checklist source missing; Source names "Registered Nurse" |
| RN / NP | cath_lab | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse" |
| RN / NP | interventional_radiology | ✗ missing | ✗ missing | ✗ none in docs/Forms | JD source missing; Checklist source missing |
| RN / NP | gi_lab | ✓ | ✓ | ✗ none in docs/Forms | Source is a GI Lab TECHNICIAN job description, but the app offers GI Lab only to RN/NP.; Source is a GI Lab TECH checklist, but the app offers GI Lab only to RN/NP. |
| RN / NP | acute_dialysis | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse"; Different model: self rating plus evaluator Definition (N/P/E), Method (D/C/V/WE) and evaluator Date & Signature columns |
| RN / NP | psychiatric | ✓ | ✓ | ✗ none in docs/Forms | Source names "Registered Nurse"; No revision date on the checklist. |

## 4. Existing features

| Existing feature | Current Admin artifact | Official PCS PDF required? | PDF generation gap |
|---|---|---|---|
| Structured Application (personal info, applicant details, statement, background, health info, Bill of Rights) | Answers in the submitted snapshot; no PDF | Yes — `Application (pdf).pdf` | Missing: map answers onto the official PDF + signatures. Source pages 3–4 missing; in-app wording is paraphrased (see §6). |
| Employment References #1/#2 | Structured data only | Yes (Reference Check forms) | Source not in `docs/Forms`; employer section needs an Admin workflow (§8). |
| I-9 | **Generated official PDF** (viewer + Download Original) | Already the federal form | None — reuse as-is. |
| W-4 | **Generated official PDF** (viewer + Download Original) | Already the federal form | None — reuse as-is. |
| Direct Deposit | Data + voided-check upload (viewable) | Likely (signed authorization) | Source not in `docs/Forms`; candidate is a Wells Fargo BPS template (§9). |
| Driver's License / Social Security Card | The uploads (viewer, review, correction) | No — the upload is the artifact | None. No wrapper PDF, no typed SSN. |
| Professional License (applicant upload + Admin Verified License) | Uploads (viewer; Verified License replace/remove/audit) | No | None. |
| Exams (Age Specific, specialty exams) | **Not implemented** — original-scope work (see §14) | Unknown | — |
| Secure uploads, signatures, document review, Needs Correction, targeted corrections, clearance, audit history | Implemented | n/a | Reused by the foundation. |

## 5. Admin PDF artifact status
I-9 and W-4: generated, immutable per application, viewable/downloadable. Uploads (identity, license, CPR, voided check, vaccine proofs): viewable/downloadable. **No other official PCS PDF exists today.** The foundation adds a "Completed PCS forms" section that lists any completed form by name, source version, revision and date.

## 6. Official PCS PDF integration gaps (cross-cutting)
- **In-app acknowledgement and declination wording is paraphrased, not PCS source wording** — Applicant Statement, Background & Drug Authorization, Health Information Authorization, Patient Bill of Rights, Hep-B/Tdap/Flu declinations and the JCAHO review. A signature given against paraphrased text must not be stamped onto the official PDF. These steps should show the official PDF pages (or verbatim text) and be re-signed against them.
- The Application source is revision 06/19/17 with pages 3–4 missing, while the Reference form is from revision 01/17/23. PCS should supply one current, complete Application package.

## 7. Application mapping (`Application (pdf).pdf`, rev 06/19/17) — not yet applied

| PCS Application field | Current app source | Status | Action |
|---|---|---|---|
| Date | Submission date | Generated | Stamp |
| Last / First / Middle Initial | personalInfo.lastName/firstName/middleInitial | Already collected | Stamp |
| Street / City / State / Zip | personalInfo.address (+aptNumber)/city/state/zip | Already collected | Stamp (apt appended) |
| Cell Phone / Email | personalInfo.phone / email | Already collected | Stamp |
| Over 18? | personalInfo.dateOfBirth (18+ enforced) | Generated | Stamp YES |
| Emergency Contact / Phone | employmentApplication.emergencyContactName/Phone | Already collected | Stamp (relationship not on PDF) |
| Position Sought / Specialty | positionApplied / specialtyPreference (multi) | Collected under different label | Stamp labels joined |
| Assignment Desired: Per Diem / Travel | employmentType | Already collected | Check boxes |
| Preferred Shifts: AM / Mid / PM | shiftPreference | Already collected | Check boxes |
| How did you learn about our company? | — | **Missing** | Needs PCS decision |
| License limited/suspended/revoked/relinquished + when + state | hasLicenseRevocation, licenseRevocationDate, licenseRevocationJurisdiction | Already collected | Stamp |
| Convicted of a felony + when + reason | hasConviction + convictionDetails | Collected under different label (any conviction; no separate "when") | Needs PCS decision |
| p2 Applicant's Signature / Date | application_statement | Collected — **wording differs** | Re-sign against source wording |
| p5 Background & Drug: Signature, Date, Print Full Name, Other Names Used | background_auth; personalInfo.otherLastNames | Collected — wording differs | Re-sign; stamp names. "By:" line purpose unknown → PCS |
| p6 Health Info: (1) who may disclose, (3) what information, (7) expiration | — | **Missing** | Needs PCS decision |
| p6 Signature / Date / Full Name | health_info_auth | Collected — wording differs | Re-sign |
| p7 Patient Bill of Rights Signature / Date | patient_bill_of_rights | Collected — wording differs | Re-sign |
| Pages 3–4 | — | **Missing source** | PCS to supply |
| (App only) authorization to work, license type/number/state/expiration, years of experience, primary clinical specialty, license discipline, under investigation, available start date, DOB | employmentApplication | Not on the PDF | Keep in app; not stamped |

Legacy manual employment-history screens are **not** restored; the resume covers work history.

## 8. Reference mapping (source not in `docs/Forms`; mapped from `frontend/reference-docs/Employment Reference #1 (blank).pdf`)

| PCS Reference field | Current mobile data | Admin data needed | PDF placement |
|---|---|---|---|
| Applicant's Name | personalInfo | — | Header |
| Position Held, Dates of Employment From/To, City, State | Not collected (legacy fields, resume-first) | — | **Gap: PCS decision** |
| Current/Former Employer | employerName | — | Header |
| Supervisor's Name / Tel No. | supervisorName / supervisorPhone | — | Header |
| Permission to release + Applicant Signature/Date | permissionGranted (checkbox, no signature) | — | Needs signature capture |
| Eligible for rehire Y/N | — | **New Admin field** | Employer section |
| 6 ratings (Excellent/Above Avg/Average) + Comments | — | **New Admin fields** | Employer section |
| Employer's Signature / Title / Date | — | **New Admin/employer workflow** | Employer section |
| Note to Staffer — verbal verification | — | **New Admin field** | Footer |

Recommendation: the applicant half (with a real signature) is buildable now; the employer half needs a recruiter "reference verification" workflow — **not implemented; needs approval**.

## 9. Direct Deposit mapping (source not in `docs/Forms`; candidate: OnboardingFlow p17, Wells Fargo BPS-OP-CDDA-041709)
Employee Last/First/MI ← personalInfo; Employee ID — not collected (PCS); Company Name/Number — fixed PCS values (PCS to confirm); primary + additional bank (name, type, routing, account, % or $) ← directDepositData; Signature/Date ← existing; voided check ← existing required upload. **Engineering is straightforward once PCS supplies the approved source.**

## 10–13. I-9, W-4, Identity Documents, Professional License
- **I-9:** keep; generated PDF is canonical. No change.
- **W-4:** keep; generated PDF is canonical. No change.
- **Driver's License / Social Security Card:** keep; uploads are the artifact; terminology "Social Security Card"; no typed SSN; no wrapper PDF.
- **Professional License:** keep; applicant upload + Admin Verified License. No second workflow.

## 14. Age Specific / exams
- **Exams are original-scope work that has not been implemented yet — including the Age Specific Exam.** No exam (questions, scoring, attempts, results) exists anywhere in the mobile app, Worker or Admin Portal.
- What exists instead, and is easily mistaken for an exam: the step labelled **"Safety & Education Exam"** (`safety_acknowledgements`) is a set of topic acknowledgements plus an attestation — no questions, no scoring; the optional `safety_exam` step is a placeholder with no screen; the `exam_submissions` table is never written.
- **No exam material is in `docs/Forms`.** A Critical Care Exam + Answer Sheet exist only in `~/Downloads/PCS Form/Speciality Packages/ICU Package/`; `frontend/reference-docs/Safety Answer Sheet.pdf` exists in the repo.
- Classification: all exam work is **original-scope**; blocked on approved question banks per specialty.

## 15–19. Forms by type
- **Read + Sign:** Fingernail Policy (proven end to end at the PDF level), JCAHO Guidelines Review (replaces the paraphrased `jcaho_review`), 19 Job Descriptions.
- **Questionnaires:** TB Questionnaire, Latex Allergy, MMR, Varicella, COVID-19 Booster, Hep-B/Tdap/Flu.
- **Skills Checklists:** 19 sources; 16 share the 0–3 model (0 Theory Only · 1 Limited · 2 Confident · 3 Very Confident); RRT uses "3 = EXPERT" + free-text items; Acute Dialysis is an evaluator-validated competency record; ER is scanned. Each ends with an applicant attestation + signature/date **and "Reviewed by PCS Representative / Date"**.
- **Job Descriptions:** read + acknowledge + sign; position line is printed on each source.
- **External / downloadable:** none in `docs/Forms` (no physical, physician or color-vision forms).

## 20. JCAHO approach
Handbook (73 scanned pages): secure in-app viewing only, no fields. Guidelines Review (1 page): Read + Sign, completed PDF — replacing today's invented `jcaho_review` text.

## 21. Declinations
- Hep-B / Tdap / Flu are **one combined source page** with three separately signed sections. Separate PDFs would require splitting medical/legal wording — **not done; PCS must supply separate approved sources** or approve stamping only the chosen sections on the combined page.
- MMR and Varicella have no decline/proof choice; Varicella wording is self-contradictory (declines the vaccine yet states prior infection/immunity).
- COVID-19 Booster is season-specific (2025–2026) and scanned.

## 22–24. Registry, storage/versioning, signed-PDF generation (implemented)
- **Registry** (`packages/shared/src/forms.ts`): 56 entries (48 sources + 8 existing features) — id, title, category, type, classification, source {file, duplicates, version, PCS revision, sha256, pages, textLayer, docusignStamped}, appliesTo {positions, specialties}, requirement, signature, existing steps, inputs, admin-only fields, gaps. Not a form builder.
- **Sources:** private bucket, `forms/sources/<formId>/v<version>.pdf`; served only after the bytes match the registry's sha256 — a file replaced in place under an existing version is refused. A new PCS revision = a new version. `scripts/verify-form-sources.mjs` checks a folder against the registry and prints (never runs) the upload commands.
- **Completed forms:** `forms/completed/<applicationId>/<formId>/v<version>/r<revision>.pdf`, written once (an existing object is never overwritten); recorded in `application_documents` with `doc_type = form:<id>`; audit event `pcs_form_completed`. A correction is the next revision; the earlier stays on record.
- **Generation:** `worker/src/services/formPdf.ts` stamps values, typed or drawn signatures and check marks onto the original pages, plus a certification line (signer, time, form, source version, fingerprint). Per-version layouts in `formLayouts.ts` (Fingernail Policy v1 measured and verified visually).

## 25–26. Admin experience and review
- Application detail now shows **Completed PCS forms**: name, version (+ PCS revision date), revision, completion time (Pacific), View (secure viewer) and Download. No storage keys in any response. `GET /api/admin/forms` exposes the registry to staff.
- Review: reuse `document_reviews` keyed `form:<id>` when PCS wants it. Recommended: no review for simple acknowledgements; review for Skills Checklists (their "Reviewed by PCS Representative" line) and questionnaires with positive answers (TB, Latex) — **PCS decision**.

## 27–28. Package assignment and multi-specialty
- **Decided (Dec 2026): every selected specialty.** General forms once + one package per active specialty, driven by `positionApplied` + the active `specialtyPreference` (the PCS application's "Position Sought / Specialty"). `primaryClinicalSpecialty` (where the applicant has experience) and employment/shift preferences never assign forms. A CNA always gets the CNA package.
- `specialtyPackageCoverage` decides per specialty: a package is given **whole** (Job Description + Skills Checklist) only when both have a source, neither is held for the position, both are live and both are active; otherwise it is **unavailable** with a reason (`missing_source`, `not_approved_for_position`, `not_live`, `not_active`) — never given in part, never marked complete.
- **UAT behaviour:** an unavailable package does not stop onboarding; the applicant sees one informational line, completes what is available and continues. The coverage is frozen in the submission record (`submissionRecord.specialtyCoverage`) and shown in Admin. Production may need the stricter rule — see `docs/PCS_FORMS_UAT_RELEASE.md` → "Specialty packages: UAT vs production".

## 29. Missing source materials
See the source-gap matrix; plus References, Direct Deposit, Application pp. 3–4, all exams, and clean (non-DocuSign) masters.

## 30. Migration
**None needed for this foundation or for the planned forms**: answers in session form data, completed PDFs in `application_documents` (`doc_type`, `superseded_at`), review in `document_reviews`. A table would only be needed for assignments made after submission (e.g. renewal) — out of scope.

## 31. Existing / in-progress compatibility
Nothing is assigned to any packet yet, so no applicant is affected. Recommended rule when forms go live: add new steps as `addedLater` (the Identity Documents rule) — submitted/cleared applications are never held to them; in-progress applicants complete them before submitting.

## 32. Security
Tested: only assigned forms are listed/served; unassigned, unknown, traversal-style ids and features without a source → 404; another applicant's session → 404; anonymous → 401; an admin token on applicant routes → 403; registry is staff-only (401/403); no storage keys in any response; sources integrity-checked; completed forms write-once and only recognized by exact key under their own application; another application's document id → 404.

## 36. Business decisions needed
1. ~~Multi-specialty package rule~~ — decided: all selected packages. Open: whether an unavailable package should block submission in production.
2. Supply: References #1/#2, Direct Deposit, Application pp. 3–4, exams/answer keys, PICU checklist, CT Tech JD, SDS + Interventional Radiology packages; clean masters without DocuSign stamps; a text (non-scanned) ER checklist.
3. LVN and NP sign forms that say "Registered Nurse" — acceptable, or LVN/NP versions?
4. GI Lab: source is a Technician package; app offers GI Lab to RN/NP.
5. Re-signing the Application sections, acknowledgements and declinations against the official wording (replacing paraphrased text).
6. Hep-B/Tdap/Flu: separate approved sources, or stamp chosen sections of the combined page.
7. MMR/Varicella applicability and Varicella wording; COVID booster season handling.
8. TB questionnaire's two questions without Yes/No.
9. Application fields: "How did you learn…", felony vs any conviction, Health-Information list items, "By:" line.
10. Reference employer section: build a recruiter verification workflow?
11. Which forms need Admin review; Acute Dialysis evaluator model; RRT "Expert" wording.

## 37. Recommended next step (Phase B)
With decisions 1, 5 and 6 answered: bring **Fingernail Policy** online end to end (mobile viewer + sign → submission-time generation via the I-9/W-4 preflight/persist/repair pattern → Admin), then **TB Questionnaire**, then **one Skills Checklist** (ICU — text source, standard 0–3 model) using one generic, data-driven engine.

---

## Phase B status — Fingernail Policy (implemented, not deployed)

- **Live forms:** only the Fingernail Policy (`live: true` in the registry, with its acknowledgement copied verbatim from the source). Every other form stays catalogued and is never shown to applicants.
- **Applicant flow:** one **PCS Forms** step (packet step `pcs_forms`, in Authorizations & Acknowledgements) lists every live assigned form with its status; each opens the original PDF in-app (Worker viewer page + self-hosted pdf.js), then the exact acknowledgement, a typed signature and the date. Signing is offered only once the viewer reports the current source version fully displayed.
- **Server:** `PUT /api/sessions/:id/forms/:formId/signature` records source version + sha256, server time and the applicant's own date; the step state and the signatures are server-owned. Submission requires every required live form signed on its current version; the signed PDF is rendered in the submission preflight and stored write-once as revision 1 (repair on retry).
- **Admin:** Completed PCS forms → name, version, revision, completion date (Pacific), View, Download.
- **Activation:** server-controlled per environment — `PCS_FORMS_ENABLED` (off unless `"true"`; committed `"false"`) and optional `PCS_FORMS_ACTIVE_FORMS`. Off: no step, nothing required or generated, every app build works, nothing stored is removed. See `docs/FORMS_SOURCE_MANAGEMENT.md` for the rollout order and for introducing a new source version.
- **Missing signed PDFs:** shown in Admin (*Signed forms missing*), block clearance, and are repaired by **Generate missing forms** (same write-once repair as an applicant retry; covers I-9/W-4 too).
- **Exams:** unchanged — original scope, not implemented (§14).
- **Submitted applications** carry a frozen record of the signed PDFs they require (`submissionRecord` in the snapshot); recovery always uses it, on the exact source version signed (registry `previousSources` keep earlier versions). Historical applications get no new clearance blocker. Details: `docs/FORMS_SOURCE_MANAGEMENT.md`.

### Viewer device checklist (iOS and Android, dev build)

1. Open the form: spinner, then the page; Sign stays disabled until it has fully loaded.
2. Pinch-zoom and scroll inside the viewer, then keep scrolling the screen below it.
3. Airplane mode → error with Try again; reconnect → Try again loads it.
4. Expired sign-in (about an hour idle) → Try again renews it and loads.
5. Sign → back to the list shows Signed → force-quit and reopen → still signed.
6. With PCS Forms off: no PCS Forms step; submission works.
7. iOS Lockdown Mode: the form still renders (no-WebAssembly decoders).
8. VoiceOver / TalkBack: page labels, checkbox, name field and Sign button are announced (the PDF's own text is not — known limitation).
9. Optional stress: temporarily allow the 73-page JCAHO Handbook and scroll it end to end.

## Phase C status — PCS forms (implemented, not deployed)

**Live in the registry** (still behind `PCS_FORMS_ENABLED`; packages also behind `PCS_FORMS_SPECIALTY_ENABLED`, both committed `"false"`):

| Form | Type | Notes |
|---|---|---|
| JCAHO Orientation Handbook (73 pp.) | HANDBOOK | Viewer only, nothing to sign. Viewing is not recorded as reading. |
| Orientation Handbook & Annual JCAHO Guidelines Review | READ_SIGN | Exact acknowledgement; signature, date, printed name stamped. Replaces the in-app `jcaho_review` step while active (no double acknowledgement); links to the handbook. |
| Latex Allergy Assessment | QUESTIONNAIRE | Two Yes/No questions, exact wording; name, checks, signature, date stamped. |
| Critical Care (ICU) Job Description | READ_SIGN (package) | Existing Read + Sign; page 2 signature, date, print name. |
| Critical Care (ICU) Skills Checklist | SKILLS_CHECKLIST (package) | 7 sections, 97 skills, source scale 0–3; circled ratings; PCS Representative line by staff signoff. |
| Annual TB Questionnaire | QUESTIONNAIRE | **Not live.** Content and layout for the unambiguous parts only. |

**Outstanding PCS decisions (on hold):**
- TB: symptom 8 is followed by "If yes, please describe:" — does it apply to Shortness of Breath only, or to any of symptoms 1–8?
- TB: "Have you cared for, or lived with, anyone diagnosed with active TB disease in the past year?" has no Yes/No blanks (only a describe line). Should it be a Yes/No question?
- TB: "Have you worked or volunteered in a setting where TB may be more common…" has no Yes/No blanks and no follow-up line. Yes/No? Follow-up?
- ICU Job Description and ICU Skills Checklist sources carry a "Docusign Envelope ID" stamp (preserved as-is); PCS should supply clean originals.
- ICU Skills Checklist source spellings ("Asses for Edema", "MEDICATOINS", "hemodylaysis") are preserved exactly; correcting them is a new source version.
- Multiple-specialty assignment (packages stay off until decided).
- Whether a staff signoff should ever be required for clearance (today: never).

### Additional device checks (questionnaire / checklist build)

10. Latex: no answer preselected; Sign shows what's missing; sign → Signed.
11. ICU checklist: sections expand one at a time with "n of m"; rate a few, leave the screen, force-quit → reopen: ratings restored ("Your answers are saved").
12. Airplane mode while rating → "couldn't be saved" message; reconnect → next change saves.
13. Guidelines Review → "Open the JCAHO Orientation Handbook" → back → sign.
14. Post-submission correction on the checklist (Admin → Needs correction) → Home shows it → Open the form → re-sign → Admin shows revision 2 and the review Pending.
15. Large text (iOS Dynamic Type / Android font scale): rating chips wrap without clipping.

## Phase D status — specialty packages (implemented, not deployed)

Both switches stay off (`PCS_FORMS_ENABLED`, `PCS_FORMS_SPECIALTY_ENABLED` = `"false"`). "Eligible" means the package is complete, live in the registry and approved for that position — it would be assigned only once both switches are on in an environment.

| Position | Specialty | Job Description | Skills Checklist | Implementation status | Activation eligibility | Source / business gap |
|---|---|---|---|---|---|---|
| CNA | CNA | Implemented | Implemented — 69 skills | Implemented and tested; PDFs rendered and inspected; awaiting device testing | Eligible | DocuSign stamp on checklist (kept) |
| RN | ICU | Implemented | Implemented — 97 skills | Implemented and tested (Phase C); awaiting device testing | Eligible | DocuSign stamps (kept) |
| RN | Med-Surg | Implemented | Implemented — 109 skills + 1 optional Yes/No | Implemented and tested; awaiting device testing | Eligible | Chemotherapy-certification Yes/No captured as optional (PCS to confirm); letters skip G |
| RN | Tele-DOU | Implemented | Implemented — 70 skills | Implemented and tested; awaiting device testing | Eligible | — |
| RN | OR | Implemented | Implemented — 90 skills, 164 ratings (Scrub / Circulate) | Implemented and tested; awaiting device testing | Eligible (recommend PCS confirm the 05/27/15 revision is current) | Titles print "SCRUB CIRCULATE"; old address |
| RN | PACU | Implemented | Implemented — 88 skills | Implemented and tested; awaiting device testing | Eligible | Letters skip E; "Marsk"; JD has an empty DocuSign field |
| RN | L&D / Post-Partum | Implemented | Implemented — 59 skills | Implemented and tested; awaiting device testing | Eligible | "IMMEDATE"; a rated "Knowledge and administration of:" heading |
| RN | Nursery / NICU | Implemented | Implemented — 106 skills | Implemented and tested; awaiting device testing | Eligible | — |
| RN | Cath Lab | Implemented | Implemented — 93 skills | Implemented and tested; awaiting device testing | Eligible | "VERY CONFIDENTT"; 3 rows with no rating cells |
| RN | Psychiatric | Implemented | Implemented — 52 skills | Implemented and tested; awaiting device testing | Eligible | "Valium" row with no cells; rated "H." heading; no revision date |
| RN | ER | Prepared (inactive) | Not implemented | Incomplete source package | Not eligible | Checklist is a scanned copy with no text layer |
| RN | PICU | Prepared (inactive) | — | Missing source | Not eligible | No PICU checklist |
| RN | Acute Dialysis | Prepared (inactive) | Not implemented | Available source but business decision required | Not eligible | Evaluator-completed competency record, not a self-assessment |
| RN | GI Lab | Prepared (inactive) | Not implemented | Available source but business decision required | Not eligible | Sources are GI Lab Technician forms; app offers GI Lab to RN/NP |
| RN | SDS | — | — | Missing source | Not eligible | No sources |
| RN | Interventional Radiology | — | — | Missing source | Not eligible | No sources |
| NP | every RN/NP specialty | Held | Held | Available source but business decision required | Not eligible | Sources name "Registered Nurse" |
| LVN | Med-Surg, Tele-DOU, ER | Held | Held | Available source but business decision required | Not eligible | LVN copies are byte-identical RN forms |
| Tech | RRT | Implemented | Implemented — 157 skills + 2 optional text tables | Implemented and tested; awaiting device testing | Eligible | Text tables optional (PCS to confirm); rated headings "Administration of:", "Familiar with the Effects of:" |
| Tech | X-Ray Tech | Implemented | Implemented — 160 skills | Implemented and tested; awaiting device testing | Eligible | JD prints "X-RayTechnician"; "Flouroscope", "Masenteric", "Brain Scam" |
| Tech | Anesthesia Tech | Implemented | Implemented — 52 skills | Implemented and tested; awaiting device testing | Eligible | — |
| Tech | CST | Prepared (inactive) | Prepared — 212 skills (inactive) | Available source but business decision required | Not eligible | "If no PEDIATRICS Experience, skip to EQUIPMENT section" (skip logic); 07/17/15 "OR Technician II"; "List Types:" free text |
| Tech | CT Tech | — | Prepared — 86 skills (inactive) | Missing source | Not eligible | No CT Tech JD; 6 rows with no cells |
| Tech | EMT | Prepared (inactive) | Not implemented | Missing source | Not eligible | Checklist file is the CT Technician checklist with an EMT title |

Source wording is preserved exactly everywhere (spellings, headings, labels); each item above is also recorded on the form's registry entry (`gaps`).

## Consolidated outstanding PCS decisions

One table for PCS feedback. Nothing here has been resolved by inventing legal, medical or business wording. **Exams remain outstanding original-scope work. Annual renewal remains deferred and out of scope.**

Type key — **SW**: software implementation gap · **MS**: missing source content · **IS**: incorrect source content · **BD**: business decision · **FI**: optional future improvement.

| # | Type | Area | Source or business issue | Required PCS action | Implementation status | Activation impact |
|---|---|---|---|---|---|---|
| 1 | BD | Specialty assignment | An applicant may select several specialties | **Decided Dec 2026: all selected packages.** Still open: whether an unavailable package must block submission in production | Every available package assigned; unavailable ones reported (UAT: non-blocking), frozen in the submission record and shown in Admin | Multi-specialty applicants can submit; unavailable packages are listed, not completed |
| 2 | BD | NP | NP forms are the RN sources ("Registered Nurse") | Approve RN wording for NP, or supply NP versions | Held for NP (`activationHeldFor`) | NP packages never assigned |
| 3 | BD | LVN | LVN Med-Surg/Tele-DOU/ER files are byte-identical RN forms | Approve, or supply LVN versions | Held for LVN | LVN packages never assigned |
| 4 | IS | ER | ER Skills Checklist is a scanned DocuSign copy (no text layer) | Supply the native (text) PDF | JD prepared; checklist not implemented | ER package unavailable |
| 5 | MS | PICU | No PICU Skills Checklist | Supply it | JD prepared | PICU package unavailable |
| 6 | MS | CT Tech | No CT Tech Job Description | Supply it | Checklist prepared (86 skills) | CT Tech package unavailable |
| 7 | IS | EMT | "EMT Skills Checklist" is the CT Technician checklist (CT rows, 7 unlabelled rows, CT footer/attestation) | Supply the EMT checklist | JD prepared; checklist not implemented | EMT package unavailable |
| 8 | BD | CST | Rated row "If no PEDIATRICS Experience, skip to EQUIPMENT section" — conditional logic | Decide whether pediatric sections are optional and how | Checklist prepared (212 skills), inactive | CST package unavailable |
| 9 | BD | CST | "List Types:" free-text prompts with no field; 07/17/15 "OR Technician II" revision, old address | Confirm current form; whether to capture list types | Not captured | (with #8) |
| 10 | MS | SDS | No SDS sources | Supply JD + checklist | — | Unavailable |
| 11 | MS | Interventional Radiology | No sources | Supply JD + checklist | — | Unavailable |
| 12 | BD | GI Lab | Sources are GI Lab **Technician** forms; app offers GI Lab to RN/NP | Decide position applicability / supply RN forms | JD prepared | Unavailable |
| 13 | BD | Acute Dialysis | Checklist is an evaluator-completed competency record (Definition / Method / evaluator date & signature) | Define the evaluator workflow | Not implemented | Unavailable |
| 14 | IS | CT Tech | 6 rows with no rating boxes; a rated "Other:" with nowhere to name it | Correct the source | Rows not asked | (with #6) |
| 15 | IS | Cath Lab | 3 rows with no rating boxes; label "VERY CONFIDENTT" | Correct the source | Rows not asked; label preserved | Eligible as is |
| 16 | IS | Psychiatric | "Valium" row with no boxes; rated "H." heading; lower-case "i." section; no revision date; spellings | Correct the source | Preserved; unratable rows not asked | Eligible as is |
| 17 | BD | Med-Surg | "Chemotherapy certification? Yes No" inside a rated row | Confirm optional, or make required | Captured as optional choice | Eligible (optional) |
| 18 | BD | RRT | Ventilator / "Experience is Primary In" tables — required? | Confirm optional | Optional text tables | Eligible (optional) |
| 19 | IS | Spelling / terminology | e.g. "Asses for Edema", "MEDICATOINS", "hemodylaysis" (ICU); "Marsk" (PACU); "IMMEDATE" (L&D); "Flouroscope", "Masenteric", "Brain Scam" (X-Ray); "X-RayTechnician" (X-Ray JD); "OPHTHAMOLOGY", "Blephoroplasty", "Steriotactic" (CST); "addictives", "antdepressants", "Alzheimeris" (Psych); section letters skipped (Med-Surg G, PACU E); OR titles print "SCRUB CIRCULATE" | Correct in a new source revision if desired | Preserved exactly | None (a correction is a new version) |
| 20 | IS | DocuSign stamps | "Docusign Envelope ID" stamps on several JDs/checklists; empty DocuSign field in PACU JD | Supply clean originals | Preserved | None |
| 21 | BD | TB Questionnaire | Symptom 8 "If yes, please describe" scope; two questions without Yes/No blanks | Clarify the three items | Content/layout for unambiguous parts; **inactive** | TB stays inactive |
| 22 | MS | Application | Application pages 3 and 4 not in the source set | Supply them | Not implemented (on hold) | — |
| 23 | MS | Employment References | No approved reference PDFs | Supply approved forms | Existing in-app references only | — |
| 24 | MS | Direct Deposit | No approved authorization PDF | Supply it | Existing in-app step only | — |
| 25 | MS/BD | Declinations | Separate Hep-B / Tdap / Flu declinations; combined source exists | Approve which declination documents apply | On hold; existing in-app acknowledgements | — |
| 26 | BD | Hep-B / MMR / Varicella | Applicability (global vs facility, e.g. VPH titers) | Decide | Not applied globally | — |
| 27 | IS | Varicella | Declination wording | Confirm wording | On hold | — |
| 28 | BD | COVID booster | Wording and seasons (source is "2025-2026") | Confirm season handling | On hold | — |
| 29 | BD | PCS Representative signoff | Should signoff or checklist review ever be required for clearance? | Decide policy | Optional; never blocks clearance | None today |
| 30 | MS | Exams | No question banks / answer keys (Age Specific, specialty exams) | Supply banks and keys | Not implemented (original scope) | — |
| 31 | FI | Viewer accessibility | Screen readers announce page labels, not the PDF's own text | Optional: add pdf.js text layer | Known limitation | None |
