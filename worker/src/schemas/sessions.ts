import { z } from 'zod';

export const createSessionSchema = z.object({
  packetId: z.string().min(1, 'packetId is required'),
});
export type CreateSessionPayload = z.infer<typeof createSessionSchema>;

const stepStatusSchema = z.enum(['not_started', 'in_progress', 'completed', 'failed', 'skipped']);

// formData is intentionally loosely typed here (a plain object of unknown
// values), not the full OnboardingFormData shape from @pcs/shared — mirroring
// that full shape in a parallel Zod schema would duplicate the same rules in
// two places and risks rejecting valid payloads on any future drift between
// the two. Business-rule validation for specific steps is instead enforced
// via @pcs/shared/validation (isStepValid) at the point a step is marked
// "completed" — see worker/src/routes/sessions.ts.
export const updateSessionSchema = z.object({
  revision: z.number().int().nonnegative('revision must be a non-negative integer'),
  stepStates: z.record(z.string(), stepStatusSchema).optional(),
  formData: z.record(z.string(), z.unknown()).optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
});
export type UpdateSessionPayload = z.infer<typeof updateSessionSchema>;

// M13 hardening: associating/removing an uploaded document from a session
// document slot (e.g. Direct Deposit's voided check) — a narrower sibling
// of updateSessionSchema, not a formData field, since the objectKey itself
// requires a server-side ownership check the generic PATCH path has no way
// to perform (see routes/sessions.ts, services/documents.ts).
//
// A document requirement is a group of one or more attachments. A request with
// neither `mode` nor `replaceObjectKey` keeps the original meaning (this file
// becomes the requirement's only attachment), so app builds already installed
// keep working unchanged.
export const associateDocumentSchema = z.object({
  objectKey: z.string().min(1, 'objectKey is required'),
  revision: z.number().int().nonnegative('revision must be a non-negative integer'),
  /** Adds this file to the requirement's existing attachments. */
  mode: z.literal('add').optional(),
  /** Swaps this one existing attachment for the new file, in place. */
  replaceObjectKey: z.string().min(1).optional(),
});
export type AssociateDocumentPayload = z.infer<typeof associateDocumentSchema>;

export const removeDocumentSchema = z.object({
  revision: z.number().int().nonnegative('revision must be a non-negative integer'),
  /** Removes just this attachment; omitted, the whole requirement is cleared. */
  objectKey: z.string().min(1).optional(),
});
export type RemoveDocumentPayload = z.infer<typeof removeDocumentSchema>;

// The applicant's choice to use an Identity Documents upload (Driver's
// License / Social Security card) as their I-9 List B / List C document —
// named by document TYPE, never by object key, so it can only ever resolve to
// this session's own files. List C requires the applicant's confirmation that
// the card carries no employment restriction.
export const reuseDocumentSchema = z.object({
  revision: z.number().int().nonnegative('revision must be a non-negative integer'),
  source: z.string().min(1, 'source is required'),
  confirmUnrestricted: z.boolean().optional(),
});

export const stopReusingDocumentSchema = z.object({
  revision: z.number().int().nonnegative('revision must be a non-negative integer'),
});

// M16 — final submission. Same revision contract as every other
// session-mutating endpoint; no other client-supplied field is accepted
// (in particular, no client-supplied "ready"/"complete" flag — see
// services/submission.ts for why completeness is always re-derived
// server-side).
export const submitSessionSchema = z.object({
  revision: z.number().int().nonnegative('revision must be a non-negative integer'),
});
export type SubmitSessionPayload = z.infer<typeof submitSessionSchema>;

// PUT /api/sessions/:sessionId/forms/:formId/signature — sign a live PCS
// Read + Sign form. `sourceVersion` is the version the applicant's viewer
// displayed; it must still be the form's current version. The server sets
// the time and date itself; the client never supplies them.
const formAnswersShape = {
  // Checked against the form's own content (shared formContent.ts) by the route.
  answers: z.record(z.string().max(64), z.union([z.string().max(64), z.array(z.string().max(64)).max(50)])).optional(),
  explanations: z.record(z.string().max(64), z.string().max(2000)).optional(),
};

export const signFormSchema = z.object({
  revision: z.number().int().positive(),
  sourceVersion: z.number().int().positive(),
  acknowledged: z.literal(true),
  typedSignature: z.string().trim().min(1, 'Your typed signature is required').max(200),
  ...formAnswersShape,
});

// PUT /api/sessions/:sessionId/forms/:formId/draft — unsigned questionnaire /
// checklist answers saved as the applicant goes (save/resume).
export const formDraftSchema = z.object({
  revision: z.number().int().positive(),
  sourceVersion: z.number().int().positive(),
  ...formAnswersShape,
});
