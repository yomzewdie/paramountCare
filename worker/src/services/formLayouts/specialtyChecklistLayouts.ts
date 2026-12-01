import type { FormLayout, FormPlacement } from '../formPdf';
import { SPECIALTY_CHECKLIST_LAYOUT_DATA } from './specialtyChecklistData';

// The specialty skills checklists' layouts, kept compact (one row per rating
// slot, its four printed numbers' x positions shared through `xs`) and
// expanded here into ordinary FormLayouts: a circle on each printed number the
// applicant may circle ("rating:<key>=<value>"), short text on each text-table
// row ("text:<key>"), the name, signature and date on the source's own rules,
// and the PCS Representative line for the staff signoff copy only.

interface TextSpot { page: number; x: number; y: number; maxWidth: number }

export interface CompactChecklistLayout {
  formId: string;
  sourceVersion: number;
  /** The source's page count (every placement must fall on one of them). */
  pages: number;
  name: TextSpot;
  signature: { page: number; x: number; y: number; width: number; height: number };
  date: TextSpot;
  reviewerName: TextSpot;
  reviewerDate: TextSpot;
  /** The distinct x positions of a row's printed 0, 1, 2, 3. */
  xs: number[][];
  /** [rating key, page, y, index into xs] */
  rows: [string, number, number, number][];
  /** [field, page, y, x] — a text-table cell. */
  text: [string, number, number, number][];
  /** [field, page, x, y, rx] — an in-row choice word ("Yes" / "No") to circle. */
  choices?: [string, number, number, number, number][];
}

const CIRCLE_RADIUS = 7.5;
const TEXT_SIZE = 9;
const TEXT_WIDTH = 150;

export function expandChecklistLayout(c: CompactChecklistLayout): FormLayout {
  const placements: FormPlacement[] = [
    { kind: 'text', field: 'applicantName', ...c.name },
    ...c.rows.flatMap(([key, page, y, xi]) =>
      c.xs[xi].map((x, value): FormPlacement => ({ kind: 'circle', field: `rating:${key}=${value}`, page, x, y, rx: CIRCLE_RADIUS, ry: CIRCLE_RADIUS }))),
    ...(c.choices ?? []).map(([field, page, x, y, rx]): FormPlacement => ({ kind: 'circle', field, page, x, y, rx, ry: CIRCLE_RADIUS })),
    ...c.text.map(([field, page, y, x]): FormPlacement => ({ kind: 'text', field, page, x, y, maxWidth: TEXT_WIDTH, size: TEXT_SIZE })),
    { kind: 'signature', ...c.signature },
    { kind: 'text', field: 'signedDate', ...c.date },
  ];
  return {
    formId: c.formId,
    sourceVersion: c.sourceVersion,
    placements,
    reviewerPlacements: [
      { kind: 'text', field: 'reviewerName', ...c.reviewerName },
      { kind: 'text', field: 'reviewerDate', ...c.reviewerDate },
    ],
  };
}

export const SPECIALTY_CHECKLIST_LAYOUTS: readonly FormLayout[] = SPECIALTY_CHECKLIST_LAYOUT_DATA.map(expandChecklistLayout);

/** Source page counts, for the tests that every placement falls on a real page. */
export const SPECIALTY_CHECKLIST_PAGES: Readonly<Record<string, number>> = Object.fromEntries(SPECIALTY_CHECKLIST_LAYOUT_DATA.map((c) => [c.formId, c.pages]));
