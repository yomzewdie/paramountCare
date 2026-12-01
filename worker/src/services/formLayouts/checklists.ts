// Skills checklist layouts — one circle per rating per item, generated from
// the source PDFs' own text positions (each circle is centred on the printed
// number the source asks the applicant to circle), plus the applicant
// signature/date and the PCS Representative line (reviewerPlacements, stamped
// only on the staff signoff copy).
import type { FormLayout } from '../formPdf';

/** Critical Care (ICU) RN Skills Checklist [Revised 01/18/2023], v1 — 97 items x 4 ratings. */
export const ICU_SKILLS_CHECKLIST_LAYOUT_V1: FormLayout = {
 "formId": "skills_checklist_icu",
 "sourceVersion": 1,
 "placements": [
  {
   "kind": "text",
   "field": "applicantName",
   "page": 1,
   "x": 136,
   "y": 646,
   "maxWidth": 245
  },
  {
   "kind": "circle",
   "field": "rating:a01=0",
   "page": 1,
   "x": 434.3,
   "y": 494.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a01=1",
   "page": 1,
   "x": 482.3,
   "y": 494.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a01=2",
   "page": 1,
   "x": 530.3,
   "y": 494.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a01=3",
   "page": 1,
   "x": 578.3,
   "y": 494.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a02=0",
   "page": 1,
   "x": 434.3,
   "y": 478.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a02=1",
   "page": 1,
   "x": 482.3,
   "y": 478.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a02=2",
   "page": 1,
   "x": 530.3,
   "y": 478.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a02=3",
   "page": 1,
   "x": 578.3,
   "y": 478.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a03=0",
   "page": 1,
   "x": 434.3,
   "y": 463.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a03=1",
   "page": 1,
   "x": 482.3,
   "y": 463.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a03=2",
   "page": 1,
   "x": 530.3,
   "y": 463.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a03=3",
   "page": 1,
   "x": 578.3,
   "y": 463.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a04=0",
   "page": 1,
   "x": 434.3,
   "y": 447.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a04=1",
   "page": 1,
   "x": 482.3,
   "y": 447.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a04=2",
   "page": 1,
   "x": 530.3,
   "y": 447.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:a04=3",
   "page": 1,
   "x": 578.3,
   "y": 447.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b01=0",
   "page": 1,
   "x": 434.3,
   "y": 401.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b01=1",
   "page": 1,
   "x": 482.3,
   "y": 401.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b01=2",
   "page": 1,
   "x": 530.3,
   "y": 401.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b01=3",
   "page": 1,
   "x": 578.3,
   "y": 401.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b02=0",
   "page": 1,
   "x": 434.3,
   "y": 385.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b02=1",
   "page": 1,
   "x": 482.3,
   "y": 385.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b02=2",
   "page": 1,
   "x": 530.3,
   "y": 385.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b02=3",
   "page": 1,
   "x": 578.3,
   "y": 385.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b03=0",
   "page": 1,
   "x": 434.3,
   "y": 370.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b03=1",
   "page": 1,
   "x": 482.3,
   "y": 370.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b03=2",
   "page": 1,
   "x": 530.3,
   "y": 370.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b03=3",
   "page": 1,
   "x": 578.3,
   "y": 370.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b04=0",
   "page": 1,
   "x": 434.3,
   "y": 354.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b04=1",
   "page": 1,
   "x": 482.3,
   "y": 354.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b04=2",
   "page": 1,
   "x": 530.3,
   "y": 354.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b04=3",
   "page": 1,
   "x": 578.3,
   "y": 354.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b05=0",
   "page": 1,
   "x": 434.3,
   "y": 338.9,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b05=1",
   "page": 1,
   "x": 482.3,
   "y": 338.9,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b05=2",
   "page": 1,
   "x": 530.3,
   "y": 338.9,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b05=3",
   "page": 1,
   "x": 578.3,
   "y": 338.9,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b06=0",
   "page": 1,
   "x": 434.3,
   "y": 323.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b06=1",
   "page": 1,
   "x": 482.3,
   "y": 323.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b06=2",
   "page": 1,
   "x": 530.3,
   "y": 323.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b06=3",
   "page": 1,
   "x": 578.3,
   "y": 323.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b07=0",
   "page": 1,
   "x": 434.3,
   "y": 308.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b07=1",
   "page": 1,
   "x": 482.3,
   "y": 308.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b07=2",
   "page": 1,
   "x": 530.3,
   "y": 308.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b07=3",
   "page": 1,
   "x": 578.3,
   "y": 308.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b08=0",
   "page": 1,
   "x": 434.3,
   "y": 292.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b08=1",
   "page": 1,
   "x": 482.3,
   "y": 292.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b08=2",
   "page": 1,
   "x": 530.3,
   "y": 292.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b08=3",
   "page": 1,
   "x": 578.3,
   "y": 292.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b09=0",
   "page": 1,
   "x": 434.3,
   "y": 277.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b09=1",
   "page": 1,
   "x": 482.3,
   "y": 277.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b09=2",
   "page": 1,
   "x": 530.3,
   "y": 277.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b09=3",
   "page": 1,
   "x": 578.3,
   "y": 277.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b10=0",
   "page": 1,
   "x": 434.3,
   "y": 261.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b10=1",
   "page": 1,
   "x": 482.3,
   "y": 261.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b10=2",
   "page": 1,
   "x": 530.3,
   "y": 261.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b10=3",
   "page": 1,
   "x": 578.3,
   "y": 261.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b11=0",
   "page": 1,
   "x": 434.3,
   "y": 245.9,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b11=1",
   "page": 1,
   "x": 482.3,
   "y": 245.9,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b11=2",
   "page": 1,
   "x": 530.3,
   "y": 245.9,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b11=3",
   "page": 1,
   "x": 578.3,
   "y": 245.9,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b12=0",
   "page": 1,
   "x": 434.3,
   "y": 215.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b12=1",
   "page": 1,
   "x": 482.3,
   "y": 215.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b12=2",
   "page": 1,
   "x": 530.3,
   "y": 215.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b12=3",
   "page": 1,
   "x": 578.3,
   "y": 215.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b13=0",
   "page": 1,
   "x": 434.3,
   "y": 199.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b13=1",
   "page": 1,
   "x": 482.3,
   "y": 199.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b13=2",
   "page": 1,
   "x": 530.3,
   "y": 199.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b13=3",
   "page": 1,
   "x": 578.3,
   "y": 199.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b14=0",
   "page": 1,
   "x": 434.3,
   "y": 184.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b14=1",
   "page": 1,
   "x": 482.3,
   "y": 184.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b14=2",
   "page": 1,
   "x": 530.3,
   "y": 184.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b14=3",
   "page": 1,
   "x": 578.3,
   "y": 184.0,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b15=0",
   "page": 1,
   "x": 434.3,
   "y": 168.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b15=1",
   "page": 1,
   "x": 482.3,
   "y": 168.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b15=2",
   "page": 1,
   "x": 530.3,
   "y": 168.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b15=3",
   "page": 1,
   "x": 578.3,
   "y": 168.4,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b16=0",
   "page": 1,
   "x": 434.3,
   "y": 140.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b16=1",
   "page": 1,
   "x": 482.3,
   "y": 140.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b16=2",
   "page": 1,
   "x": 530.3,
   "y": 140.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b16=3",
   "page": 1,
   "x": 578.3,
   "y": 140.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b17=0",
   "page": 1,
   "x": 434.3,
   "y": 112.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b17=1",
   "page": 1,
   "x": 482.3,
   "y": 112.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b17=2",
   "page": 1,
   "x": 530.3,
   "y": 112.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b17=3",
   "page": 1,
   "x": 578.3,
   "y": 112.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b18=0",
   "page": 1,
   "x": 434.3,
   "y": 97.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b18=1",
   "page": 1,
   "x": 482.3,
   "y": 97.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b18=2",
   "page": 1,
   "x": 530.3,
   "y": 97.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b18=3",
   "page": 1,
   "x": 578.3,
   "y": 97.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b19=0",
   "page": 1,
   "x": 434.3,
   "y": 81.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b19=1",
   "page": 1,
   "x": 482.3,
   "y": 81.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b19=2",
   "page": 1,
   "x": 530.3,
   "y": 81.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b19=3",
   "page": 1,
   "x": 578.3,
   "y": 81.5,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b20=0",
   "page": 2,
   "x": 434.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b20=1",
   "page": 2,
   "x": 482.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b20=2",
   "page": 2,
   "x": 530.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b20=3",
   "page": 2,
   "x": 578.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b21=0",
   "page": 2,
   "x": 434.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b21=1",
   "page": 2,
   "x": 482.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b21=2",
   "page": 2,
   "x": 530.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:b21=3",
   "page": 2,
   "x": 578.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c01=0",
   "page": 2,
   "x": 434.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c01=1",
   "page": 2,
   "x": 482.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c01=2",
   "page": 2,
   "x": 530.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c01=3",
   "page": 2,
   "x": 578.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c02=0",
   "page": 2,
   "x": 434.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c02=1",
   "page": 2,
   "x": 482.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c02=2",
   "page": 2,
   "x": 530.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c02=3",
   "page": 2,
   "x": 578.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c03=0",
   "page": 2,
   "x": 434.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c03=1",
   "page": 2,
   "x": 482.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c03=2",
   "page": 2,
   "x": 530.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c03=3",
   "page": 2,
   "x": 578.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c04=0",
   "page": 2,
   "x": 434.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c04=1",
   "page": 2,
   "x": 482.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c04=2",
   "page": 2,
   "x": 530.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c04=3",
   "page": 2,
   "x": 578.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c05=0",
   "page": 2,
   "x": 434.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c05=1",
   "page": 2,
   "x": 482.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c05=2",
   "page": 2,
   "x": 530.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c05=3",
   "page": 2,
   "x": 578.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c06=0",
   "page": 2,
   "x": 434.3,
   "y": 515.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c06=1",
   "page": 2,
   "x": 482.3,
   "y": 515.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c06=2",
   "page": 2,
   "x": 530.3,
   "y": 515.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c06=3",
   "page": 2,
   "x": 578.3,
   "y": 515.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c07=0",
   "page": 2,
   "x": 434.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c07=1",
   "page": 2,
   "x": 482.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c07=2",
   "page": 2,
   "x": 530.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c07=3",
   "page": 2,
   "x": 578.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c08=0",
   "page": 2,
   "x": 434.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c08=1",
   "page": 2,
   "x": 482.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c08=2",
   "page": 2,
   "x": 530.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c08=3",
   "page": 2,
   "x": 578.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c09=0",
   "page": 2,
   "x": 434.3,
   "y": 453.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c09=1",
   "page": 2,
   "x": 482.3,
   "y": 453.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c09=2",
   "page": 2,
   "x": 530.3,
   "y": 453.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c09=3",
   "page": 2,
   "x": 578.3,
   "y": 453.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c10=0",
   "page": 2,
   "x": 434.3,
   "y": 437.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c10=1",
   "page": 2,
   "x": 482.3,
   "y": 437.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c10=2",
   "page": 2,
   "x": 530.3,
   "y": 437.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c10=3",
   "page": 2,
   "x": 578.3,
   "y": 437.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c11=0",
   "page": 2,
   "x": 434.3,
   "y": 422.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c11=1",
   "page": 2,
   "x": 482.3,
   "y": 422.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c11=2",
   "page": 2,
   "x": 530.3,
   "y": 422.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c11=3",
   "page": 2,
   "x": 578.3,
   "y": 422.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c12=0",
   "page": 2,
   "x": 434.3,
   "y": 406.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c12=1",
   "page": 2,
   "x": 482.3,
   "y": 406.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c12=2",
   "page": 2,
   "x": 530.3,
   "y": 406.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c12=3",
   "page": 2,
   "x": 578.3,
   "y": 406.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c13=0",
   "page": 2,
   "x": 434.3,
   "y": 375.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c13=1",
   "page": 2,
   "x": 482.3,
   "y": 375.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c13=2",
   "page": 2,
   "x": 530.3,
   "y": 375.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c13=3",
   "page": 2,
   "x": 578.3,
   "y": 375.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c14=0",
   "page": 2,
   "x": 434.3,
   "y": 360.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c14=1",
   "page": 2,
   "x": 482.3,
   "y": 360.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c14=2",
   "page": 2,
   "x": 530.3,
   "y": 360.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c14=3",
   "page": 2,
   "x": 578.3,
   "y": 360.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c15=0",
   "page": 2,
   "x": 434.3,
   "y": 344.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c15=1",
   "page": 2,
   "x": 482.3,
   "y": 344.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c15=2",
   "page": 2,
   "x": 530.3,
   "y": 344.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c15=3",
   "page": 2,
   "x": 578.3,
   "y": 344.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c16=0",
   "page": 2,
   "x": 434.3,
   "y": 329.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c16=1",
   "page": 2,
   "x": 482.3,
   "y": 329.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c16=2",
   "page": 2,
   "x": 530.3,
   "y": 329.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:c16=3",
   "page": 2,
   "x": 578.3,
   "y": 329.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d01=0",
   "page": 2,
   "x": 434.3,
   "y": 267.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d01=1",
   "page": 2,
   "x": 482.3,
   "y": 267.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d01=2",
   "page": 2,
   "x": 530.3,
   "y": 267.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d01=3",
   "page": 2,
   "x": 578.3,
   "y": 267.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d02=0",
   "page": 2,
   "x": 434.3,
   "y": 251.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d02=1",
   "page": 2,
   "x": 482.3,
   "y": 251.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d02=2",
   "page": 2,
   "x": 530.3,
   "y": 251.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d02=3",
   "page": 2,
   "x": 578.3,
   "y": 251.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d03=0",
   "page": 2,
   "x": 434.3,
   "y": 236.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d03=1",
   "page": 2,
   "x": 482.3,
   "y": 236.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d03=2",
   "page": 2,
   "x": 530.3,
   "y": 236.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d03=3",
   "page": 2,
   "x": 578.3,
   "y": 236.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d04=0",
   "page": 2,
   "x": 434.3,
   "y": 220.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d04=1",
   "page": 2,
   "x": 482.3,
   "y": 220.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d04=2",
   "page": 2,
   "x": 530.3,
   "y": 220.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d04=3",
   "page": 2,
   "x": 578.3,
   "y": 220.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d05=0",
   "page": 2,
   "x": 434.3,
   "y": 189.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d05=1",
   "page": 2,
   "x": 482.3,
   "y": 189.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d05=2",
   "page": 2,
   "x": 530.3,
   "y": 189.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d05=3",
   "page": 2,
   "x": 578.3,
   "y": 189.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d06=0",
   "page": 2,
   "x": 434.3,
   "y": 174.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d06=1",
   "page": 2,
   "x": 482.3,
   "y": 174.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d06=2",
   "page": 2,
   "x": 530.3,
   "y": 174.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d06=3",
   "page": 2,
   "x": 578.3,
   "y": 174.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d07=0",
   "page": 2,
   "x": 434.3,
   "y": 158.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d07=1",
   "page": 2,
   "x": 482.3,
   "y": 158.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d07=2",
   "page": 2,
   "x": 530.3,
   "y": 158.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d07=3",
   "page": 2,
   "x": 578.3,
   "y": 158.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d08=0",
   "page": 2,
   "x": 434.3,
   "y": 143.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d08=1",
   "page": 2,
   "x": 482.3,
   "y": 143.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d08=2",
   "page": 2,
   "x": 530.3,
   "y": 143.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:d08=3",
   "page": 2,
   "x": 578.3,
   "y": 143.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e01=0",
   "page": 2,
   "x": 434.3,
   "y": 81.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e01=1",
   "page": 2,
   "x": 482.3,
   "y": 81.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e01=2",
   "page": 2,
   "x": 530.3,
   "y": 81.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e01=3",
   "page": 2,
   "x": 578.3,
   "y": 81.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e02=0",
   "page": 3,
   "x": 434.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e02=1",
   "page": 3,
   "x": 482.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e02=2",
   "page": 3,
   "x": 530.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e02=3",
   "page": 3,
   "x": 578.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e03=0",
   "page": 3,
   "x": 434.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e03=1",
   "page": 3,
   "x": 482.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e03=2",
   "page": 3,
   "x": 530.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e03=3",
   "page": 3,
   "x": 578.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e04=0",
   "page": 3,
   "x": 434.3,
   "y": 639.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e04=1",
   "page": 3,
   "x": 482.3,
   "y": 639.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e04=2",
   "page": 3,
   "x": 530.3,
   "y": 639.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e04=3",
   "page": 3,
   "x": 578.3,
   "y": 639.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e05=0",
   "page": 3,
   "x": 434.3,
   "y": 623.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e05=1",
   "page": 3,
   "x": 482.3,
   "y": 623.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e05=2",
   "page": 3,
   "x": 530.3,
   "y": 623.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e05=3",
   "page": 3,
   "x": 578.3,
   "y": 623.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e06=0",
   "page": 3,
   "x": 434.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e06=1",
   "page": 3,
   "x": 482.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e06=2",
   "page": 3,
   "x": 530.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e06=3",
   "page": 3,
   "x": 578.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e07=0",
   "page": 3,
   "x": 434.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e07=1",
   "page": 3,
   "x": 482.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e07=2",
   "page": 3,
   "x": 530.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e07=3",
   "page": 3,
   "x": 578.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e08=0",
   "page": 3,
   "x": 434.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e08=1",
   "page": 3,
   "x": 482.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e08=2",
   "page": 3,
   "x": 530.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e08=3",
   "page": 3,
   "x": 578.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e09=0",
   "page": 3,
   "x": 434.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e09=1",
   "page": 3,
   "x": 482.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e09=2",
   "page": 3,
   "x": 530.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e09=3",
   "page": 3,
   "x": 578.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e10=0",
   "page": 3,
   "x": 434.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e10=1",
   "page": 3,
   "x": 482.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e10=2",
   "page": 3,
   "x": 530.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:e10=3",
   "page": 3,
   "x": 578.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f01=0",
   "page": 3,
   "x": 434.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f01=1",
   "page": 3,
   "x": 482.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f01=2",
   "page": 3,
   "x": 530.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f01=3",
   "page": 3,
   "x": 578.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f02=0",
   "page": 3,
   "x": 434.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f02=1",
   "page": 3,
   "x": 482.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f02=2",
   "page": 3,
   "x": 530.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f02=3",
   "page": 3,
   "x": 578.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f03=0",
   "page": 3,
   "x": 434.3,
   "y": 453.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f03=1",
   "page": 3,
   "x": 482.3,
   "y": 453.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f03=2",
   "page": 3,
   "x": 530.3,
   "y": 453.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f03=3",
   "page": 3,
   "x": 578.3,
   "y": 453.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f04=0",
   "page": 3,
   "x": 434.3,
   "y": 437.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f04=1",
   "page": 3,
   "x": 482.3,
   "y": 437.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f04=2",
   "page": 3,
   "x": 530.3,
   "y": 437.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f04=3",
   "page": 3,
   "x": 578.3,
   "y": 437.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f05=0",
   "page": 3,
   "x": 434.3,
   "y": 422.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f05=1",
   "page": 3,
   "x": 482.3,
   "y": 422.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f05=2",
   "page": 3,
   "x": 530.3,
   "y": 422.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f05=3",
   "page": 3,
   "x": 578.3,
   "y": 422.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f06=0",
   "page": 3,
   "x": 434.3,
   "y": 406.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f06=1",
   "page": 3,
   "x": 482.3,
   "y": 406.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f06=2",
   "page": 3,
   "x": 530.3,
   "y": 406.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f06=3",
   "page": 3,
   "x": 578.3,
   "y": 406.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f07=0",
   "page": 3,
   "x": 434.3,
   "y": 391.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f07=1",
   "page": 3,
   "x": 482.3,
   "y": 391.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f07=2",
   "page": 3,
   "x": 530.3,
   "y": 391.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f07=3",
   "page": 3,
   "x": 578.3,
   "y": 391.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f08=0",
   "page": 3,
   "x": 434.3,
   "y": 375.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f08=1",
   "page": 3,
   "x": 482.3,
   "y": 375.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f08=2",
   "page": 3,
   "x": 530.3,
   "y": 375.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f08=3",
   "page": 3,
   "x": 578.3,
   "y": 375.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f09=0",
   "page": 3,
   "x": 434.3,
   "y": 360.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f09=1",
   "page": 3,
   "x": 482.3,
   "y": 360.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f09=2",
   "page": 3,
   "x": 530.3,
   "y": 360.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f09=3",
   "page": 3,
   "x": 578.3,
   "y": 360.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f10=0",
   "page": 3,
   "x": 434.3,
   "y": 344.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f10=1",
   "page": 3,
   "x": 482.3,
   "y": 344.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f10=2",
   "page": 3,
   "x": 530.3,
   "y": 344.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f10=3",
   "page": 3,
   "x": 578.3,
   "y": 344.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f11=0",
   "page": 3,
   "x": 434.3,
   "y": 329.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f11=1",
   "page": 3,
   "x": 482.3,
   "y": 329.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f11=2",
   "page": 3,
   "x": 530.3,
   "y": 329.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f11=3",
   "page": 3,
   "x": 578.3,
   "y": 329.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f12=0",
   "page": 3,
   "x": 434.3,
   "y": 313.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f12=1",
   "page": 3,
   "x": 482.3,
   "y": 313.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f12=2",
   "page": 3,
   "x": 530.3,
   "y": 313.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f12=3",
   "page": 3,
   "x": 578.3,
   "y": 313.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f13=0",
   "page": 3,
   "x": 434.3,
   "y": 298.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f13=1",
   "page": 3,
   "x": 482.3,
   "y": 298.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f13=2",
   "page": 3,
   "x": 530.3,
   "y": 298.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f13=3",
   "page": 3,
   "x": 578.3,
   "y": 298.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f14=0",
   "page": 3,
   "x": 434.3,
   "y": 282.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f14=1",
   "page": 3,
   "x": 482.3,
   "y": 282.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f14=2",
   "page": 3,
   "x": 530.3,
   "y": 282.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f14=3",
   "page": 3,
   "x": 578.3,
   "y": 282.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f15=0",
   "page": 3,
   "x": 434.3,
   "y": 267.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f15=1",
   "page": 3,
   "x": 482.3,
   "y": 267.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f15=2",
   "page": 3,
   "x": 530.3,
   "y": 267.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f15=3",
   "page": 3,
   "x": 578.3,
   "y": 267.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f16=0",
   "page": 3,
   "x": 434.3,
   "y": 251.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f16=1",
   "page": 3,
   "x": 482.3,
   "y": 251.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f16=2",
   "page": 3,
   "x": 530.3,
   "y": 251.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f16=3",
   "page": 3,
   "x": 578.3,
   "y": 251.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f17=0",
   "page": 3,
   "x": 434.3,
   "y": 236.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f17=1",
   "page": 3,
   "x": 482.3,
   "y": 236.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f17=2",
   "page": 3,
   "x": 530.3,
   "y": 236.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f17=3",
   "page": 3,
   "x": 578.3,
   "y": 236.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f18=0",
   "page": 3,
   "x": 434.3,
   "y": 220.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f18=1",
   "page": 3,
   "x": 482.3,
   "y": 220.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f18=2",
   "page": 3,
   "x": 530.3,
   "y": 220.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f18=3",
   "page": 3,
   "x": 578.3,
   "y": 220.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f19=0",
   "page": 3,
   "x": 434.3,
   "y": 205.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f19=1",
   "page": 3,
   "x": 482.3,
   "y": 205.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f19=2",
   "page": 3,
   "x": 530.3,
   "y": 205.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f19=3",
   "page": 3,
   "x": 578.3,
   "y": 205.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f20=0",
   "page": 3,
   "x": 434.3,
   "y": 189.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f20=1",
   "page": 3,
   "x": 482.3,
   "y": 189.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f20=2",
   "page": 3,
   "x": 530.3,
   "y": 189.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f20=3",
   "page": 3,
   "x": 578.3,
   "y": 189.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f21=0",
   "page": 3,
   "x": 434.3,
   "y": 174.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f21=1",
   "page": 3,
   "x": 482.3,
   "y": 174.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f21=2",
   "page": 3,
   "x": 530.3,
   "y": 174.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f21=3",
   "page": 3,
   "x": 578.3,
   "y": 174.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f22=0",
   "page": 3,
   "x": 434.3,
   "y": 158.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f22=1",
   "page": 3,
   "x": 482.3,
   "y": 158.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f22=2",
   "page": 3,
   "x": 530.3,
   "y": 158.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f22=3",
   "page": 3,
   "x": 578.3,
   "y": 158.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f23=0",
   "page": 3,
   "x": 434.3,
   "y": 143.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f23=1",
   "page": 3,
   "x": 482.3,
   "y": 143.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f23=2",
   "page": 3,
   "x": 530.3,
   "y": 143.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f23=3",
   "page": 3,
   "x": 578.3,
   "y": 143.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f24=0",
   "page": 3,
   "x": 434.3,
   "y": 127.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f24=1",
   "page": 3,
   "x": 482.3,
   "y": 127.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f24=2",
   "page": 3,
   "x": 530.3,
   "y": 127.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f24=3",
   "page": 3,
   "x": 578.3,
   "y": 127.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f25=0",
   "page": 3,
   "x": 434.3,
   "y": 112.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f25=1",
   "page": 3,
   "x": 482.3,
   "y": 112.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f25=2",
   "page": 3,
   "x": 530.3,
   "y": 112.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f25=3",
   "page": 3,
   "x": 578.3,
   "y": 112.1,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f26=0",
   "page": 3,
   "x": 434.3,
   "y": 96.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f26=1",
   "page": 3,
   "x": 482.3,
   "y": 96.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f26=2",
   "page": 3,
   "x": 530.3,
   "y": 96.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f26=3",
   "page": 3,
   "x": 578.3,
   "y": 96.6,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f27=0",
   "page": 4,
   "x": 434.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f27=1",
   "page": 4,
   "x": 482.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f27=2",
   "page": 4,
   "x": 530.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f27=3",
   "page": 4,
   "x": 578.3,
   "y": 670.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f28=0",
   "page": 4,
   "x": 434.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f28=1",
   "page": 4,
   "x": 482.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f28=2",
   "page": 4,
   "x": 530.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:f28=3",
   "page": 4,
   "x": 578.3,
   "y": 654.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g01=0",
   "page": 4,
   "x": 434.3,
   "y": 608.3,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g01=1",
   "page": 4,
   "x": 482.3,
   "y": 608.3,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g01=2",
   "page": 4,
   "x": 530.3,
   "y": 608.3,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g01=3",
   "page": 4,
   "x": 578.3,
   "y": 608.3,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g02=0",
   "page": 4,
   "x": 434.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g02=1",
   "page": 4,
   "x": 482.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g02=2",
   "page": 4,
   "x": 530.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g02=3",
   "page": 4,
   "x": 578.3,
   "y": 592.8,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g03=0",
   "page": 4,
   "x": 434.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g03=1",
   "page": 4,
   "x": 482.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g03=2",
   "page": 4,
   "x": 530.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g03=3",
   "page": 4,
   "x": 578.3,
   "y": 577.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g04=0",
   "page": 4,
   "x": 434.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g04=1",
   "page": 4,
   "x": 482.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g04=2",
   "page": 4,
   "x": 530.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g04=3",
   "page": 4,
   "x": 578.3,
   "y": 561.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g05=0",
   "page": 4,
   "x": 434.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g05=1",
   "page": 4,
   "x": 482.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g05=2",
   "page": 4,
   "x": 530.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g05=3",
   "page": 4,
   "x": 578.3,
   "y": 546.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g06=0",
   "page": 4,
   "x": 434.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g06=1",
   "page": 4,
   "x": 482.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g06=2",
   "page": 4,
   "x": 530.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g06=3",
   "page": 4,
   "x": 578.3,
   "y": 530.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g07=0",
   "page": 4,
   "x": 434.3,
   "y": 515.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g07=1",
   "page": 4,
   "x": 482.3,
   "y": 515.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g07=2",
   "page": 4,
   "x": 530.3,
   "y": 515.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g07=3",
   "page": 4,
   "x": 578.3,
   "y": 515.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g08=0",
   "page": 4,
   "x": 434.3,
   "y": 499.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g08=1",
   "page": 4,
   "x": 482.3,
   "y": 499.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g08=2",
   "page": 4,
   "x": 530.3,
   "y": 499.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g08=3",
   "page": 4,
   "x": 578.3,
   "y": 499.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g09=0",
   "page": 4,
   "x": 434.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g09=1",
   "page": 4,
   "x": 482.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g09=2",
   "page": 4,
   "x": 530.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g09=3",
   "page": 4,
   "x": 578.3,
   "y": 484.2,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g10=0",
   "page": 4,
   "x": 434.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g10=1",
   "page": 4,
   "x": 482.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g10=2",
   "page": 4,
   "x": 530.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "circle",
   "field": "rating:g10=3",
   "page": 4,
   "x": 578.3,
   "y": 468.7,
   "rx": 7.5,
   "ry": 7.5
  },
  {
   "kind": "signature",
   "page": 4,
   "x": 74,
   "y": 355,
   "width": 236,
   "height": 22
  },
  {
   "kind": "text",
   "field": "signedDate",
   "page": 4,
   "x": 362,
   "y": 355.5,
   "maxWidth": 140
  }
 ],
 "reviewerPlacements": [
  {
   "kind": "text",
   "field": "reviewerName",
   "page": 4,
   "x": 74,
   "y": 318.5,
   "maxWidth": 236,
   "size": 12
  },
  {
   "kind": "text",
   "field": "reviewerDate",
   "page": 4,
   "x": 362,
   "y": 318.5,
   "maxWidth": 140
  }
 ]
};

