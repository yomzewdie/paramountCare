import { defaultEmploymentApplicationData } from './employmentApplication';
import type { I9DocumentReuse } from './documentAttachments';
import type { PcsFormDraft, PcsFormSignature } from './forms';

// ── Personal Info ─────────────────────────────────────────────────────────────
export interface PersonalInfo {
  firstName: string;
  lastName: string;
  middleInitial: string;   // I-9 Section 1
  otherLastNames: string;  // I-9 Section 1 — maiden name, alias, etc.
  /** Canonical YYYY-MM-DD (shown/typed as MM/DD/YYYY). Required; the
   * applicant must be at least 18 (validation.ts). Pre-fills the I-9. */
  dateOfBirth: string;
  email: string;
  phone: string;
  address: string;
  aptNumber: string;
  city: string;
  state: string;
  zip: string;
}

// ── I-9 (2024) Section 1 ─────────────────────────────────────────────────────
export type CitizenshipStatus =
  | 'citizen'
  | 'noncitizen_national'
  | 'lawful_permanent_resident'
  | 'alien_authorized'
  | '';

export type AlienWorkAuthType = 'arn' | 'i94' | 'passport' | '';

export type I9SignatureType = 'drawn' | 'typed' | '';

export interface I9Data {
  // Section 1 personal identity — entered directly in the I-9 (seeded from personal info step)
  firstName: string;
  lastName: string;
  middleInitial: string;
  otherLastNames: string;
  address: string;
  aptNumber: string;
  city: string;
  state: string;
  zip: string;
  email: string;
  phone: string;
  // Identity verification fields
  dateOfBirth: string;                // MM/DD/YYYY — required for I-9 Section 1
  ssn: string;                        // optional — required if employer uses E-Verify
  citizenshipStatus: CitizenshipStatus;
  // Lawful Permanent Resident
  alienRegistrationNumber: string;
  // Alien Authorized to Work
  alienWorkAuthExpiration: string;    // date or "N/A"
  alienWorkAuthType: AlienWorkAuthType;
  alienNumber: string;                // (a) Alien Registration Number / USCIS Number
  i94Number: string;                  // (b) Form I-94 Admission Number
  foreignPassportNumber: string;      // (c) Foreign Passport Number
  foreignPassportCountry: string;     // (c) Country of Issuance
  // Inline signature — the employee signs directly within the I-9 step.
  // Signing IS the attestation; no separate checkbox needed.
  i9SignatureDataUrl: string;         // base64 PNG data URL (drawn) or empty string
  i9SignatureType: I9SignatureType;
  i9TypedSignature: string;           // full legal name when type mode is used
  i9SignedDate: string;               // MM/DD/YYYY — auto-set when signature is captured
}

// ── Employment Application ("Applicant Details") ────────────────────────────
// Source: Paramount Care Staffing Application for Employment.
//
// Resume-first onboarding: work history (employers, titles, dates) is not
// collected as structured fields — the uploaded resume
// (`OnboardingFormData.resumeDocument`) replaces it. What remains here is only
// what a resume cannot reliably supply and Paramount still needs structured:
// placement preferences, the qualification summary (total years, clinical
// areas), license details for verification, eligibility/background
// disclosures, and an emergency contact. Fields marked "Legacy" below were collected before
// that change; they are never asked, required, or defaulted anymore, but
// older sessions and submitted applications still hold them and remain
// readable.
export interface EmploymentApplicationData {
  // Position applied for — option lists live in employmentApplication.ts.
  // `string`/`string[]` rather than literal unions on purpose: stored
  // sessions and submitted payloads can still hold pre-UAT legacy values,
  // which normalizeEmploymentApplication() reads safely.
  positionApplied: string;         // canonical applicant position: 'CNA' | 'LVN' | 'RN' | 'NP'
  specialtyPreference: string[];   // where the applicant WANTS to work: codes from SPECIALTY_CODES_BY_POSITION (multi-select); ['cna'] for a CNA. Legacy: free-text string
  shiftPreference: string[];       // 'am' | 'mid' | 'pm' (multi-select). Legacy: 'day' | 'evening' | 'night' | 'any'
  employmentType: string[];        // 'per_diem_assignment' | 'travel_assignment' (multi-select). Legacy: one string, incl. 'full_time' | 'part_time' | 'per_diem'
  availableStartDate: string;      // YYYY-MM-DD, optional

