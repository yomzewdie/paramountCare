export interface DocumentRow {
  id: number;
  application_id: string;
  object_key: string;
  file_name: string;
  file_size: number;
  uploaded_at: string;
  /** Slot the document was uploaded for (e.g. 'hep_b_vaccination_proof'); NULL for legacy rows. */
  doc_type: string | null;
  /** Set when a targeted correction replaced or removed this submitted file;
   * it is kept, but no longer one of the application's current documents. */
  superseded_at: string | null;
}

export interface InsertDocumentParams {
  applicationId: string;
  objectKey: string;
  fileName: string;
  fileSize: number;
  uploadedAt: string;
}

export function insertDocumentStmt(
  db: D1Database,
  p: InsertDocumentParams,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO application_documents
         (application_id, object_key, file_name, file_size, uploaded_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(p.applicationId, p.objectKey, p.fileName, p.fileSize, p.uploadedAt);
}

/**
 * M16 hardening (I-9 durability follow-up): the same conditional-INSERT
 * technique `db/queries/submission.ts` already uses for the main
 * submission batch — `INSERT ... SELECT ... WHERE NOT EXISTS (...)` — is
 * a single atomic statement, not a separate check-then-insert round trip,
 * so it is safe under two genuinely concurrent callers racing to record
 * the SAME (application_id, object_key) pair: whichever executes first
 * (D1/SQLite serializes writes) wins and inserts; the other's own
 * WHERE NOT EXISTS now evaluates false against that just-committed row,
 * so it affects zero rows rather than creating a duplicate. Callers check
 * `result.meta.changes` to know whether THEIR call is the one that
 * actually created the record (used by services/submission.ts to decide
 * whether to send confirmation emails exactly once, not once per racing
 * caller). No new schema/constraint needed — this is exactly the same
 * technique already proven for the submission batch itself, applied here
 * to close the one spot that was still a plain, non-idempotent INSERT.
 */
export function insertDocumentIfNotExistsStmt(
  db: D1Database,
  p: InsertDocumentParams,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO application_documents
         (application_id, object_key, file_name, file_size, uploaded_at)
       SELECT ?, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM application_documents WHERE application_id = ? AND object_key = ?
       )`,
    )
    .bind(p.applicationId, p.objectKey, p.fileName, p.fileSize, p.uploadedAt, p.applicationId, p.objectKey);
}

/** A document the Worker generated for an application (a completed PCS
 * form), recorded once per object key — the same race-safe conditional
 * INSERT as insertDocumentIfNotExistsStmt, with its document type. */
export function insertGeneratedDocumentIfNotExistsStmt(
  db: D1Database,
  p: InsertDocumentParams & { docType: string },
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO application_documents
         (application_id, object_key, file_name, file_size, uploaded_at, doc_type)
       SELECT ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM application_documents WHERE application_id = ? AND object_key = ?
       )`,
    )
    .bind(p.applicationId, p.objectKey, p.fileName, p.fileSize, p.uploadedAt, p.docType, p.applicationId, p.objectKey);
}

/** A document recorded directly on a submitted application by staff (never
 * through an applicant's upload ledger), e.g. a Verified License. */
export function insertAdminDocumentStmt(
  db: D1Database,
  p: InsertDocumentParams & { docType: string },
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO application_documents
         (application_id, object_key, file_name, file_size, uploaded_at, doc_type)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(p.applicationId, p.objectKey, p.fileName, p.fileSize, p.uploadedAt, p.docType);
}

// ── Verified License replace/remove ──────────────────────────────────────────
//
// Every statement is scoped to (id, application_id, doc_type = verified_license),
// so none of these can ever reach an applicant's own document. Run together in
// one batch, audit and insert first: each is guarded by the same EXISTS, so two
// racing requests produce exactly one replacement or removal, with one audit
// entry, and the loser's batch changes nothing. The DELETE's `meta.changes` says
// which request won.
const VERIFIED_LICENSE_EXISTS = `EXISTS (
  SELECT 1 FROM application_documents WHERE id = ? AND application_id = ? AND doc_type = 'verified_license'
)`;

