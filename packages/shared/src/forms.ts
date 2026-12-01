// ── PCS Onboarding Form Registry ─────────────────────────────────────────────
//
// Every Paramount Care source form for INITIAL onboarding (docs/Forms), and
// every existing onboarding feature that already produces its own artifact,
// as data: what it is, which source PDF version it is, who it applies to, and
// what it needs from the applicant. One registry drives assignment (which
// forms an applicant gets), secure source access (only assigned forms are
// served), versioning (a source is pinned by version AND sha256, so a
// historical completed form can never be re-based on a changed template) and
// the Admin record of completed forms.
//
// It is deliberately not a form builder: field placements and checklist rows
// for each form are added (and tested) as each form is brought online.
// Annual renewal is out of scope: forms titled "Annual" are completed once,
// at initial onboarding.
//
// Generated from the files themselves (hash, pages, revision, text layer);
// classifications and gaps are from the forms audit (docs/FORMS_EXPANSION_AUDIT.md).

import { POSITION_OPTIONS, SPECIALTY_OPTIONS, activeSpecialtySelections, normalizeEmploymentApplication } from './employmentApplication';
import { formContent, validateFormAnswers } from './formContent';

export type OnboardingFormType =
  | 'APPLICATION' | 'READ_SIGN' | 'QUESTIONNAIRE' | 'SKILLS_CHECKLIST' | 'HANDBOOK' | 'EXTERNAL_UPLOAD' | 'EXISTING_FEATURE';

/** The audit classification (1-9). */
export type OnboardingFormClassification =
  | 'existing_reuse'          // 1 — existing feature, reuse as-is
  | 'existing_official_pdf'   // 2 — existing feature + official PCS PDF integration
  | 'existing_modify'         // 3 — existing feature requiring modification
  | 'read_sign'               // 4 — new read + sign form
  | 'questionnaire'           // 5 — new questionnaire / simple input form
  | 'skills_checklist'        // 6 — new skills checklist
  | 'external_upload'         // 7 — external / downloadable form
  | 'exam'                    // 8 — original-scope exam work
  | 'source_gap';             // 9 — source / business gap

export type OnboardingFormCategory = 'general' | 'existing' | 'job_description' | 'skills_checklist';

/** required: everyone it applies to; conditional: only on a choice (e.g. declining a vaccine); read_only: viewed, acknowledged elsewhere. */
export type OnboardingFormRequirement = 'required' | 'conditional' | 'optional' | 'read_only';

export interface OnboardingFormSource {
  /** The canonical file under docs/Forms. */
  file: string;
  /** Byte-identical copies elsewhere in docs/Forms (one implementation). */
  duplicates: string[];
  /** Our version of this source: a new PCS revision is a NEW version, never a replacement. */
  version: number;
  /** PCS's own "Revised" date printed on the form, when it has one. */
  revision: string | null;
  sha256: string;
  pages: number;
  bytes: number;
  /** False for a scanned, image-only PDF (nothing can be extracted from it). */
  textLayer: boolean;
  /** The file was exported from a DocuSign envelope and carries its "Envelope ID" stamp. */
  docusignStamped: boolean;
}

export interface OnboardingFormDefinition {
  id: string;
  title: string;
  category: OnboardingFormCategory;
  type: OnboardingFormType;
  classification: OnboardingFormClassification;
  /** The CURRENT source version. Null for an existing feature with no source in docs/Forms. */
  source: OnboardingFormSource | null;
  /**
   * Earlier versions, kept for good: an applicant who signed one of them must
   * still be able to get exactly that signed copy regenerated (recovery uses
   * the version recorded with the signature, never the current one). Never
   * remove an entry once anyone may have signed it.
   */
  previousSources?: OnboardingFormSource[];
  appliesTo: { positions: 'all' | string[]; specialties?: string[] };
  requirement: OnboardingFormRequirement;
  signatureRequired: boolean;
  /** Existing packet steps that already collect (part of) this form. */
  existingSteps: string[];
  /** Applicant inputs the source asks for beyond name/signature/date. */
  inputs: string[];
  /** Fields on the source for PCS staff / an employer, not the applicant. */
  adminFields: string[];
  /** Source or business gaps to resolve before this form goes live. */
  gaps: string[];
  /** For an existing feature: what its artifact is today. */
  existingArtifact?: 'generated' | 'upload' | 'missing_source';
  /**
   * Brought online: assigned to applicants, viewable, signable, required,
   * and generated at submission. A form is live only once its wording,
   * layout and rules are approved and implemented — every other form stays
   * catalogued here and is never shown to an applicant.
   */
  live?: boolean;
  /** The acknowledgement sentence exactly as printed on the source (Read + Sign forms). */
  acknowledgement?: string;
  /**
   * Positions the form is NOT yet approved for, though catalogued for them
   * (e.g. a source that names "Registered Nurse" for an NP). For those
   * positions the form is never assigned, so their package is unavailable
   * (specialtyPackageCoverage) — never given in part.
   */
  activationHeldFor?: { positions: string[]; reason: string };
  /** A synthetic form for automated tests: never active outside the test environment. */
  testOnly?: boolean;
  /** Existing packet steps this form supersedes while it is active (e.g. the old in-app JCAHO acknowledgement). */
  replacesSteps?: string[];
  /** Forms shown with this one (e.g. the JCAHO Handbook alongside its Guidelines Review). */
  relatedForms?: string[];
}