  // Qualification summary — applicant-entered, never derived from the resume.
  totalYearsExperience: string;    // total years of professional experience, e.g. '1' or '2.5'; minimums per position in employmentApplication.ts
  primaryClinicalSpecialty: string[]; // clinical areas where the applicant HAS experience: codes from SPECIALTY_CODES_BY_POSITION (multi-select); ['cna'] for a CNA; may be empty at 0 years

  // Professional license — structured for license verification/credentialing
  licenseType: string;             // license/credential held: 'RN' | 'LVN' | 'NP' | 'CNA' | 'other' (distinct from positionApplied)
  licenseNumber: string;
  licenseState: string;
  licenseExpiration: string;       // canonical YYYY-MM-DD; mobile shows/accepts MM-DD-YYYY (see dates.ts)

  // Eligibility & background questions
  authorizedToWork: boolean | null;      // must be true to proceed
  hasConviction: boolean | null;
  convictionDetails: string;
  hasLicenseDiscipline: boolean | null;
  licenseDisciplineDetails: string;
  hasLicenseRevocation: boolean | null; // limited, suspended, revoked, or voluntarily relinquished
  licenseRevocationDetails: string;
  licenseRevocationJurisdiction: string; // state(s) where action occurred — optional
  licenseRevocationDate: string;         // approximate date — optional, YYYY-MM-DD
  underInvestigation: boolean | null;

  // Emergency contact
  emergencyContactName: string;
  emergencyContactRelationship: string;
  emergencyContactPhone: string;

  // ── Legacy (manual work-history application) — read-only ─────────────────
  /** @deprecated Legacy only — replaced by totalYearsExperience. */
  yearsExperience?: string;
  /** @deprecated Legacy only — replaced by primaryClinicalSpecialty. Specialty code or 'other'; older values may be free text. */
  primarySpecialty?: string;
  /** @deprecated Legacy only — accompanies primarySpecialty === 'other'. */
  primarySpecialtyOther?: string;
  /** @deprecated Legacy only — covered by the resume. */
  currentlyEmployed?: boolean | null;
  /** @deprecated Legacy only — Paramount's own records answer this. */
  previouslyWorkedHere?: boolean | null;
  /** @deprecated Legacy only — the CPR/BLS card is a required upload in the documents step. */
  hasCPR?: boolean;
  /** @deprecated Legacy only. */
  cprCertNumber?: string;
  /** @deprecated Legacy only. */
  cprExpiration?: string;
}

// ── Employment Reference Check ────────────────────────────────────────────────
// Source: Paramount Care Staffing Employment Reference Check forms
// One instance per step ID (e.g. 'employment_ref_1', 'employment_ref_2').
//
// Resume-first onboarding: a reference is now just WHO Paramount should
// contact and the applicant's permission to contact them. The employment
// itself (position held, dates, employer location) is on the resume, and
// rehire eligibility is what the reference check verifies with the
// supervisor directly. Legacy fields are kept readable, never collected.
export interface EmploymentReference {
  supervisorName: string;              // Supervisor's Name
  supervisorTitle: string;             // Supervisor's title
  employerName: string;                // Facility / employer where the applicant reported to them
  supervisorPhone: string;             // Tel No.
  supervisorEmail?: string;            // Optional — validated only when provided
  permissionGranted: boolean;          // Applicant permission to contact / release information

  // ── Legacy (manual work-history reference) — read-only ───────────────────
  /** @deprecated Legacy only — covered by the resume. */
  positionHeld?: string;
  /** @deprecated Legacy only — covered by the resume. */
  employmentDateFrom?: string;
  /** @deprecated Legacy only — covered by the resume. */
  employmentDateTo?: string;
  /** @deprecated Legacy only — covered by the resume. */
  employerCity?: string;
  /** @deprecated Legacy only — covered by the resume. */
  employerState?: string;
  /** @deprecated Legacy only (replaced by supervisorTitle before resume-first). */
  reasonForLeaving?: string;
  /** @deprecated Legacy only — verified with the reference during the reference check. */
  eligibleForRehire?: boolean | null;
  /** @deprecated Legacy only. */
  rehireDetails?: string;
  /** @deprecated Legacy only. */
  comments?: string;
}