/** The synthetic two-page checklist (test only). */
export const SYNTHETIC_CHECKLIST_LAYOUT_V1: FormLayout = {
 "formId": "synthetic_skills_checklist",
 "sourceVersion": 1,
 "placements": [
  {
   "kind": "text",
   "field": "applicantName",
   "page": 1,
   "x": 152,
   "y": 661,
   "maxWidth": 240
  },
  {
   "kind": "circle",
   "field": "rating:a01=0",
   "page": 1,
   "x": 434,
   "y": 564,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:a01=1",
   "page": 1,
   "x": 482,
   "y": 564,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:a01=2",
   "page": 1,
   "x": 530,
   "y": 564,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:a02=0",
   "page": 1,
   "x": 434,
   "y": 546,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:a02=1",
   "page": 1,
   "x": 482,
   "y": 546,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:a02=2",
   "page": 1,
   "x": 530,
   "y": 546,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:a03=0",
   "page": 1,
   "x": 434,
   "y": 528,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:a03=1",
   "page": 1,
   "x": 482,
   "y": 528,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:a03=2",
   "page": 1,
   "x": 530,
   "y": 528,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:b01=0",
   "page": 2,
   "x": 434,
   "y": 704,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:b01=1",
   "page": 2,
   "x": 482,
   "y": 704,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:b01=2",
   "page": 2,
   "x": 530,
   "y": 704,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:b02=0",
   "page": 2,
   "x": 434,
   "y": 686,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:b02=1",
   "page": 2,
   "x": 482,
   "y": 686,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:b02=2",
   "page": 2,
   "x": 530,
   "y": 686,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:b03=0",
   "page": 2,
   "x": 434,
   "y": 668,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:b03=1",
   "page": 2,
   "x": 482,
   "y": 668,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "circle",
   "field": "rating:b03=2",
   "page": 2,
   "x": 530,
   "y": 668,
   "rx": 7,
   "ry": 7
  },
  {
   "kind": "signature",
   "page": 2,
   "x": 74,
   "y": 562,
   "width": 230,
   "height": 22
  },
  {
   "kind": "text",
   "field": "signedDate",
   "page": 2,
   "x": 362,
   "y": 563,
   "maxWidth": 140
  }
 ],
 "reviewerPlacements": [
  {
   "kind": "text",
   "field": "reviewerName",
   "page": 2,
   "x": 74,
   "y": 522,
   "maxWidth": 236,
   "size": 12
  },
  {
   "kind": "text",
   "field": "reviewerDate",
   "page": 2,
   "x": 362,
   "y": 523,
   "maxWidth": 140
  }
 ]
};
