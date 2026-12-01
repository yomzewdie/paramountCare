// Skills checklist content for the specialty packages (generated; see each file).

import { SKILLS_CHECKLIST_CNA_V1 } from './cna';
import { SKILLS_CHECKLIST_MED_SURG_V1 } from './med_surg';
import { SKILLS_CHECKLIST_TELE_DOU_V1 } from './tele_dou';
import { SKILLS_CHECKLIST_OR_V1 } from './or';
import { SKILLS_CHECKLIST_PACU_V1 } from './pacu';
import { SKILLS_CHECKLIST_L_AND_D_V1 } from './l_and_d';
import { SKILLS_CHECKLIST_NURSERY_NICU_V1 } from './nursery_nicu';
import { SKILLS_CHECKLIST_CATH_LAB_V1 } from './cath_lab';
import { SKILLS_CHECKLIST_PSYCHIATRIC_V1 } from './psychiatric';
import { SKILLS_CHECKLIST_RRT_V1 } from './rrt';
import { SKILLS_CHECKLIST_XRAY_TECH_V1 } from './xray_tech';
import { SKILLS_CHECKLIST_CT_TECH_V1 } from './ct_tech';
import { SKILLS_CHECKLIST_CST_V1 } from './cst';
import { SKILLS_CHECKLIST_ANESTHESIA_TECH_V1 } from './anesthesia_tech';
import type { ChecklistContent } from '../../formContent';

/** Source version 1 of each specialty skills checklist, by form id. */
export const SPECIALTY_CHECKLISTS_V1: Readonly<Record<string, ChecklistContent>> = {
  skills_checklist_cna: SKILLS_CHECKLIST_CNA_V1,
  skills_checklist_med_surg: SKILLS_CHECKLIST_MED_SURG_V1,
  skills_checklist_tele_dou: SKILLS_CHECKLIST_TELE_DOU_V1,
  skills_checklist_or: SKILLS_CHECKLIST_OR_V1,
  skills_checklist_pacu: SKILLS_CHECKLIST_PACU_V1,
  skills_checklist_l_and_d: SKILLS_CHECKLIST_L_AND_D_V1,
  skills_checklist_nursery_nicu: SKILLS_CHECKLIST_NURSERY_NICU_V1,
  skills_checklist_cath_lab: SKILLS_CHECKLIST_CATH_LAB_V1,
  skills_checklist_psychiatric: SKILLS_CHECKLIST_PSYCHIATRIC_V1,
  skills_checklist_rrt: SKILLS_CHECKLIST_RRT_V1,
  skills_checklist_xray_tech: SKILLS_CHECKLIST_XRAY_TECH_V1,
  skills_checklist_ct_tech: SKILLS_CHECKLIST_CT_TECH_V1,
  skills_checklist_cst: SKILLS_CHECKLIST_CST_V1,
  skills_checklist_anesthesia_tech: SKILLS_CHECKLIST_ANESTHESIA_TECH_V1,
};