export const defaultEmploymentReference: EmploymentReference = {
  supervisorName: '',
  supervisorTitle: '',
  employerName: '',
  supervisorPhone: '',
  supervisorEmail: '',
  permissionGranted: false,
};

// ── Safety & Education ────────────────────────────────────────────────────────
// Source: Paramount Care Staffing Safety & Education Exam (25-question exam)
// Digitized as topic-level acknowledgements for the web onboarding experience
export interface SafetyEducationData {
  patientSafety: boolean;           // Patient Safety & Fall Prevention
  infectionControl: boolean;        // Infection Control & Standard Precautions
  fireSafety: boolean;              // Fire Safety & Emergency Response (RACE/PASS)
  patientRightsHipaa: boolean;      // Patient Rights, Privacy & HIPAA
  workplaceViolence: boolean;       // Workplace Violence & De-escalation
  backSafety: boolean;              // Body Mechanics & Safe Patient Handling
  hazardousMaterials: boolean;      // Hazardous Materials & Bloodborne Pathogens (OSHA)
  documentationStandards: boolean;  // Documentation & Mandatory Reporting
  examAttestation: boolean;         // Final attestation of completion
}

// ── Document Uploads ──────────────────────────────────────────────────────────
export interface UploadedFile {
  name: string;
  size: number;
  type: string;
  file?: File;               // not serializable to localStorage
  restoredFromCache?: boolean;
  objectKey?: string;        // R2 object key, set after successful upload
  uploadedAt?: string;       // ISO timestamp from the Worker, set after successful upload
}

export interface UploadedDocuments {
  // I-9 Employment Eligibility — List A OR (List B + List C)
  listA: UploadedFile | null;       // List A: Passport, Green Card, EAD, etc.
  listB: UploadedFile | null;       // List B: Driver's License, State ID
  listC: UploadedFile | null;       // List C: Social Security Card, Birth Certificate
  // Professional Credentials
  nursingLicense: UploadedFile | null;
  cprCertification: UploadedFile | null;
  // Paramount Care Identity Documents (its own onboarding requirement, not
  // the I-9 selection above). Optional in the type: sessions and applications
  // from before this requirement simply don't have them.
  driversLicense?: UploadedFile | null;
  socialSecurityCard?: UploadedFile | null;
}

// ── IRS W-4 (2026) ────────────────────────────────────────────────────────────
// Employee's Withholding Certificate — employee-filled sections only.
// Employer sections (name/address, EIN, first date of employment) are
// completed by Paramount Care Staffing and are NOT collected here.
// Verified against the bundled `frontend/public/forms/w4-2026.pdf` template
// (Official Forms Audit, W-4 template/version follow-up): the file's own
// printed text, embedded metadata, and AcroForm field set all confirm this
// is the genuine 2026 revision (Cat. No. 10220Q), not the 2024 revision the
// old filename implied.
export type W4FilingStatus = 'single_mfs' | 'mfj_qss' | 'hoh' | '';

export interface W4Data {
  // Step 1 — Personal Information
  firstNameMI: string;     // First name and middle initial (1a)
  lastName: string;        // Last name (1b)
  ssn: string;             // Social security number
  address: string;         // Home address (number and street or rural route)
  cityStateZip: string;    // City or town, state, and ZIP code
  // Step 1(c) checkbox selection — required UNLESS exemptFromWithholding is
  // true, per the form's own instructions (see that field's doc comment).
  filingStatus: W4FilingStatus;

  // Step 2 — Multiple Jobs or Spouse Works (optional)
  multipleJobs: boolean;   // Box 2(c): checked when this step applies

  // Step 3 — Claim Dependent and Other Credits (optional, dollar amounts)
  qualifyingChildren: string;  // $ — qualifying children under 17 × $2,200 (2026 amount; was $2,000 through the 2024 revision)
  otherDependents: string;     // $ — other dependents × $500
  totalDependents: string;     // $ — add the amounts above

  // Step 4 — Other Adjustments (optional, dollar amounts)
  otherIncome: string;         // 4(a) — other income not from jobs
  deductions: string;          // 4(b) — deductions (if exceeding standard deduction)
  extraWithholding: string;    // 4(c) — extra withholding each pay period

