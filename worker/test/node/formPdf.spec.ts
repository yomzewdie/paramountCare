import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { defaultFormData, getOnboardingForm } from '@pcs/shared';
import { renderCompletedForm, type FormLayout } from '../../src/services/formPdf';
import { formLayout } from '../../src/services/formLayouts';
import { renderFormVersion, renderSignedForms } from '../../src/services/completedForms';
import { SYNTHETIC_FORM_V1_BASE64, SYNTHETIC_FORM_V2_BASE64 } from '../fixtures/syntheticFormFixture';

// The PCS form stamper, on the synthetic two-version test form (no PCS
// document in Git): the original page stays the page, the applicant's values
// land on it, the record names the exact source version, and a signed copy is
// always rendered on the version that was signed — never a newer one.

const FORM = 'synthetic_read_sign';
const bytes = (version: 1 | 2) => Uint8Array.from(Buffer.from(version === 1 ? SYNTHETIC_FORM_V1_BASE64 : SYNTHETIC_FORM_V2_BASE64, 'base64'));
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

async function textItems(pdfBytes: Uint8Array): Promise<{ str: string; y: number }[]> {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(), verbosity: 0 }).promise;
  const tc = await (await doc.getPage(1)).getTextContent();
  return tc.items.map((item) => ({ str: (item as { str: string }).str, y: (item as { transform: number[] }).transform[5] }));
}
const pageText = async (pdfBytes: Uint8Array) => (await textItems(pdfBytes)).map((i) => i.str).join(' ');

function layout(version: 1 | 2): FormLayout {
  const l = formLayout(FORM, version);
  if (!l) throw new Error('no layout');
  return l;
}

const input = (version: 1 | 2, overrides: Partial<Parameters<typeof renderCompletedForm>[2]> = {}) => ({
  values: { applicantName: 'Jane Q Applicant', signedDate: '11/30/2026' },
  signature: { typedName: 'Jane Signature' },
  certification: { applicantName: 'Jane Q Applicant', signedAt: 'Nov 30, 2026, 12:15 PM PST', formTitle: 'Synthetic Read + Sign Test Form', sourceVersion: version, sourceSha256: sha(bytes(version)) },
  ...overrides,
});

describe('the synthetic fixture is what the registry pins', () => {
  it('both versions hash to the registered fingerprints', () => {
    const form = getOnboardingForm(FORM);
    expect(form?.testOnly).toBe(true);
    expect(sha(bytes(2))).toBe(form?.source?.sha256);
    expect(sha(bytes(1))).toBe(form?.previousSources?.find((s) => s.version === 1)?.sha256);
  });
});

describe('renderCompletedForm', () => {
  it('keeps the source page and its wording, and adds the name, typed signature and date', async () => {
    const out = await renderCompletedForm(bytes(2), layout(2), input(2));
    expect((await PDFDocument.load(out)).getPageCount()).toBe(1);
    const text = await pageText(out);
    expect(text).toContain('SYNTHETIC READ + SIGN TEST FORM');
    expect(text).toContain('Version 2');
    expect(text).toContain('Jane Q Applicant');
    expect(text).toContain('Jane Signature');
    expect(text).toContain('11/30/2026');
  });

  it('certifies the signer, time, form and exact source version and fingerprint', async () => {
    const out = await renderCompletedForm(bytes(2), layout(2), input(2));
    expect(await pageText(out)).toContain(`Synthetic Read + Sign Test Form · source v2 (${sha(bytes(2)).slice(0, 12)})`);
    expect((await PDFDocument.load(out)).getSubject()).toBe('synthetic_read_sign@v2');
  });

  it('a drawn signature is placed as an image instead of the typed name', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const out = await renderCompletedForm(bytes(2), layout(2), input(2, { signature: { typedName: 'Jane Signature', drawnPngDataUrl: png } }));
    expect(await pageText(out)).not.toContain('Jane Signature');
  });

  it('a character the standard font cannot draw becomes "?" instead of failing the form', async () => {
    const out = await renderCompletedForm(bytes(2), layout(2), input(2, { values: { applicantName: 'Zoë 李', signedDate: '11/30/2026' } }));
    expect(await pageText(out)).toContain('Zoë ?');
  });

  it('a layout that does not fit the source fails loudly, never a partial record', async () => {
    const broken: FormLayout = { formId: FORM, sourceVersion: 2, placements: [{ kind: 'text', field: 'applicantName', page: 2, x: 10, y: 10, maxWidth: 100 }] };
    await expect(renderCompletedForm(bytes(2), broken, input(2))).rejects.toThrow(/page 2, but the source has 1/);
  });
});