export interface VerifiedLicenseRef {
  documentId: number;
  applicationId: string;
}

export function insertVerifiedLicenseIfExistsStmt(
  db: D1Database,
  ref: VerifiedLicenseRef,
  p: InsertDocumentParams & { docType: string },
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO application_documents
         (application_id, object_key, file_name, file_size, uploaded_at, doc_type)
       SELECT ?, ?, ?, ?, ?, ?
       WHERE ${VERIFIED_LICENSE_EXISTS}`,
    )
    .bind(p.applicationId, p.objectKey, p.fileName, p.fileSize, p.uploadedAt, p.docType, ref.documentId, ref.applicationId);
}

export function insertVerifiedLicenseAuditIfExistsStmt(
  db: D1Database,
  ref: VerifiedLicenseRef,
  p: { action: string; metadataJson: string; createdAt: string },
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO audit_logs (application_id, action, metadata_json, created_at)
       SELECT ?, ?, ?, ?
       WHERE ${VERIFIED_LICENSE_EXISTS}`,
    )
    .bind(ref.applicationId, p.action, p.metadataJson, p.createdAt, ref.documentId, ref.applicationId);
}

export function deleteVerifiedLicenseStmt(db: D1Database, ref: VerifiedLicenseRef): D1PreparedStatement {
  return db
    .prepare(`DELETE FROM application_documents WHERE id = ? AND application_id = ? AND doc_type = 'verified_license'`)
    .bind(ref.documentId, ref.applicationId);
}

export async function findDocumentsByApplicationId(
  db: D1Database,
  applicationId: string,
): Promise<DocumentRow[]> {
  const result = await db
    .prepare('SELECT * FROM application_documents WHERE application_id = ? ORDER BY id ASC')
    .bind(applicationId)
    .all<DocumentRow>();
  return result.results;
}

/**
 * Generic admin document download (Official Forms Audit finding): looks up
 * a document by its own id AND requires it to belong to the given
 * applicationId in the same query — an id that exists but belongs to a
 * different application simply matches no row, rather than being fetched
 * and checked afterward. This is the ownership check itself, not a
 * pre-check for one done elsewhere — a caller can never pass an arbitrary
 * R2 object key directly; only a (documentId, applicationId) pair that this
 * query has already verified belong together ever reaches R2.
 */
export async function findDocumentByIdForApplication(
  db: D1Database,
  documentId: number,
  applicationId: string,
): Promise<DocumentRow | null> {
  const row = await db
    .prepare('SELECT * FROM application_documents WHERE id = ? AND application_id = ?')
    .bind(documentId, applicationId)
    .first<DocumentRow>();
  return row ?? null;
}

/**
 * M16 hardening (ADR-029 addendum): is this exact R2 object referenced by
 * ANY submitted application's document manifest? Reference promotion
 * (`uploaded_documents.object_key` -> `application_documents.object_key`,
 * no R2 copy — see services/submission.ts) only works as a durable
 * post-submission record if the underlying object is guaranteed to
 * outlive the applicant's own ordinary upload-cleanup lifecycle. This is
 * the one query that answers "would deleting this object leave a
 * submitted application's document manifest dangling" — checked by the
 * DB relationship itself, never by an object-key naming convention.
 */
export async function isObjectPromoted(db: D1Database, objectKey: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 FROM application_documents WHERE object_key = ? LIMIT 1')
    .bind(objectKey)
    .first();
  return row !== null;
}

/** A file the applicant attached while correcting a submitted requirement,
 * added to the application's documents by the correction reconciliation
 * (services/corrections.ts) — same object, no copy; never twice. */
export function insertCorrectionDocumentStmt(
  db: D1Database,
  p: InsertDocumentParams & { sessionId: string; docType: string },
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO application_documents (application_id, object_key, file_name, file_size, uploaded_at, session_id, doc_type)
       SELECT ?, ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM application_documents WHERE application_id = ? AND object_key = ?)`,
    )
    .bind(p.applicationId, p.objectKey, p.fileName, p.fileSize, p.uploadedAt, p.sessionId, p.docType, p.applicationId, p.objectKey);
}
