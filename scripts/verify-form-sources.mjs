#!/usr/bin/env node
// Checks a folder of PCS source PDFs (the docs/Forms tree) against the form
// registry (packages/shared/src/forms.ts): every registered source and
// duplicate must exist with exactly the pinned sha256. Then prints — never
// runs — the commands that put each source into the PRIVATE uploads bucket
// under its versioned key (forms/sources/<formId>/v<version>.pdf).
//
//   node scripts/verify-form-sources.mjs <path-to-docs/Forms> --bucket <uploads bucket name> [--live-only] [--guarded]
//   (worker/wrangler.jsonc: paramountcare-uploads-dev, paramountcare-uploads-uat, ...)
//
//   --live-only  print uploads only for forms marked live in the registry (every
//                registered source is still verified). Uploading never activates a form.
//   --guarded    print each upload as `put_once`, a shell function (printed first)
//                that skips an object already stored with the pinned sha256, refuses
//                (stops) if a DIFFERENT object is at that key — an existing version is
//                never overwritten — and re-reads the object after upload to verify it.
//
// It also checks the pdf.js build the in-app form viewer loads
// (worker/node_modules/pdfjs-dist) against the version and fingerprints
// pinned in worker/src/services/formViewer.ts, and prints those uploads too
// (assets/pdfjs/<version>/<file>).
//
// Read-only: it uploads nothing. A mismatch means the folder holds a
// different revision than the registry pins — register it as a NEW version
// rather than replacing the old one.

import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const [folder, ...rest] = process.argv.slice(2);
if (!folder) {
  console.error('usage: node scripts/verify-form-sources.mjs <path-to-docs/Forms> --bucket <uploads bucket name>');
  process.exit(2);
}
const bucketIndex = rest.indexOf('--bucket');
const bucket = bucketIndex !== -1 && rest[bucketIndex + 1] ? rest[bucketIndex + 1] : '<UPLOADS_BUCKET_NAME>';
const liveOnly = rest.includes('--live-only');
const guarded = rest.includes('--guarded');
const put = (key, file, sha256, contentType) => (guarded
  ? `put_once "${bucket}/${key}" "${file}" ${sha256} ${contentType}`
  : `npx wrangler r2 object put "${bucket}/${key}" --file "${file}" --content-type ${contentType} --remote`);

// The registry's entries are one JSON object per line (generated).
const registryPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'shared', 'src', 'forms.ts');
const forms = readFileSync(registryPath, 'utf8')
  .split('\n')
  .filter((line) => line.startsWith('  {"id":'))
  .map((line) => JSON.parse(line.trim().replace(/,$/, '')));

let problems = 0;
const commands = [];
for (const form of forms) {
  // The synthetic test form's source is a test fixture, not a PCS document.
  if (!form.source || form.testOnly) continue;
  for (const file of [form.source.file, ...form.source.duplicates]) {
    const path = join(folder, file);
    if (!existsSync(path)) { console.error(`MISSING   ${form.id}: ${file}`); problems++; continue; }
    const sha = createHash('sha256').update(readFileSync(path)).digest('hex');
    if (sha !== form.source.sha256) { console.error(`MISMATCH  ${form.id}: ${file} (${sha.slice(0, 12)} ≠ registered ${form.source.sha256.slice(0, 12)})`); problems++; }
  }
  const key = `forms/sources/${form.id}/v${form.source.version}.pdf`;
  if (!liveOnly || form.live === true) commands.push(put(key, join(folder, form.source.file), form.source.sha256, 'application/pdf'));
}

// The pinned pdf.js files for the in-app viewer.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const viewerSource = readFileSync(join(root, 'worker', 'src', 'services', 'formViewer.ts'), 'utf8');
const pdfjsVersion = /PDFJS_VERSION = '([^']+)'/.exec(viewerSource)?.[1];
const pinned = [...viewerSource.matchAll(/'([a-z0-9_.]+\.(?:mjs|js|wasm))': \{ sha256: '([a-f0-9]{64})', dir: '(build|wasm)'/g)].map((m) => ({ file: m[1], sha256: m[2], dir: m[3] }));
const pdfjsDir = join(root, 'worker', 'node_modules', 'pdfjs-dist');
if (!pdfjsVersion || pinned.length === 0) { console.error('MISSING   pdf.js pins in formViewer.ts'); problems++; }
else if (!existsSync(join(pdfjsDir, 'package.json'))) { console.error('MISSING   worker/node_modules/pdfjs-dist (run pnpm install)'); problems++; }
else {
  const installed = JSON.parse(readFileSync(join(pdfjsDir, 'package.json'), 'utf8')).version;
  if (installed !== pdfjsVersion) { console.error(`MISMATCH  pdf.js ${installed} installed, ${pdfjsVersion} pinned`); problems++; }
  for (const { file, sha256, dir } of pinned) {
    const path = join(pdfjsDir, dir, file);
    const sha = existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : null;
    if (sha !== sha256) { console.error(`MISMATCH  pdf.js ${file}`); problems++; }
    commands.push(put(`assets/pdfjs/${pdfjsVersion}/${file}`, path, sha256, file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript'));
  }
}

console.log(`${forms.filter((f) => f.source && !f.testOnly).length} registered sources and ${pinned.length} pdf.js files checked; ${problems} problem(s).`);
if (problems > 0) process.exit(1);
console.log(`\nUpload commands for the private uploads bucket${liveOnly ? ' (live forms only)' : ''} (printed, not run):\n`);
if (guarded) {
  console.log(`# put_once <bucket/key> <file> <sha256> <content-type>: upload only if absent; never overwrite; verify after.
put_once() {
  local empty got
  empty=$(printf '' | shasum -a 256 | cut -d' ' -f1)
  got=$(npx wrangler r2 object get "$1" --remote --pipe 2>/dev/null | shasum -a 256 | cut -d' ' -f1)
  if [ "$got" = "$3" ]; then echo "present   $1"; return 0; fi
  if [ "$got" != "$empty" ]; then echo "STOP: a different object is already stored at $1 — not overwritten" >&2; return 1; fi
  npx wrangler r2 object put "$1" --file "$2" --content-type "$4" --remote >/dev/null || return 1
  got=$(npx wrangler r2 object get "$1" --remote --pipe 2>/dev/null | shasum -a 256 | cut -d' ' -f1)
  if [ "$got" = "$3" ]; then echo "uploaded  $1"; else echo "STOP: $1 does not match its pin after upload" >&2; return 1; fi
}
set -e
`);
}
console.log(commands.join('\n'));