describe('rendering on the version that was signed', () => {
  const bucket = { get: async (key: string) => {
    const v = key === `forms/sources/${FORM}/v1.pdf` ? 1 : key === `forms/sources/${FORM}/v2.pdf` ? 2 : null;
    return v ? { arrayBuffer: async () => bytes(v).slice().buffer } : null;
  } };
  const snapshot = (version: 1 | 2) => ({
    personalInfo: { firstName: 'Jane', middleInitial: 'Q', lastName: 'Applicant' },
    pcsForms: { [FORM]: { sourceVersion: version, sourceSha256: sha(bytes(version)), acknowledged: true, typedSignature: 'Jane Signature', signedAt: '2026-12-01T07:59:00.000Z', signedDate: '2026-11-30' } },
  });

  it('a signature on version 1 renders on version 1 — its source and its layout — though version 2 is current', async () => {
    const result = await renderFormVersion(bucket, snapshot(1), { formId: FORM, sourceVersion: 1, sourceSha256: sha(bytes(1)) }, null);
    if (!result.ok) throw new Error(result.problem);
    const items = await textItems(result.pdfBytes);
    const all = items.map((i) => i.str).join(' ');
    expect(all).toContain('Version 1');
    expect(all).not.toContain('Version 2 adds this paragraph');
    expect(all).toContain('source v1');
    // Version 1's signature line, not version 2's lower one.
    expect(items.find((i) => i.str === 'Jane Signature')?.y).toBeGreaterThan(470);
    // 07:59 UTC on 1 December is 11:59 PM PST on 30 November.
    expect(all).toContain('Signed electronically by Jane Q Applicant on Nov 30, 2026, 11:59 PM PST');
  });

  it('version 2 renders with version 2\'s layout', async () => {
    const result = await renderFormVersion(bucket, snapshot(2), { formId: FORM, sourceVersion: 2, sourceSha256: sha(bytes(2)) }, null);
    if (!result.ok) throw new Error(result.problem);
    expect((await textItems(result.pdfBytes)).find((i) => i.str === 'Jane Signature')?.y).toBeLessThan(420);
  });

  it('never substitutes: a fingerprint, signature or source that doesn\'t match the recorded version fails with the reason', async () => {
    const wrongSha = await renderFormVersion(bucket, snapshot(1), { formId: FORM, sourceVersion: 1, sourceSha256: '0'.repeat(64) }, null);
    expect(wrongSha).toEqual({ ok: false, problem: 'The registered fingerprint for version 1 of the Synthetic Read + Sign Test Form differs from the one signed.' });
    const unsignedVersion = await renderFormVersion(bucket, snapshot(2), { formId: FORM, sourceVersion: 1, sourceSha256: sha(bytes(1)) }, null);
    expect(unsignedVersion).toEqual({ ok: false, problem: "The applicant's signature for version 1 of the Synthetic Read + Sign Test Form is not on record." });
    const unknown = await renderFormVersion(bucket, snapshot(1), { formId: FORM, sourceVersion: 7, sourceSha256: sha(bytes(1)) }, null);
    expect(unknown).toEqual({ ok: false, problem: 'Version 7 of the Synthetic Read + Sign Test Form is not in the form registry.' });
    const missing = await renderFormVersion({ get: async () => null }, snapshot(1), { formId: FORM, sourceVersion: 1, sourceSha256: sha(bytes(1)) }, null);
    expect(missing).toEqual({ ok: false, problem: 'The source PDF for version 1 of the Synthetic Read + Sign Test Form is missing from storage.' });
    const tampered = await renderFormVersion({ get: async () => ({ arrayBuffer: async () => bytes(2).slice().buffer }) }, snapshot(1), { formId: FORM, sourceVersion: 1, sourceSha256: sha(bytes(1)) }, null);
    expect(tampered).toEqual({ ok: false, problem: 'The stored source PDF for version 1 of the Synthetic Read + Sign Test Form does not match its registered fingerprint.' });
  });

  it('at submission, a current signature is rendered on the current version; none without a signature', async () => {
    const formData = { ...defaultFormData, personalInfo: { ...defaultFormData.personalInfo, firstName: 'Jane', lastName: 'Applicant' }, pcsForms: snapshot(2).pcsForms as typeof defaultFormData.pcsForms };
    const [rendered] = await renderSignedForms({ UPLOADS_BUCKET: bucket }, formData, [FORM]);
    expect(rendered).toMatchObject({ sourceVersion: 2, sourceSha256: sha(bytes(2)) });
    expect(await renderSignedForms({ UPLOADS_BUCKET: bucket }, defaultFormData, [FORM])).toEqual([]);
  });
});

// The real PCS source PDFs are never in Git. When a local docs/Forms copy is
// present (see docs/FORMS_SOURCE_MANAGEMENT.md), this checks the real
// Fingernail Policy against its registry pin and its measured layout; in CI it
// is skipped.
const realFingernail = '../docs/Forms/General Onboarding Forms/At this time.pdf';
describe.skipIf(!existsSync(realFingernail))('the real Fingernail Policy (local docs/Forms only)', () => {
  it('matches its registry pin and stamps name, signature and date on its own lines', async () => {
    const real = new Uint8Array(readFileSync(realFingernail));
    const form = getOnboardingForm('fingernail_policy');
    expect(sha(real)).toBe(form?.source?.sha256);
    const l = formLayout('fingernail_policy', 1);
    if (!l) throw new Error('no layout');
    const out = await renderCompletedForm(real, l, {
      values: { applicantName: 'Jane Q Applicant', signedDate: '11/30/2026' }, signature: { typedName: 'Jane Signature' },
      certification: { applicantName: 'Jane Q Applicant', signedAt: 'Nov 30, 2026', formTitle: 'Fingernail Policy', sourceVersion: 1, sourceSha256: sha(real) },
    });
    const items = await textItems(out);
    const text = items.map((i) => i.str).join(' ');
    expect(text).toContain('FINGERNAIL POLICY FORM');
    expect(text).toContain(form?.acknowledgement?.slice(0, 40) ?? 'missing');
    expect(items.find((i) => i.str === 'Jane Q Applicant')?.y).toBeGreaterThan(590);
    expect(items.find((i) => i.str === 'Jane Signature')?.y).toBeLessThan(345);
  });
});