  // "Exempt from withholding" declaration (AcroForm field c1_3[0], printed
  // directly below Step 4 and above Step 5 on the real form). Per the form's
  // own instructions: to claim exemption, certify both IRS conditions by
  // checking this box, then complete ONLY Steps 1(a), 1(b), and 5 — Step
  // 1(c) (filingStatus) and Steps 2-4 are not required in that case (see
  // validateW4 in validation.ts). Checking this box does not itself clear
  // any previously entered Step 2-4 or filingStatus values — see
  // validateW4's own doc comment for why.
  exemptFromWithholding: boolean;

  // Step 5 — Sign Here
  typedSignature: string;      // Employee's electronic typed signature
  signedDate: string;          // MM/DD/YYYY — auto-set when signature is entered
}

export const defaultW4Data: W4Data = {
  firstNameMI: '',
  lastName: '',
  ssn: '',
  address: '',
  cityStateZip: '',
  filingStatus: '',
  multipleJobs: false,
  qualifyingChildren: '',
  otherDependents: '',
  totalDependents: '',
  otherIncome: '',
  deductions: '',
  extraWithholding: '',
  exemptFromWithholding: false,
  typedSignature: '',
  signedDate: '',
};

// ── Direct Deposit Authorization ────────────────────────────────────────────
// Source: Paramount Care Staffing "Business Payroll Services — Direct
// Deposit Authorization" form (Wells Fargo BPS-OP-CDDA-041709 template),
// page 17 of the Paramount onboarding/DocuSign packet. Every field below
// exists on that form; the routing-number format is the ONLY validation
// rule the source states (9 digits, must begin with 0, 1, 2, or 3 — no ABA
// checksum). A second bank account ("4. Additional Bank Information") is
// explicitly supported by the source form as an optional split deposit.
export type BankAccountType = 'checking' | 'savings' | '';
export type DepositAllocationType = 'percentage' | 'dollar' | '';

export interface DirectDepositBankAccount {
  bankName: string;
  accountType: BankAccountType;
  routingNumber: string;         // 9 digits, must begin with 0/1/2/3
  accountNumber: string;
  depositType: DepositAllocationType;
  depositAmount: string;         // percentage (e.g. "100") or dollar amount, depending on depositType
}

export const defaultDirectDepositBankAccount: DirectDepositBankAccount = {
  bankName: '',
  accountType: '',
  routingNumber: '',
  accountNumber: '',
  depositType: '',
  depositAmount: '',
};

export interface DirectDepositData {
  // "2. Employee Information" — prefillable from Personal Info
  lastName: string;
  firstName: string;
  middleInitial: string;
  employeeId: string;            // Employee Identification Number — employer/HR-assigned, optional

  // "3. Bank Information" — primary account, required
  primaryAccount: DirectDepositBankAccount;
  // "4. Additional Bank Information" — second account, optional split deposit
  additionalAccount: DirectDepositBankAccount;

  // "5. Authorization Agreement For Direct Deposit"
  typedSignature: string;
  signedDate: string;
}

export const defaultDirectDepositData: DirectDepositData = {
  lastName: '',
  firstName: '',
  middleInitial: '',
  employeeId: '',
  primaryAccount: { ...defaultDirectDepositBankAccount },
  additionalAccount: { ...defaultDirectDepositBankAccount },
  typedSignature: '',
  signedDate: '',
};

// ── Signature ─────────────────────────────────────────────────────────────────
export interface SignatureData {
  signatureDataUrl: string | null;
  typedName: string;
  signedDate: string;
}

// ── Acknowledgement entries (one per acknowledgement/gov_form step) ───────────
export interface AcknowledgementEntry {
  checked: boolean;
  typedSignature: string;    // full legal name — required when step.config.requiresSignature
  signedAt: string;          // ISO timestamp — set when signature is captured
  // Vaccine declination steps only (when step.config.hasDeclination === true)
  decision?: 'declining' | 'providing_proof' | null;
}

