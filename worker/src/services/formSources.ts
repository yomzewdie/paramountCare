import { formSourceKey, formSourceVersion, type OnboardingFormDefinition } from '@pcs/shared';

// A PCS source PDF, read from the private bucket by the versioned key the
// registry derives (never one a client supplies), and accepted only if its
// bytes still hash to the sha256 the registry pins for that version. A file
// replaced in place under an existing version is refused rather than served
// or signed — a new PCS revision must be a new version, so a historical
// completed form always corresponds to exactly the template it was signed on.

export type FormSourceResult =
  | { ok: true; bytes: Uint8Array<ArrayBuffer> }
  | { ok: false; reason: 'no_source' | 'not_uploaded' | 'integrity' };

/** Why a source can't be used, in words for staff. */
export function sourceProblem(reason: 'no_source' | 'not_uploaded' | 'integrity', formTitle: string, version: number): string {
  if (reason === 'no_source') return `Version ${version} of the ${formTitle} is not in the form registry.`;
  if (reason === 'not_uploaded') return `The source PDF for version ${version} of the ${formTitle} is missing from storage.`;
  return `The stored source PDF for version ${version} of the ${formTitle} does not match its registered fingerprint.`;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** All a source read needs from the bucket (R2Bucket satisfies it). */
export interface FormSourceBucket {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
}

/** A form's source PDF — the current version, or the exact earlier version named. */
export async function loadFormSource(bucket: FormSourceBucket, form: OnboardingFormDefinition, version?: number): Promise<FormSourceResult> {
  const source = version === undefined ? form.source : formSourceVersion(form, version);
  const key = source ? formSourceKey(form, source.version) : null;
  if (!key || !source) return { ok: false, reason: 'no_source' };
  const obj = await bucket.get(key);
  if (!obj) return { ok: false, reason: 'not_uploaded' };
  const bytes = new Uint8Array(await obj.arrayBuffer());
  if ((await sha256Hex(bytes)) !== source.sha256) {
    console.error('[formSources] source PDF does not match its registered fingerprint; refusing it', { formId: form.id, version: source.version });
    return { ok: false, reason: 'integrity' };
  }
  return { ok: true, bytes };
}
