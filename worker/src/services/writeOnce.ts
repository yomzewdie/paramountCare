// ── Write-once storage for signed records ────────────────────────────────────
//
// A signed PDF (I-9, W-4, completed PCS form) is stored only if nothing is
// stored at its key yet. The condition is enforced by R2 itself
// (If-None-Match: *), not by a check-then-write here, so two concurrent
// requests — an applicant retry and an Admin repair, say — can never both
// write: the second gets the first's object back, unchanged.

export interface StoredObject {
  size: number;
  /** True only for the request that actually wrote it. */
  created: boolean;
}

/** Stores `bytes` at `key` unless an object is already there; returns what is stored, or null if storage failed. */
export async function putOnce(bucket: R2Bucket, key: string, bytes: Uint8Array, contentType: string): Promise<StoredObject | null> {
  const written = await bucket.put(key, bytes, {
    httpMetadata: { contentType },
    onlyIf: new Headers({ 'If-None-Match': '*' }),
  });
  if (written) return { size: written.size, created: true };
  // The precondition failed: someone already stored this key — keep theirs.
  const existing = await bucket.head(key);
  return existing ? { size: existing.size, created: false } : null;
}