// ── Composite form data ───────────────────────────────────────────────────────
export interface OnboardingFormData {
  personalInfo: PersonalInfo;
  employmentApplication: EmploymentApplicationData;
  i9Data: I9Data;
  w4Data: W4Data;
  /** Keyed by step ID (e.g. 'employment_ref_1', 'employment_ref_2'). */
  employmentReferences: Record<string, EmploymentReference>;
  safetyEducation: SafetyEducationData;
  uploadedDocuments: UploadedDocuments;
  signatureData: SignatureData;
  /** Keyed by step ID — covers all acknowledgement, government_form, and internal_form steps. */
  acknowledgements: Record<string, AcknowledgementEntry>;
  /** Vaccination proof uploads — keyed by vaccine step ID (e.g. 'hep_b_declination'). */
  vaccineProofDocuments: Record<string, UploadedFile | null>;
  directDepositData: DirectDepositData;
  /** The applicant's resume — the whole "About You & Work History" phase
   * (packets.ts `resume` step, upload slot doc_type `applicant_resume`).
   * Like every other document field, only ever set by the Worker's
   * ownership-verified association route. Kept as its own top-level key
   * (not inside `uploadedDocuments`, which the documents step saves as a
   * whole) so a later structured-extraction feature can sit beside it
   * without touching this field. */
  resumeDocument: UploadedFile | null;
  /** Bank account verification required by the Direct Deposit Authorization
   * source form — a voided check, or another bank document / banking-app
   * screenshot showing the routing and account numbers. (The upload slot's
   * doc_type stays `direct_deposit_voided_check` for stored-data compatibility.) */
  directDepositProofDocument: UploadedFile | null;
  /** The full attachment list of any document requirement holding two or more
   * files, keyed by doc_type; each requirement's own field above always holds
   * its first attachment. Server-owned — see documentAttachments.ts. */
  documentAttachments?: Record<string, UploadedFile[]>;
  /** I-9 List B / List C slots the applicant chose to fill with an upload from
   * the Identity Documents step. Server-owned — see documentAttachments.ts. */
  i9DocumentReuse?: I9DocumentReuse;
  /** Server-owned: the applicant's signatures on live PCS forms (forms.ts), by form id. */
  pcsForms?: Record<string, PcsFormSignature>;
  /** Server-owned: unsigned questionnaire / checklist answers in progress, by form id. */
  pcsFormDrafts?: Record<string, PcsFormDraft>;
}

// ── Step identifier ───────────────────────────────────────────────────────────
// Deprecated: renderer now dispatches on step.type + step.subtype from PacketStep.
// Retained only for any legacy code that hasn't migrated; do not add new values.
/** @deprecated Use PacketStep.type and PacketStep.subtype for dispatch. */
export type OnboardingStep = string;

// ── Defaults ──────────────────────────────────────────────────────────────────
export const defaultFormData: OnboardingFormData = {
  personalInfo: {
    firstName: '',
    lastName: '',
    middleInitial: '',
    otherLastNames: '',
    dateOfBirth: '',
    email: '',
    phone: '',
    address: '',
    aptNumber: '',
    city: '',
    state: '',
    zip: '',
  },
  employmentApplication: defaultEmploymentApplicationData,
  i9Data: {
    firstName: '',
    lastName: '',
    middleInitial: '',
    otherLastNames: '',
    address: '',
    aptNumber: '',
    city: '',
    state: '',
    zip: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    ssn: '',
    citizenshipStatus: '',
    alienRegistrationNumber: '',
    alienWorkAuthExpiration: '',
    alienWorkAuthType: '',
    alienNumber: '',
    i94Number: '',
    foreignPassportNumber: '',
    foreignPassportCountry: '',
    i9SignatureDataUrl: '',
    i9SignatureType: '',
    i9TypedSignature: '',
    i9SignedDate: '',
  },
  w4Data: defaultW4Data,
  employmentReferences: {},
  safetyEducation: {
    patientSafety: false,
    infectionControl: false,
    fireSafety: false,
    patientRightsHipaa: false,
    workplaceViolence: false,
    backSafety: false,
    hazardousMaterials: false,
    documentationStandards: false,
    examAttestation: false,
  },
  uploadedDocuments: {
    listA: null,
    listB: null,
    listC: null,
    nursingLicense: null,
    cprCertification: null,
    driversLicense: null,
    socialSecurityCard: null,
  },
  signatureData: {
    signatureDataUrl: null,
    typedName: '',
    signedDate: '',
  },
  acknowledgements: {},
  vaccineProofDocuments: {},
  directDepositData: defaultDirectDepositData,
  directDepositProofDocument: null,
  resumeDocument: null,
};
