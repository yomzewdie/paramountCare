// Critical Care (ICU) RN Skills Checklist [Revised 01/18/2023], source v1 —
// sections, groups, items, rating scale, attestation and the PCS
// Representative line, extracted from the source PDF itself (text and
// positions), never retyped. Source spellings are kept exactly
// ("Asses for Edema", "MEDICATOINS", "hemodylaysis").
import type { ChecklistContent } from '../formContent';

export const ICU_SKILLS_CHECKLIST_V1: ChecklistContent = {
 "kind": "skills_checklist",
 "title": "CRITICAL CARE RN SKILLS CHECKLIST",
 "instructions": "Please CIRCLE your level of experience (0, 1, 2, or 3)",
 "ratingScale": [
  {
   "value": "0",
   "label": "THEORY ONLY"
  },
  {
   "value": "1",
   "label": "LIMITED"
  },
  {
   "value": "2",
   "label": "CONFIDENT"
  },
  {
   "value": "3",
   "label": "VERY CONFIDENT"
  }
 ],
 "sections": [
  {
   "id": "a",
   "title": "A. GENERAL",
   "items": [
    {
     "id": "a01",
     "label": "Admit unstable patient"
    },
    {
     "id": "a02",
     "label": "Transport ICU patient within hospital for testing"
    },
    {
     "id": "a03",
     "label": "Start peripheral IV"
    },
    {
     "id": "a04",
     "label": "Isolation technique"
    }
   ]
  },
  {
   "id": "b",
   "title": "B. CARDIOVASCULAR",
   "items": [
    {
     "id": "b01",
     "label": "Auscultation of heart sounds"
    },
    {
     "id": "b02",
     "label": "Identify and interpret arrhythmias"
    },
    {
     "id": "b03",
     "label": "Basic 12 lead EKG interpretation"
    },
    {
     "id": "b04",
     "label": "Assess for peripheral pulses, capillary refill, skin color and temperature"
    },
    {
     "id": "b05",
     "label": "Asses for Edema"
    },
    {
     "id": "b06",
     "label": "Assist, and actively participate in cardiopulmonary resuscitation"
    },
    {
     "id": "b07",
     "label": "Assist with cardioversion/defibrillation"
    },
    {
     "id": "b08",
     "label": "Identify pacemaker malfunction"
    },
    {
     "id": "b09",
     "label": "Assist with arterial line insertion"
    },
    {
     "id": "b10",
     "label": "Remove arterial line"
    },
    {
     "id": "b11",
     "label": "Assist with Swan Ganz insertion"
    },
    {
     "id": "b12",
     "label": "Patient with arterial line",
     "group": "Knowledge and care of:"
    },
    {
     "id": "b13",
     "label": "Patient with Swan Ganz",
     "group": "Knowledge and care of:"
    },
    {
     "id": "b14",
     "label": "Patient with acute myocardial infarction (MI)",
     "group": "Knowledge and care of:"
    },
    {
     "id": "b15",
     "label": "Patient with acute heart failure",
     "group": "Knowledge and care of:"
    },
    {
     "id": "b16",
     "label": "Patient with temporary pacing or transcutaneous cardiac pacing (TCP)",
     "group": "Knowledge and care of:"
    },
    {
     "id": "b17",
     "label": "Patient with Automatic Implantable Cardioverter defibrillator (AICD)",
     "group": "Knowledge and care of:"
    },
    {
     "id": "b18",
     "label": "Patient post-op cardiac surgery",
     "group": "Knowledge and care of:"
    },
    {
     "id": "b19",
     "label": "Patient pre and post cardiac catheterization",
     "group": "Knowledge and care of:"
    },
    {
     "id": "b20",
     "label": "Patient pre and post PTCA/Stent/Atherectomy",
     "group": "Knowledge and care of:"
    },
    {
     "id": "b21",
     "label": "Patient with Intra-aortic balloon pump (IABP)",
     "group": "Knowledge and care of:"
    }
   ]
  },
  {
   "id": "c",
   "title": "C. PULMONARY",
   "items": [
    {
     "id": "c01",
     "label": "Breath Sounds",
     "group": "Assess"
    },
    {
     "id": "c02",
     "label": "Respiratory effort and rate",
     "group": "Assess"
    },
    {
     "id": "c03",
     "label": "O2 saturation",
     "group": "Assess"
    },
    {
     "id": "c04",
     "label": "Skin/Nail bed color",
     "group": "Assess"
    },
    {
     "id": "c05",
     "label": "Sputum (Color/Character)",
     "group": "Assess"
    },
    {
     "id": "c06",
     "label": "Ventilator settings",
     "group": "Assess"
    },
    {
     "id": "c07",
     "label": "Nasal Cannula",
     "group": "O2 administration via"
    },
    {
     "id": "c08",
     "label": "Mask",
     "group": "O2 administration via"
    },
    {
     "id": "c09",
     "label": "Use of Ambubag"
    },
    {
     "id": "c10",
     "label": "Use of Nasopharyngeal/Oropharyngeal Airway"
    },
    {
     "id": "c11",
     "label": "Assist in intubation"
    },
    {
     "id": "c12",
     "label": "Interpretation of ABG"
    },
    {
     "id": "c13",
     "label": "Patient with Mechanical ventilator",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "c14",
     "label": "Patient with ARDS/PEEP Therapy",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "c15",
     "label": "Patient with Chest Tube",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "c16",
     "label": "Patient with Tracheostomy",
     "group": "Knowledge and Care of:"
    }
   ]
  },
  {
   "id": "d",
   "title": "D. NEUROLOGICAL",
   "items": [
    {
     "id": "d01",
     "label": "LOC",
     "group": "Assess:"
    },
    {
     "id": "d02",
     "label": "GCS",
     "group": "Assess:"
    },
    {
     "id": "d03",
     "label": "Sensory, Motor, and Speech",
     "group": "Assess:"
    },
    {
     "id": "d04",
     "label": "Pupillary responses",
     "group": "Assess:"
    },
    {
     "id": "d05",
     "label": "Patient with ICP monitoring",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "d06",
     "label": "Neurological post-op patient",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "d07",
     "label": "Patient with acute stroke",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "d08",
     "label": "Patient in Coma",
     "group": "Knowledge and Care of:"
    }
   ]
  },
  {
   "id": "e",
   "title": "E. GI/RENAL/ENDOCRINE",
   "items": [
    {
     "id": "e01",
     "label": "Bowel Sounds",
     "group": "Assess:"
    },
    {
     "id": "e02",
     "label": "Appearance/Character of urine and stool",
     "group": "Assess:"
    },
    {
     "id": "e03",
     "label": "Symptoms of hyper/hypoglycemia",
     "group": "Assess:"
    },
    {
     "id": "e04",
     "label": "Fluid intake and urine output",
     "group": "Assess:"
    },
    {
     "id": "e05",
     "label": "Insertion of nasogastric tube"
    },
    {
     "id": "e06",
     "label": "Patient with GI Bleed",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "e07",
     "label": "Patient with hemodylaysis",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "e08",
     "label": "Patient with DKA",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "e09",
     "label": "Patient with TPN",
     "group": "Knowledge and Care of:"
    },
    {
     "id": "e10",
     "label": "Patient with enteral nutrition",
     "group": "Knowledge and Care of:"
    }
   ]
  },
  {
   "id": "f",
   "title": "F. MEDICATOINS",
   "items": [
    {
     "id": "f01",
     "label": "Titrate vasoactive drugs"
    },
    {
     "id": "f02",
     "label": "Calculate mcg/min and mcg/kg/min"
    },
    {
     "id": "f03",
     "label": "Use IV infusion pump to calculate drug doses"
    },
    {
     "id": "f04",
     "label": "Use PCA pump"
    },
    {
     "id": "f05",
     "label": "Use epidural pump"
    },
    {
     "id": "f06",
     "label": "Administer IV dopamine"
    },
    {
     "id": "f07",
     "label": "Administer IV norepinephrine (Levophed)"
    },
    {
     "id": "f08",
     "label": "Administer IV phenylephrine (Neo-Synephrine)"
    },
    {
     "id": "f09",
     "label": "Administer IV nitroglycerine"
    },
    {
     "id": "f10",
     "label": "Administer IV nitroprusside (Nipride)"
    },
    {
     "id": "f11",
     "label": "Administer IV dobutamine (Dobutrex)"
    },
    {
     "id": "f12",
     "label": "Administer IV milrinone (Primacor)"
    },
    {
     "id": "f13",
     "label": "Administer IV metoprolol (Lopressor)"
    },
    {
     "id": "f14",
     "label": "Administer IV lidocaine"
    },
    {
     "id": "f15",
     "label": "Administer IV amiodarone (Cordarone)"
    },
    {
     "id": "f16",
     "label": "Administer IV adenosine"
    },
    {
     "id": "f17",
     "label": "Administer IV diltiazem (Cardizem)"
    },
    {
     "id": "f18",
     "label": "Administer IV esmolol (Brevibloc)"
    },
    {
     "id": "f19",
     "label": "Administer IV verapamil"
    },
    {
     "id": "f20",
     "label": "Administer IV ibutilide"
    },
    {
     "id": "f21",
     "label": "Administer IV atropine"
    },
    {
     "id": "f22",
     "label": "Administer IV thrombolytics (TPA, streptokinase)"
    },
    {
     "id": "f23",
     "label": "Administer IV heparin"
    },
    {
     "id": "f24",
     "label": "Administer IV GP llb/llla inhibitors (ReoPro, Aggrastat, Integrilin)"
    },
    {
     "id": "f25",
     "label": "Administer IV benzodiazepines (Valium, Versed, Ativan)"
    },
    {
     "id": "f26",
     "label": "Administer IV Propofol (Diprivan)"
    },
    {
     "id": "f27",
     "label": "Administer IV neuromuscular blocking agents (Pavulon, Norcuron)"
    },
    {
     "id": "f28",
     "label": "Administer IV morphine"
    }
   ]
  },
  {
   "id": "g",
   "title": "G. PAIN/WOUND MANAGEMENT",
   "items": [
    {
     "id": "g01",
     "label": "Assess pain level/tolerance"
    },
    {
     "id": "g02",
     "label": "Care of patient with anesthesia/analgesia"
    },
    {
     "id": "g03",
     "label": "Care of patient with IV conscious sedation"
    },
    {
     "id": "g04",
     "label": "Care of patient with narcotic analgesia"
    },
    {
     "id": "g05",
     "label": "Care of patient with patient controlled analgesia (PCA pump)"
    },
    {
     "id": "g06",
     "label": "Assess wound status/ healing"
    },
    {
     "id": "g07",
     "label": "Care of patient with air fluidized, low air loss beds"
    },
    {
     "id": "g08",
     "label": "Care of patient with sterile dressing changes"
    },
    {
     "id": "g09",
     "label": "Care of patient with burns"
    },
    {
     "id": "g10",
     "label": "Care of patient with pressure sores/staged decubitus ulcers"
    }
   ]
  }
 ],
 "attestation": "The information I have given is true and accurate to the best of my knowledge. I hereby authorize Paramount Care Staffing LLC to release this Critical Care RN Skills Checklist to their Client facilities in consideration of my assignment to work at those facilities.",
 "reviewerLine": "Reviewed by PCS Representative"
};