export const ONBOARDING_FORMS: readonly OnboardingFormDefinition[] = [
  {"id": "pcs_application", "title": "PCS Employment Application", "category": "general", "type": "APPLICATION", "classification": "existing_modify", "source": {"file": "General Onboarding Forms/Application (pdf).pdf", "duplicates": [], "version": 1, "revision": "06/19/17", "sha256": "3c4120008e228e19df3ce5293611916171f037d55a7b26ce279932753e357645", "pages": 5, "bytes": 237343, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": ["personal_info", "employment_application", "application_statement", "background_auth", "health_info_auth", "patient_bill_of_rights"], "inputs": ["How did you learn about our company?", "Health information: persons authorized to disclose", "Health information: description of information", "Health information: authorization expiration"], "adminFields": [], "gaps": ["Source pages are numbered 1, 2, 5, 6, 7 - pages 3 and 4 are missing from the supplied PDF.", "Source revision 06/19/17 differs from the Employment Reference form (Application revision 01/17/23, page 5).", "In-app acknowledgement wording (Applicant Statement, Background, Health Information, Patient Bill of Rights) is paraphrased, not the source wording."]},
  {"id": "jcaho_guidelines_review", "title": "Orientation Handbook & JCAHO Guidelines Review", "category": "general", "type": "READ_SIGN", "classification": "existing_modify", "source": {"file": "General Onboarding Forms/Annual JCAHO Guidelines Review.pdf", "duplicates": [], "version": 1, "revision": "01/17/2023", "sha256": "e1bd44c2a047305923018d7b14f9b97d0f54fd91d18bf647b52caa4d9655af98", "pages": 1, "bytes": 149882, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": ["jcaho_review"], "inputs": [], "adminFields": [], "gaps": ["In-app jcaho_review wording is not the PCS source wording.", "\"Annual\" title: annual renewal is out of scope; completed once at initial onboarding."], "live": true, "acknowledgement": "I acknowledge that I have read and understand the Orientation Handbook/Annual JCAHO guidelines.", "replacesSteps": ["jcaho_review"], "relatedForms": ["jcaho_orientation_handbook"]},
  {"id": "jcaho_orientation_handbook", "title": "JCAHO Orientation Handbook", "category": "general", "type": "HANDBOOK", "classification": "read_sign", "source": {"file": "General Onboarding Forms/JCAHO Orientation Handbook.pdf", "duplicates": [], "version": 1, "revision": null, "sha256": "99056555ae7e79884f0f0595a3e3ebd72afa80bc9c9da9f107c8fd00bffbe5a1", "pages": 73, "bytes": 5814591, "textLayer": false, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "read_only", "signatureRequired": false, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Scanned images only (no text layer): view-only; acknowledged through the JCAHO Guidelines Review."], "live": true},
  {"id": "tb_questionnaire", "title": "Tuberculosis Screening Questionnaire", "category": "general", "type": "QUESTIONNAIRE", "classification": "questionnaire", "source": {"file": "General Onboarding Forms/Annual TB Questionnaire.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "e73b91183ac6c47f7f21b750da89835f5969eb179885c8ded14566bb78e419bf", "pages": 1, "bytes": 145334, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": ["8 symptom Yes/No + description", "Positive TB test Yes/No + year", "Active TB Yes/No", "TB medication Yes/No + medication + year", "Cared for / lived with active TB (description)", "High-risk setting worked/volunteered", "Travel outside the US Yes/No + where"], "adminFields": [], "gaps": ["Two questions (cared for/lived with active TB; high-risk setting) have no Yes/No blanks in the source.", "\"Annual\" title: completed once at initial onboarding (renewal out of scope)."]},
  {"id": "fingernail_policy", "title": "Fingernail Policy", "category": "general", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "General Onboarding Forms/At this time.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "ede21e329faa5804813115773d7c9cbd109ec472b6fc54a5496d29ed0a7a950a", "pages": 1, "bytes": 132453, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source file is misnamed \"At this time.pdf\"."], "live": true, "acknowledgement": "I have read, understand the above information, and I will conform, observe, and uphold the fingernail policy as indicated in the foregoing."},
  {"id": "hep_b_tdap_flu_declination", "title": "Hepatitis B, Tdap & Influenza Declination", "category": "general", "type": "QUESTIONNAIRE", "classification": "existing_modify", "source": {"file": "General Onboarding Forms/Hep-B, T-Dap, & Flu Declination.pdf", "duplicates": [], "version": 1, "revision": null, "sha256": "75d8b8c3b4243b58ce10d59afde9cab9921fc914c3877db08ad666ed34e4dbcb", "pages": 1, "bytes": 634353, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "conditional", "signatureRequired": true, "existingSteps": ["hep_b_declination", "tdap_declination", "flu_declination"], "inputs": ["Decline Hepatitis B? Yes/No", "Decline Tdap? Yes/No", "Decline Influenza/H1N1? Yes/No"], "adminFields": [], "gaps": ["One combined source page with three separately signed sections; separate per-vaccine PDFs need PCS-approved separate sources.", "In-app declination wording is paraphrased, not the source wording.", "No revision date on the source."]},
  {"id": "latex_allergy_assessment", "title": "Latex Allergy Assessment", "category": "general", "type": "QUESTIONNAIRE", "classification": "questionnaire", "source": {"file": "General Onboarding Forms/Latex Allergy Assessment Form.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "ad0d59327aada6058016bd196aaade7391ae43e1ed08c8f5b38c289116fd8b72", "pages": 1, "bytes": 113543, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": ["Latex reaction Yes/No", "Food allergy Yes/No"], "adminFields": [], "gaps": [], "live": true},
  {"id": "mmr_declination", "title": "Measles, Mumps & Rubella (MMR) Declination", "category": "general", "type": "QUESTIONNAIRE", "classification": "questionnaire", "source": {"file": "General Onboarding Forms/MMR Declination.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "6aaab2a49e918623c639eb025a02af60320b6339964e5ae87ab13154d00d3545", "pages": 1, "bytes": 131445, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "conditional", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["No decline/proof choice on the source: PCS must say when it applies (e.g. only when no proof of immunity is provided)."]},
  {"id": "varicella_declination", "title": "Varicella Vaccine Declination", "category": "general", "type": "QUESTIONNAIRE", "classification": "source_gap", "source": {"file": "General Onboarding Forms/Varicella Declination.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "66ea4b10504d18f753c92d0026d91e9c94542009564f684e6de14860c126efcc", "pages": 1, "bytes": 127271, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "conditional", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Wording both declines the vaccine and states \"I have already had chicken pox and am now immune\" - needs PCS-approved wording.", "No decline/proof choice on the source."]},
  {"id": "covid_booster_declination", "title": "COVID-19 Booster Declination (2025-2026)", "category": "general", "type": "QUESTIONNAIRE", "classification": "questionnaire", "source": {"file": "General Onboarding Forms/PCS Booster Declination Form 2025-2026.pdf", "duplicates": [], "version": 1, "revision": "2025-2026", "sha256": "f86f73122a0d1e072bb8a32f828e0cc26488361fc0eab39ac3e1ea9bde490990", "pages": 1, "bytes": 214319, "textLayer": false, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "conditional", "signatureRequired": true, "existingSteps": [], "inputs": ["Reason: offered and refused / medical-religious exemption / decline to state"], "adminFields": [], "gaps": ["Scanned image only (no text layer).", "Season-specific (2025-2026): a new season needs a new source version.", "Attestation names only personal/religious belief while offering three reasons."]},
  {"id": "i9", "title": "Form I-9 (Section 1)", "category": "existing", "type": "EXISTING_FEATURE", "classification": "existing_reuse", "source": null, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": ["i9"], "inputs": [], "adminFields": [], "gaps": [], "existingArtifact": "generated"},
  {"id": "w4", "title": "Form W-4", "category": "existing", "type": "EXISTING_FEATURE", "classification": "existing_reuse", "source": null, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": ["w4"], "inputs": [], "adminFields": [], "gaps": [], "existingArtifact": "generated"},
  {"id": "direct_deposit", "title": "Direct Deposit Authorization", "category": "existing", "type": "EXISTING_FEATURE", "classification": "existing_official_pdf", "source": null, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": ["direct_deposit"], "inputs": [], "adminFields": [], "gaps": ["Official PCS source PDF is not in docs/Forms."], "existingArtifact": "missing_source"},
  {"id": "employment_reference_1", "title": "Employment Reference Check #1", "category": "existing", "type": "EXISTING_FEATURE", "classification": "existing_official_pdf", "source": null, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": ["employment_ref_1"], "inputs": [], "adminFields": ["Employer verification section (rehire, ratings, comments, employer signature/title/date, verbal verification note)"], "gaps": ["Official PCS source PDF is not in docs/Forms."], "existingArtifact": "missing_source"},
  {"id": "employment_reference_2", "title": "Employment Reference Check #2", "category": "existing", "type": "EXISTING_FEATURE", "classification": "existing_official_pdf", "source": null, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": ["employment_ref_2"], "inputs": [], "adminFields": ["Employer verification section (rehire, ratings, comments, employer signature/title/date, verbal verification note)"], "gaps": ["Official PCS source PDF is not in docs/Forms."], "existingArtifact": "missing_source"},
  {"id": "drivers_license", "title": "Driver's License", "category": "existing", "type": "EXISTING_FEATURE", "classification": "existing_reuse", "source": null, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": false, "existingSteps": ["identity_documents"], "inputs": [], "adminFields": [], "gaps": [], "existingArtifact": "upload"},
  {"id": "social_security_card", "title": "Social Security Card", "category": "existing", "type": "EXISTING_FEATURE", "classification": "existing_reuse", "source": null, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": false, "existingSteps": ["identity_documents"], "inputs": [], "adminFields": [], "gaps": [], "existingArtifact": "upload"},
  {"id": "professional_license", "title": "Professional License", "category": "existing", "type": "EXISTING_FEATURE", "classification": "existing_reuse", "source": null, "appliesTo": {"positions": "all"}, "requirement": "optional", "signatureRequired": false, "existingSteps": ["documents"], "inputs": [], "adminFields": [], "gaps": [], "existingArtifact": "upload"},
  {"id": "job_description_cna", "title": "CNA Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "CNA/CNA Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "bd524c5361c863235dfefdbb2cf682bf9b3d799337197ede46849e4f1878a2f3", "pages": 2, "bytes": 314917, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["CNA"], "specialties": ["cna"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": [], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Certified Nursing Assistant", "live": true},
  {"id": "skills_checklist_cna", "title": "CNA Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "CNA/CNA Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "04/14/2023", "sha256": "9def037d73e40b91bb7aa13065b462cc2e6c782269d7dee84d380573de007721", "pages": 3, "bytes": 223783, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["CNA"], "specialties": ["cna"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Section title prints \"C. Body Patient’s Rights\" — preserved as printed."], "live": true},
  {"id": "job_description_med_surg", "title": "Med-Surg Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/Med-Surg/Med-Surg Job Description.pdf", "duplicates": ["LVN/Med-Surg/Med-Surg Job Description.pdf"], "version": 1, "revision": "01/18/2023", "sha256": "8ae88ed6385e838d9c77d59d7cf33bfced6a4d776ea66124cb7f67dad9529187", "pages": 2, "bytes": 258668, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP", "LVN"], "specialties": ["med_surg"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to LVN and NP."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse-Medical Surgical", "live": true, "activationHeldFor": {"positions": ["NP", "LVN"], "reason": "The source names \"Registered Nurse\" (the LVN copy is byte-identical); PCS has not approved it for Nurse Practitioners or LVNs."}},
  {"id": "skills_checklist_med_surg", "title": "Med-Surg Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/Med-Surg/Med-Surg Skills Checklist.pdf", "duplicates": ["LVN/Med-Surg/Med-Surg Skills Checklist.pdf"], "version": 1, "revision": "01/18/2023", "sha256": "64c8a3d081b0c93923c2280cc70cc13dcfa33d066c9f6e2533ee079851c0d60f", "pages": 5, "bytes": 280133, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP", "LVN"], "specialties": ["med_surg"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Titled \"RN Skills Checklist\"; also assigned to LVN.", "Section letters skip \"G\" (F → H) — preserved as printed.", "Row \"Medications: Chemotherapy certification? Yes No\" asks a Yes/No inside a rated row — captured as an optional choice (the source does not say it is required; PCS to confirm)."], "live": true, "activationHeldFor": {"positions": ["NP", "LVN"], "reason": "The source names \"Registered Nurse\" (the LVN copy is byte-identical); PCS has not approved it for Nurse Practitioners or LVNs."}},
  {"id": "job_description_tele_dou", "title": "Tele-DOU Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/Tele-DOU/Tele-DOU Job Description.pdf", "duplicates": ["LVN/Tele-DOU/Tele-DOU Job Description.pdf"], "version": 1, "revision": "01/18/2023", "sha256": "1672963c9b125803612bc1d300a2ba2689abe582537dbfd27de4e8987c446d1a", "pages": 2, "bytes": 275638, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP", "LVN"], "specialties": ["tele_dou"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to LVN and NP."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse-Telemetry/DOU", "live": true, "activationHeldFor": {"positions": ["NP", "LVN"], "reason": "The source names \"Registered Nurse\" (the LVN copy is byte-identical); PCS has not approved it for Nurse Practitioners or LVNs."}},
  {"id": "skills_checklist_tele_dou", "title": "Tele-DOU Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/Tele-DOU/Tele-DOU Skills Checklist.pdf", "duplicates": ["LVN/Tele-DOU/Tele-DOU Skills Checklist.pdf"], "version": 1, "revision": "01/18/2023", "sha256": "22befa2b18e601bf0e4cda1678ec1634eefa28c117bbcecc8b4c975ca439a1cd", "pages": 3, "bytes": 256051, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP", "LVN"], "specialties": ["tele_dou"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Titled \"RN Skills Checklist\"; also assigned to LVN."], "live": true, "activationHeldFor": {"positions": ["NP", "LVN"], "reason": "The source names \"Registered Nurse\" (the LVN copy is byte-identical); PCS has not approved it for Nurse Practitioners or LVNs."}},
  {"id": "job_description_er", "title": "ER Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/ER/ER Job Description.pdf", "duplicates": ["LVN/ER/ER Job Description.pdf"], "version": 1, "revision": "01/18/2023", "sha256": "827c546c71278ed7323f1b8fcabf36bb08bfbf29eef6450d1a9440ce9f10ec96", "pages": 2, "bytes": 832304, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP", "LVN"], "specialties": ["er"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to LVN and NP.", "Prepared, inactive: the ER Skills Checklist is a scanned copy with no text layer, so the ER package is incomplete."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse-Emergency Room", "activationHeldFor": {"positions": ["NP", "LVN"], "reason": "The source names \"Registered Nurse\" (the LVN copy is byte-identical); PCS has not approved it for Nurse Practitioners or LVNs."}},
  {"id": "skills_checklist_er", "title": "ER Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/ER/ER Skills Checklist.pdf", "duplicates": ["LVN/ER/ER Skills Checklist.pdf"], "version": 1, "revision": "10/18/2023", "sha256": "64ec3c27eda40a552ec8808740e7b5b2008556e05f298f5fb4310521d966c2e5", "pages": 6, "bytes": 3709708, "textLayer": false, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP", "LVN"], "specialties": ["er"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Scanned DocuSign copy (no text layer): competency rows must be transcribed or a native PDF supplied.", "Revision 10/18/2023 read from the page image."], "activationHeldFor": {"positions": ["NP", "LVN"], "reason": "The source names \"Registered Nurse\" (the LVN copy is byte-identical); PCS has not approved it for Nurse Practitioners or LVNs."}},
  {"id": "job_description_icu", "title": "Critical Care (ICU) Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/ICU/ICU Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "b8f5fff39045fb65dd343634a3230fcdc3474b9aa6a98445d495b0c2afda0395", "pages": 2, "bytes": 337278, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["icu"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to NP."], "live": true, "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse-Critical Care", "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "skills_checklist_icu", "title": "Critical Care (ICU) Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/ICU/ICU Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "9058db0754f6ce7fd97923ab2d9213f89c852f9ee2162a21bb7022583087841a", "pages": 4, "bytes": 263363, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["icu"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": [], "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_or", "title": "Operating Room Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/OR/OR Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "80de60eb46e5a6d96ed996c2b186157be97849363429299723a032be8ee7c1dd", "pages": 3, "bytes": 283228, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["or"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to NP."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse-Operating Room", "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "skills_checklist_or", "title": "Operating Room Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/OR/OR Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "05/27/15", "sha256": "8d0722da72521bdda3bded31d1feb7e087ebc2d4c9bdc167ab9aac5d01ce4ccd", "pages": 4, "bytes": 275636, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["or"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Checklist revision 05/27/15 is the oldest in the set - confirm it is current.", "Section titles print \"SCRUB CIRCULATE\" after the specialty (e.g. \"B. GENERAL SURGERY SCRUB CIRCULATE\") — preserved as printed.", "TURP and sections K, L are rated under CIRCULATE only (as printed).", "Spelling preserved: \"Aortic Aneurism Repair\"."], "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_pacu", "title": "PACU Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/PACU/PACU job description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2026", "sha256": "4a458b692e80035a6b332e1afd74f78fc1ea313e36bbd2442b1a60747fcd6b5d", "pages": 4, "bytes": 377159, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["pacu"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to NP.", "Contains an empty DocuSign signature field left over from an envelope."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse – PACU", "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "skills_checklist_pacu", "title": "PACU Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/PACU/PACU Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "a791bdb45c0126f5a316afb1d0d76f9a753be762db3570c27d341adbc1e7332e", "pages": 4, "bytes": 264646, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["pacu"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Section letters skip \"E\" (D → F) — preserved as printed.", "Spelling preserved: \"Marsk\" (O2 administration via)."], "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_l_and_d", "title": "L&D / Post-Partum Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/L&D : Post Partum/L&D : Post-Partum Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "bcb6b21f18efca6e597b0dd8ee0637bce432edd5e004ec379333a7a54f2a4d19", "pages": 2, "bytes": 279032, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["l_and_d"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to NP."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse-Labor & Delivery", "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "skills_checklist_l_and_d", "title": "L&D / Post-Partum Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/L&D : Post Partum/L&D : Post-Partum Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "baa3b7ad3a2b9b89771d3236cf4a863697debb67e8b98fefdc92d1626da3bbee", "pages": 3, "bytes": 249478, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["l_and_d"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Section title prints \"IMMEDATE CARE OF BABY IN THE DELIVERY ROOM\" — preserved as printed."], "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_nursery_nicu", "title": "Nursery / NICU Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/Nursery : NICU/Nursery : NICU Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "0cd6aae12c4fc83ca9287b1c2ef6a2c6d3b0d5ac49f72f184d3ad487c569fdc0", "pages": 2, "bytes": 202256, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["nursery_nicu"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to NP."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse-Neonatal Intensive Care Unit", "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "skills_checklist_nursery_nicu", "title": "Nursery / NICU Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/Nursery : NICU/Nursery : NICU Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "a016317e429cdfc95d1f412e64576a79071d969aa37f6871058d3bea33c86899", "pages": 5, "bytes": 244552, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["nursery_nicu"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": [], "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_picu", "title": "PICU Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/PICU/PICU Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "e28290340f8bec40a5b4df54a92c6bc37d4edbc6fc5aaa87e6361893c0d78def", "pages": 2, "bytes": 202189, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["picu"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to NP.", "Prepared, inactive: there is no PICU Skills Checklist, so the PICU package is incomplete."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse-Pediatrics Intensive Care Unit", "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_cath_lab", "title": "Cath Lab Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/Cath Lab/Cath Lab Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "cbed02ebb9b42a65d5ae98c89368990596957bb0faedae11d2cac0f7eb62bcc8", "pages": 3, "bytes": 208343, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["cath_lab"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to NP.", "Signature/Date rules are at the foot of page 2, their labels and the Print Name rule on page 3 — values are placed on the page each rule is printed on."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Nurse-Cardiac Catheterization Lab", "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "skills_checklist_cath_lab", "title": "Cath Lab Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/Cath Lab/Cath Lab Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "96698a5694155f490079b5af140d3a34f25792fc09ee01e198b0d6920a3f1585", "pages": 4, "bytes": 224393, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["cath_lab"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Rating label prints \"VERY CONFIDENTT\" — preserved as printed.", "Rows \"Infection Prevention\", \"Age Specific/Population-Based Care\", \"Fall Risk Assessment/Prevention\" have no rating cells — not asked."], "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_acute_dialysis", "title": "Acute Dialysis Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/Acute Dialysis/Acute Dialysis Job Description.pdf", "duplicates": [], "version": 1, "revision": "11/15/2024", "sha256": "3554b13ec8fbb28a6a87eeb5ae69efd536136ea63cd5191c3d94fd86f058b060", "pages": 2, "bytes": 752414, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["acute_dialysis"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to NP.", "Prepared, inactive: the Acute Dialysis checklist is an evaluator-completed competency record, so the package is on hold."], "acknowledgement": "I have read and fully understand the duties of the job description as described above for the position of: Registered Nurse – Acute Dialysis", "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "skills_checklist_acute_dialysis", "title": "Acute Dialysis Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "source_gap", "source": {"file": "RN:NP/Acute Dialysis/Acute Dialysis Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "11/15/2024", "sha256": "0d2befc15892d70a602d5068ecb2a3a08c9250ed32639ea58ebe6613400e2a3b", "pages": 4, "bytes": 244049, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["acute_dialysis"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Different model: self rating plus evaluator Definition (N/P/E), Method (D/C/V/WE) and evaluator Date & Signature columns - an evaluator-validated competency record, not the 0-3 self-assessment."], "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_psychiatric", "title": "Psychiatric Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RN:NP/Psychiatric/Psychiatric Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "96c0ae8cafbc4dbb19d06fc749c221343ec893afe6e1db4e87c63f6a914fa5ef", "pages": 2, "bytes": 200149, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["psychiatric"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source names \"Registered Nurse\"; also assigned to NP.", "Acknowledgement reads \"responsibilities\" (not \"duties\") — preserved as printed."], "acknowledgement": "I have read and understand the responsibilities of the job description as described above for the position of: Registered Nurse-Psychiatric", "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "skills_checklist_psychiatric", "title": "Psychiatric Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RN:NP/Psychiatric/Psychatric Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": null, "sha256": "4f444a05ec2c4313e96950cc793e45d935475f23ed7524ee544fcf2a2e5ae660", "pages": 3, "bytes": 207018, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["psychiatric"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["No revision date on the checklist.", "Row \"Valium\" (under 1. IV addictives) has no rating cells — not asked.", "Section heading \"H. GENERAL PSYCHIATRIC NURSING\" has rating numbers printed on it — not asked (it is a heading).", "Section \"i. EXPERIENCE WITH AGE GROUPS\" is printed with a lower-case \"i.\"; its rows are not age groups."], "live": true, "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_gi_lab", "title": "GI Lab Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "GI Lab/GI Lab Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/09/2025", "sha256": "273ed3a9ad8c624f9fa97fb06f886b71d6652f65abf967229c460f1881a1a304", "pages": 2, "bytes": 249084, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["gi_lab"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Source is a GI Lab TECHNICIAN job description, but the app offers GI Lab only to RN/NP.", "Prepared, inactive: GI Lab Technician wording vs the RN/NP GI Lab specialty is unresolved."], "acknowledgement": "I have read and fully understand the duties of the job description as described above for the position of: GI Lab Technician", "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "skills_checklist_gi_lab", "title": "GI Lab Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "GI Lab/GI Lab Skills Checlist.pdf", "duplicates": [], "version": 1, "revision": "01/03/25", "sha256": "2105c9011480c4f1989a0b0b1e2dee8debe4a7d6106c19a86e1c3bc79dd8905d", "pages": 2, "bytes": 232207, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["RN", "NP"], "specialties": ["gi_lab"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Source is a GI Lab TECH checklist, but the app offers GI Lab only to RN/NP."], "activationHeldFor": {"positions": ["NP"], "reason": "The source names \"Registered Nurse\"; PCS has not approved it for Nurse Practitioners."}},
  {"id": "job_description_rrt", "title": "Respiratory Therapist (RRT) Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "RRT/RRT Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "dc4d4d9447d60b00d953a4b62e30224d6467ea5ee52b66a04c72b033c64bd342", "pages": 3, "bytes": 258422, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["Tech"], "specialties": ["rrt"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": [], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Registered Respiratory Therapist", "live": true},
  {"id": "skills_checklist_rrt", "title": "Respiratory Therapist (RRT) Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "RRT/RRT Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "781479b5c5a8f49c332e4f63cbd18406a37fb2f66d6990f2d34f5e04ac8a8089", "pages": 7, "bytes": 300415, "textLayer": true, "docusignStamped": true}, "appliesTo": {"positions": ["Tech"], "specialties": ["rrt"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Rating 3 is \"EXPERT\" (not \"Very Confident\"); also asks ventilator experience and primary practice area (free text).", "\"Administration of:\" and \"Familiar with the Effects of:\" are headings with rating numbers printed on them — asked as printed.", "The Ventilators and \"My Experience is Primary In\" tables are optional free text (the source does not say they are required) — PCS to confirm."], "live": true},
  {"id": "job_description_emt", "title": "EMT Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "Tech/EMT/EMT Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "fc0bf1bd0084c96c4382eeca07fd1ef8175828c2be7d0d52e2b6ffb08fffb1b0", "pages": 3, "bytes": 200743, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["Tech"], "specialties": ["emt"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Prepared, inactive: the EMT Skills Checklist source is a copy of the CT Technician checklist (CT procedures, blank first rows, CT footer and attestation), so the EMT package has no usable checklist."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Emergency Medical Technician"},
  {"id": "skills_checklist_emt", "title": "EMT Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "Tech/EMT/EMT Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "83dcb0f1011f6967a069300447c0a62b628a00d7e32d9b7f18d763c1aba157ee", "pages": 4, "bytes": 215126, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["Tech"], "specialties": ["emt"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Page footer reads \"CT Technician Skills Checklist\" (source copy error).", "Not implemented: the source is a copy of the CT Technician checklist (CT procedures, seven unlabelled rows, CT footer and attestation). PCS to supply the EMT checklist."]},
  {"id": "job_description_xray_tech", "title": "X-Ray Tech Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "Tech/X-Ray Tech/X-ray Tech Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "fa6b12ba8c335e1d17ee925d01f88fb2b6fa85188e83bf39b67a7025ee51ab1a", "pages": 2, "bytes": 166272, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["Tech"], "specialties": ["xray_tech"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Acknowledgement prints \"Medical X-RayTechnician\" (no space) — preserved as printed."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Medical X-RayTechnician", "live": true},
  {"id": "skills_checklist_xray_tech", "title": "X-Ray Tech Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "Tech/X-Ray Tech/X-Ray Tech Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "d7940035c570e0f696ce747bd82df7efb74878c4f51bde143bc4a5bca3abde6e", "pages": 7, "bytes": 298433, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["Tech"], "specialties": ["xray_tech"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": [], "live": true},
  {"id": "skills_checklist_ct_tech", "title": "CT Tech Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "Tech/CT Tech/CT Tech Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "cf6aebe9f1f24ec4a74f85a249e101777b51de59ef69bb724030f56700f7fbaa", "pages": 4, "bytes": 216026, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["Tech"], "specialties": ["ct_tech"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Prepared, inactive: there is no CT Tech Job Description.", "Rows \"3D Rendering (MIP, SSD, VR)\", \"Contrast Resolution\", \"Kodak Processor\", \"High Speed Advantage\", \"Radiation Badge/PPE\" and one \"Other:\" have no rating cells — not asked; the rated \"Other:\" row has no space to name the system.", "Attestation reads \"CT Technician Checklist\" (no \"Skills\")."]},
  {"id": "job_description_cst", "title": "OR Tech (CST) Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "Tech/OR Tech (CST)/OR Tech (CST) Job Description.pdf", "duplicates": [], "version": 1, "revision": "01/18/2023", "sha256": "aa552de96fce06116ad9a52fd2d550ff16671e81ced42f1f35bf8adaff288c3d", "pages": 3, "bytes": 197565, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["Tech"], "specialties": ["cst"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Prepared, inactive: the CST package waits on PCS confirming the OR Technician II checklist (see skills_checklist_cst)."], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Operating Room Technician"},
  {"id": "skills_checklist_cst", "title": "OR Tech (CST) Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "Tech/OR Tech (CST)/OR Tech (CST) Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "07/17/15", "sha256": "271bf27434796581f6cce8afe97ac3a24734ee879d49a1b02879719752ffe21b", "pages": 6, "bytes": 210181, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["Tech"], "specialties": ["cst"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Checklist is \"OR Technician II\", revision 07/17/15 - confirm it is current.", "Prepared, inactive: PCS to confirm the 2015 \"OR Technician II\" checklist (old Figueroa address) is current for Certified Surgical Techs.", "\"List Types:\" prompts (under OR Fracture Tables and Robotics Systems) ask for free text with no field — not captured.", "Spellings preserved: \"OPHTHAMOLOGY\", \"Blephoroplasty\", \"Steriotactic\", \"Vasicaurethropexy\", \"Appendectomy/Cholescystectomy\".", "A rated row reads \"If no PEDIATRICS Experience, skip to EQUIPMENT section\" — conditional (skip) logic the checklist engine does not model; PCS to decide whether the pediatric sections are optional.", "Rated sub-heading rows \"GYNECOLOGICAL\" and \"CRANIOFACIAL/ORAL/PLASTICS\" are asked as printed."]},
  {"id": "job_description_anesthesia_tech", "title": "Anesthesia Tech Job Description", "category": "job_description", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "Tech/Anesthesia Tech/Anesthesia Tech Job Description.pdf", "duplicates": [], "version": 1, "revision": "12/18/2025", "sha256": "e6d775b7f0333ece4fb13c1ffca024f530757b07f7f3095ababeb876a12775a9", "pages": 2, "bytes": 235943, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["Tech"], "specialties": ["anesthesia_tech"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": [], "acknowledgement": "I have read and understand the duties of the job description as described above for the position of: Anesthesia Technician", "live": true},
  {"id": "skills_checklist_anesthesia_tech", "title": "Anesthesia Tech Skills Checklist", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "Tech/Anesthesia Tech/Anesthesia Tech Skills Checklist.pdf", "duplicates": [], "version": 1, "revision": "12/18/2025", "sha256": "7bbd9268c818d26080d99b0bd21798fcdbe94cceac7ed702744f3bf411b7b7f1", "pages": 3, "bytes": 220635, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": ["Tech"], "specialties": ["anesthesia_tech"]}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": [], "live": true},
  {"id": "synthetic_read_sign", "title": "Synthetic Read + Sign Test Form", "category": "general", "type": "READ_SIGN", "classification": "read_sign", "source": {"file": "worker/test/fixtures/syntheticFormFixture.ts#v2", "duplicates": [], "version": 2, "revision": null, "sha256": "f514adb90606e9489db199c06ebf7105a0b98d29cb305721c586a20f9e3b38ed", "pages": 1, "bytes": 1748, "textLayer": true, "docusignStamped": false}, "previousSources": [{"file": "worker/test/fixtures/syntheticFormFixture.ts#v1", "duplicates": [], "version": 1, "revision": null, "sha256": "02c012373a4f10f8d5f7b55ca1e99a80bbd78da9615896c1833f3ce11cffa7fe", "pages": 1, "bytes": 1543, "textLayer": true, "docusignStamped": false}], "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Synthetic test fixture — not a Paramount Care document."], "live": true, "acknowledgement": "I have read and understand this synthetic test form.", "testOnly": true},
  {"id": "synthetic_questionnaire", "title": "Synthetic Questionnaire Test Form", "category": "general", "type": "QUESTIONNAIRE", "classification": "questionnaire", "source": {"file": "worker/test/fixtures/syntheticFormFixture.ts#questionnaire", "duplicates": [], "version": 1, "revision": null, "sha256": "cd6a458c6bdaf9dc3e4148b79f6dcea37b81605bccf7faabbf7e1419c2bca46a", "pages": 1, "bytes": 2079, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": [], "gaps": ["Synthetic test fixture — not a Paramount Care document."], "live": true, "testOnly": true, "acknowledgement": "I certify that my answers above are true."},
  {"id": "synthetic_skills_checklist", "title": "Synthetic Skills Checklist Test Form", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "worker/test/fixtures/syntheticFormFixture.ts#checklist", "duplicates": [], "version": 1, "revision": null, "sha256": "f5685bcd6a21a6f51caef63c872ec8613cb5940fd645db7e5942e5680ac08fad", "pages": 2, "bytes": 3313, "textLayer": true, "docusignStamped": false}, "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["Reviewed by PCS Representative", "Date"], "gaps": ["Synthetic test fixture — not a Paramount Care document."], "live": true, "testOnly": true},
  {"id": "synthetic_rich_checklist", "title": "Synthetic Rich Checklist Test Form", "category": "skills_checklist", "type": "SKILLS_CHECKLIST", "classification": "skills_checklist", "source": {"file": "worker/test/fixtures/syntheticFormFixture.ts#rich-v2", "duplicates": [], "version": 2, "revision": null, "sha256": "44d8413a4483fefd460fe7f266c9bdcbdbc8eac91871e1d70e8dc8666117ba8a", "pages": 1, "bytes": 3465, "textLayer": true, "docusignStamped": false}, "previousSources": [{"file": "worker/test/fixtures/syntheticFormFixture.ts#rich-v1", "duplicates": [], "version": 1, "revision": null, "sha256": "61f95dd35d9108b4ba9c7ab8fbab1dea06c8838ddcf4d30160077dc82d16164c", "pages": 1, "bytes": 3186, "textLayer": true, "docusignStamped": false}], "appliesTo": {"positions": "all"}, "requirement": "required", "signatureRequired": true, "existingSteps": [], "inputs": [], "adminFields": ["PCS Representative"], "gaps": ["Synthetic test fixture — not a Paramount Care document. Two versions: rating columns, an in-row Yes/No and an optional text table, for historical-version recovery tests."], "live": true, "testOnly": true},
]

const FORMS_BY_ID: ReadonlyMap<string, OnboardingFormDefinition> = new Map(ONBOARDING_FORMS.map((f) => [f.id, f]));

/** A form by id — matched exactly (ids can arrive in URLs). */
export function getOnboardingForm(id: string): OnboardingFormDefinition | null {
  return FORMS_BY_ID.get(id) ?? null;
}

// ── Storage keys ─────────────────────────────────────────────────────────────
//
// Source PDFs live in the private uploads bucket under a versioned key, put
// there by ops (like templates/i9-2024.pdf); a completed form is written once
// per revision under the application, never overwritten. Neither key ever
// leaves the Worker.

/** A form's source as of a given version — the current one or a kept earlier one. */
export function formSourceVersion(form: Pick<OnboardingFormDefinition, 'source' | 'previousSources'>, version: number): OnboardingFormSource | null {
  if (form.source?.version === version) return form.source;
  return form.previousSources?.find((s) => s.version === version) ?? null;
}

/** forms/sources/<formId>/v<version>.pdf — the current version unless one is named. */
export function formSourceKey(form: Pick<OnboardingFormDefinition, 'id' | 'source' | 'previousSources'>, version?: number): string | null {
  const source = version === undefined ? form.source : formSourceVersion(form, version);
  return source ? `forms/sources/${form.id}/v${source.version}.pdf` : null;
}

const FORM_ID = /^[a-z][a-z0-9_]{1,63}$/;

/** forms/completed/<applicationId>/<formId>/v<version>/r<revision>.pdf — one
 * object per completed revision (a correction is the next revision). */
export function completedFormKey(applicationId: string, formId: string, sourceVersion: number, revision: number): string {
  if (!FORM_ID.test(formId) || !Number.isInteger(sourceVersion) || sourceVersion < 1 || !Number.isInteger(revision) || revision < 1) {
    throw new Error('Invalid completed form key parts');
  }
  return `forms/completed/${applicationId}/${formId}/v${sourceVersion}/r${revision}.pdf`;
}

export interface CompletedFormRef { formId: string; sourceVersion: number; revision: number }

/** Reads a completed form's key back — only for a registered form under THIS application. */
export function parseCompletedFormKey(applicationId: string, objectKey: string): CompletedFormRef | null {
  const prefix = `forms/completed/${applicationId}/`;
  if (!objectKey.startsWith(prefix)) return null;
  const m = /^([a-z][a-z0-9_]{1,63})\/v([1-9]\d{0,3})\/r([1-9]\d{0,3})\.pdf$/.exec(objectKey.slice(prefix.length));
  if (!m || !FORMS_BY_ID.has(m[1])) return null;
  return { formId: m[1], sourceVersion: Number(m[2]), revision: Number(m[3]) };
}

/** forms/reviewed/<applicationId>/<formId>/v<version>/r<revision>.pdf — the PCS
 * Representative's signoff copy of applicant revision r<revision>, written once. */
export function reviewedFormKey(applicationId: string, formId: string, sourceVersion: number, revision: number): string {
  return completedFormKey(applicationId, formId, sourceVersion, revision).replace('forms/completed/', 'forms/reviewed/');
}

/** Reads a reviewed (staff signoff) copy's key back — only under THIS application, for a registered form. */
export function parseReviewedFormKey(applicationId: string, objectKey: string): CompletedFormRef | null {
  if (!objectKey.startsWith(`forms/reviewed/${applicationId}/`)) return null;
  return parseCompletedFormKey(applicationId, objectKey.replace('forms/reviewed/', 'forms/completed/'));
}

/** The document type a staff signoff copy is recorded under. */
export const reviewedFormDocType = (formId: string) => `form-review:${formId}`;

/** The document type a completed form is recorded under. */
export const completedFormDocType = (formId: string) => `form:${formId}`;

// ── Assignment ───────────────────────────────────────────────────────────────
//
// General PCS forms + one position/specialty package for EVERY specialty the
// applicant selected (PCS decision, Dec 2026). What drives it is the
// applicant's Position Applied For and active Specialty / Unit Preference —
// the PCS application's "Position Sought / Specialty" — never the Preferred
// Primary Specialties (where they have experience) or employment / shift
// preferences. A CNA is always exactly the CNA specialty; selections kept from
// another position are inactive (activeSpecialtySelections).
//
// This is the CATALOGUE assignment (what the registry holds for the
// applicant). Which packages are actually given to the applicant — complete,
// approved for the position, live and active — is specialtyPackageCoverage.

export type PackageDocument = 'job_description' | 'skills_checklist';
const PACKAGE_DOCUMENTS: readonly PackageDocument[] = ['job_description', 'skills_checklist'];

export interface FormAssignment {
  /** The general forms once, plus each active specialty's catalogued package forms not held for the position (no duplicates). */
  forms: OnboardingFormDefinition[];
  /** The active specialties, in display order. */
  specialties: string[];
  /** Package documents with no PCS source in the registry, by specialty. */
  missingSources: Record<string, PackageDocument[]>;
}

const GENERAL_FORMS = () => ONBOARDING_FORMS.filter((f) => f.appliesTo.positions === 'all' && !f.appliesTo.specialties && !f.testOnly);

/** Every registry form catalogued for this position and specialty (held or not). */
function packageCatalogue(position: string, specialty: string): OnboardingFormDefinition[] {
  return ONBOARDING_FORMS.filter((f) => f.appliesTo.specialties?.includes(specialty) && f.appliesTo.positions !== 'all' && f.appliesTo.positions.includes(position));
}

const heldFor = (f: OnboardingFormDefinition, position: string) => !!f.activationHeldFor?.positions.includes(position);

export function assignOnboardingForms(input: { positionApplied: string; specialtyPreference: readonly string[] }): FormAssignment {
  const position = POSITION_OPTIONS.some((o) => o.value === input.positionApplied) ? input.positionApplied : null;
  const general = GENERAL_FORMS();
  if (!position) return { forms: general, specialties: [], missingSources: {} };
  const specialties = activeSpecialtySelections(position, input.specialtyPreference);
  const forms = [...general];
  const missingSources: Record<string, PackageDocument[]> = {};
  for (const specialty of specialties) {
    const catalogue = packageCatalogue(position, specialty);
    const missing = PACKAGE_DOCUMENTS.filter((category) => !catalogue.some((f) => f.category === category));
    if (missing.length > 0) missingSources[specialty] = missing;
    // A form held for this position (activationHeldFor) is never assigned to it.
    for (const f of catalogue) if (!heldFor(f, position) && !forms.some((g) => g.id === f.id)) forms.push(f);
  }
  return { forms, specialties, missingSources };
}

/** Whether a form is part of an applicant's assignment (the gate for serving its source). */
export function isFormAssigned(assignment: FormAssignment, formId: string): boolean {
  return assignment.forms.some((f) => f.id === formId);
}

// ── Activation (environment) ─────────────────────────────────────────────────
//
// PCS Forms is switched on per environment by the Worker (PCS_FORMS_ENABLED),
// never by the app. Off (the default): the PCS Forms step is not part of any
// application, nothing is assigned, required or generated — but nothing
// already stored (signatures, completed PDFs) is touched, so turning it back
// on resumes exactly where applicants left off. On: every `live` registry
// form is active, or only those named in PCS_FORMS_ACTIVE_FORMS when set — a
// form can be held back or released by configuration alone, provided the
// installed app already supports its type (today: READ_SIGN).

export interface PcsFormsActivation {
  enabled: boolean;
  /** The active form ids: live registry forms, narrowed by configuration. */
  formIds: readonly string[];
  /**
   * Position/specialty packages (Job Descriptions, Skills Checklists) are
   * switched on separately (PCS_FORMS_SPECIALTY_ENABLED). When on, every
   * selected specialty's package is assigned where it is available, and the
   * rest are reported as unavailable — see specialtyPackageCoverage.
   */
  specialtyPackages: boolean;
}

export const PCS_FORMS_DISABLED: PcsFormsActivation = { enabled: false, formIds: [], specialtyPackages: false };

/** A position/specialty package form (as opposed to a general PCS form). */
export const isSpecialtyForm = (f: Pick<OnboardingFormDefinition, 'appliesTo'>) => !!f.appliesTo.specialties;

/** Reads the Worker's configuration: enabled only for exactly "true"; an
 * optional comma-separated allowlist narrows (never widens) the live forms. */
export function parsePcsFormsActivation(
  enabledVar: string | undefined | null,
  activeFormsVar?: string | null,
  opts: { includeTestForms?: boolean; specialtyEnabledVar?: string | null } = {},
): PcsFormsActivation {
  if ((enabledVar ?? '').trim().toLowerCase() !== 'true') return PCS_FORMS_DISABLED;
  const specialtyPackages = (opts.specialtyEnabledVar ?? '').trim().toLowerCase() === 'true';
  const live = ONBOARDING_FORMS
    .filter((f) => f.live === true && !!f.source && (!f.testOnly || opts.includeTestForms === true) && (!isSpecialtyForm(f) || specialtyPackages))
    .map((f) => f.id);
  const allow = (activeFormsVar ?? '').split(',').map((v) => v.trim()).filter(Boolean);
  return { enabled: true, formIds: allow.length > 0 ? live.filter((id) => allow.includes(id)) : live, specialtyPackages };
}

// ── Applicant signatures on live forms ───────────────────────────────────────
//
// A live Read + Sign form is signed through its own Worker route, never the
// generic session save: the server records which source version and
// fingerprint the applicant reviewed, when they signed (its own clock) and
// their calendar date. Stored in the session as `pcsForms[formId]`; the
// completed PDF is generated from it at final submission.

export interface PcsFormSignature {
  sourceVersion: number;
  sourceSha256: string;
  acknowledged: true;
  /** The applicant's typed full legal name. */
  typedSignature: string;
  /** Server time of signing (ISO). */
  signedAt: string;
  /** The applicant's own calendar date when they signed (YYYY-MM-DD). */
  signedDate: string;
  /** Questionnaire / checklist answers signed (formContent.ts), stored with the signature itself. */
  answers?: Record<string, string | string[]>;
  explanations?: Record<string, string>;
}

/** An unsigned questionnaire / checklist in progress (server-owned, saved as the applicant goes). */
export interface PcsFormDraft {
  sourceVersion: number;
  answers: Record<string, string | string[]>;
  explanations?: Record<string, string>;
  savedAt: string;
}

export type PcsFormStatus = 'signed' | 'not_started' | 'needs_resign';

type FormDataLike = { employmentApplication?: unknown; pcsForms?: unknown } | null | undefined;

/** The active forms assigned to an applicant, from their own answers: the
 * live, active general forms once, then every AVAILABLE specialty package
 * (specialtyPackageCoverage — a package is given whole or not at all), in
 * the order the applicant selected them on screen. Only forms that are live
 * in the registry AND among `activeFormIds` (specialty forms are active only
 * where the specialty switch is on). */
export function liveAssignedForms(formData: FormDataLike, activeFormIds: readonly string[]): OnboardingFormDefinition[] {
  if (activeFormIds.length === 0) return [];
  const isActive = (f: OnboardingFormDefinition) => f.live === true && !!f.source && activeFormIds.includes(f.id);
  const general = GENERAL_FORMS().filter(isActive);
  const packaged = specialtyPackageCoverage(formData, { formIds: activeFormIds, specialtyPackages: true })
    .flatMap((p) => (p.status === 'assigned' ? p.formIds : []))
    .flatMap((id) => { const f = FORMS_BY_ID.get(id); return f ? [f] : []; });
  // A synthetic test form applies to everyone, but only where it is active (the test environment).
  const testForms = ONBOARDING_FORMS.filter((f) => f.testOnly === true && isActive(f));
  const out: OnboardingFormDefinition[] = [];
  for (const f of [...general, ...packaged, ...testForms]) if (!out.some((g) => g.id === f.id)) out.push(f);
  return out;
}

function storedSignature(formData: FormDataLike, formId: string): Partial<PcsFormSignature> | null {
  const all = formData?.pcsForms;
  if (!all || typeof all !== 'object' || !Object.prototype.hasOwnProperty.call(all, formId)) return null;
  const entry = (all as Record<string, unknown>)[formId];
  return entry && typeof entry === 'object' ? (entry as Partial<PcsFormSignature>) : null;
}

/** A form's state for an applicant: signed (on the current source version),
 * needs re-signing (signed on an older or different source), or not started. */
export function pcsFormStatus(form: OnboardingFormDefinition, formData: FormDataLike): PcsFormStatus {
  const sig = storedSignature(formData, form.id);
  if (!sig) return 'not_started';
  const valid = sig.acknowledged === true && typeof sig.typedSignature === 'string' && sig.typedSignature.trim() !== ''
    && typeof sig.signedAt === 'string' && typeof sig.signedDate === 'string';
  if (!valid) return 'not_started';
  if (!form.source || sig.sourceVersion !== form.source.version || sig.sourceSha256 !== form.source.sha256) return 'needs_resign';
  // A questionnaire / checklist is signed only together with complete, valid answers.
  const content = formContent(form.id, form.source.version);
  if (content && Object.keys(validateFormAnswers(content, sig)).length > 0) return 'not_started';
  return 'signed';
}

/** The applicant's signature on a form, only when it is valid for the current source. */
export function currentPcsFormSignature(form: OnboardingFormDefinition, formData: FormDataLike): PcsFormSignature | null {
  return pcsFormStatus(form, formData) === 'signed' ? (storedSignature(formData, form.id) as PcsFormSignature) : null;
}

const REQUIRED: readonly OnboardingFormRequirement[] = ['required'];

// ── Specialty package coverage ───────────────────────────────────────────────
//
// For each specialty the applicant selected: is its package given to them, or
// unavailable — and why. A package is given only WHOLE (Job Description and
// Skills Checklist), only when every document has an approved source for the
// applicant's position (never one held for it, e.g. "Registered Nurse"
// wording for an NP), and only when every document is live and active here.
// An unavailable package is never marked complete and never partly given.
//
// UAT behaviour (PCS decision, Dec 2026): an unavailable package does NOT stop
// onboarding — the applicant completes what is available and continues, and
// the gap stays identifiable (here, in the submission record and in Admin).
// Production may need the stricter rule (see docs/PCS_FORMS_UAT_RELEASE.md).

export type SpecialtyUnavailableReason =
  /** The registry has no PCS source for one of the package documents. */
  | 'missing_source'
  /** A source exists but PCS hasn't approved it for this position (activationHeldFor). */
  | 'not_approved_for_position'
  /** Prepared but not live: source content incomplete or incorrect, awaiting PCS. */
  | 'not_live'
  /** Live, but not active in this environment's configuration. */
  | 'not_active';

export interface SpecialtyPackageCoverage {
  /** The specialty code (SPECIALTY_OPTIONS). */
  specialty: string;
  status: 'assigned' | 'unavailable';
  /** The package forms given (Job Description first) — empty when unavailable. */
  formIds: string[];
  reason: SpecialtyUnavailableReason | null;
}

export const SPECIALTY_UNAVAILABLE_REASON_LABELS: Readonly<Record<SpecialtyUnavailableReason, string>> = {
  missing_source: 'No PCS source form yet',
  not_approved_for_position: 'Not approved for this position',
  not_live: 'Source not yet approved for use',
  not_active: 'Not active in this environment',
};

/** The display label of a specialty code. */
export const specialtyLabel = (code: string) => SPECIALTY_OPTIONS.find((o) => o.value === code)?.label ?? code;

/** One entry per active specialty, in the order the applicant sees them; [] when specialty packages are off or no position is chosen. */
export function specialtyPackageCoverage(formData: FormDataLike, activation: Pick<PcsFormsActivation, 'formIds' | 'specialtyPackages'>): SpecialtyPackageCoverage[] {
  if (!activation.specialtyPackages) return [];
  const application = normalizeEmploymentApplication(formData?.employmentApplication);
  const position = application.positionApplied;
  if (!POSITION_OPTIONS.some((o) => o.value === position)) return [];
  return activeSpecialtySelections(position, application.specialtyPreference).map((specialty): SpecialtyPackageCoverage => {
    const catalogue = packageCatalogue(position, specialty);
    const documents = PACKAGE_DOCUMENTS.map((category) => catalogue.find((f) => f.category === category));
    const unavailable = (reason: SpecialtyUnavailableReason): SpecialtyPackageCoverage => ({ specialty, status: 'unavailable', formIds: [], reason });
    if (documents.some((f) => !f || !f.source)) return unavailable('missing_source');
    const forms = documents.filter((f): f is OnboardingFormDefinition => !!f);
    if (forms.some((f) => heldFor(f, position))) return unavailable('not_approved_for_position');
    if (forms.some((f) => f.live !== true)) return unavailable('not_live');
    if (forms.some((f) => !activation.formIds.includes(f.id))) return unavailable('not_active');
    return { specialty, status: 'assigned', formIds: forms.map((f) => f.id), reason: null };
  });
}

/** The one informational line for the applicant about selected specialties whose forms aren't available — or null. */
export function unavailableSpecialtiesNotice(coverage: readonly SpecialtyPackageCoverage[]): string | null {
  const names = coverage.filter((c) => c.status === 'unavailable').map((c) => specialtyLabel(c.specialty));
  if (names.length === 0) return null;
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `The specialty forms for ${list} aren't available in the app yet, so they aren't included below. You can complete the forms listed here and continue.`;
}

// ── What stops the PCS Forms step ────────────────────────────────────────────

/** The one assignment problem that stops the step: a position that needs a specialty but none is selected. */
export type PcsFormsAssignmentIssue = 'no_specialty';

export const ASSIGNMENT_ISSUE_MESSAGES: Readonly<Record<PcsFormsAssignmentIssue, string>> = {
  no_specialty: 'Choose your specialty in Applicant Details so we can assign your specialty forms.',
};

/** With specialty packages on, whether the applicant has no active specialty to assign packages for. Unavailable packages are NOT an issue (see specialtyPackageCoverage). */
export function pcsFormsAssignmentIssue(formData: FormDataLike, activation: Pick<PcsFormsActivation, 'formIds' | 'specialtyPackages'>): PcsFormsAssignmentIssue | null {
  if (!activation.specialtyPackages) return null;
  const application = normalizeEmploymentApplication(formData?.employmentApplication);
  if (!POSITION_OPTIONS.some((o) => o.value === application.positionApplied)) return null;
  return activeSpecialtySelections(application.positionApplied, application.specialtyPreference).length === 0 ? 'no_specialty' : null;
}

/** Errors for the PCS Forms step: every required live form assigned to the
 * applicant must be signed on its current source version. */
export function validatePcsForms(formData: FormDataLike, activeFormIds: readonly string[], opts: { specialtyPackages?: boolean } = {}): Record<string, string> {
  const errors: Record<string, string> = {};
  const issue = pcsFormsAssignmentIssue(formData, { formIds: activeFormIds, specialtyPackages: opts.specialtyPackages === true });
  if (issue) errors._specialty = ASSIGNMENT_ISSUE_MESSAGES[issue];
  for (const form of liveAssignedForms(formData, activeFormIds)) {
    if (!REQUIRED.includes(form.requirement)) continue;
    const status = pcsFormStatus(form, formData);
    if (status === 'not_started') errors[form.id] = `Read and sign the ${form.title} to continue.`;
    else if (status === 'needs_resign') errors[form.id] = `The ${form.title} has been updated. Please review and sign it again.`;
  }
  return errors;
}

/** Signed / total for the required live forms assigned to the applicant. */
export function pcsFormsProgress(formData: FormDataLike, activeFormIds: readonly string[], opts: { specialtyPackages?: boolean } = {}): { completed: number; total: number } {
  const required = liveAssignedForms(formData, activeFormIds).filter((f) => REQUIRED.includes(f.requirement));
  // No specialty chosen (where one is needed) counts as one outstanding item.
  const pending = pcsFormsAssignmentIssue(formData, { formIds: activeFormIds, specialtyPackages: opts.specialtyPackages === true }) ? 1 : 0;
  return { completed: required.filter((f) => pcsFormStatus(f, formData) === 'signed').length, total: required.length + pending };
}
