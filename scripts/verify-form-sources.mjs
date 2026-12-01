#!/usr/bin/env node
// Checks a folder of PCS source PDFs (the docs/Forms tree) against the form
// registry (packages/shared/src/forms.ts): every registered source and
// duplicate must exist with exactly the pinned sha256. It also checks the
// pdf.js build the in-app form viewer loads (worker/node_modules/pdfjs-dist)
// against the version and fingerprints pinned in worker/src/services/formViewer.ts.
//
//   node scripts/verify-form-sources.mjs <path-to-docs/Forms> --bucket <uploads bucket> [--live-only]
//       Verify, then PRINT (never run) one `wrangler r2 object put` per object.
//
//   node scripts/verify-form-sources.mjs <path-to-docs/Forms> --bucket <uploads bucket> --upload --remote [--live-only]
//       Verify, then UPLOAD to that bucket, guarded: for each object it reads
//       what is stored at the key first and
//         - skips it when the stored bytes have the pinned sha256,
//         - uploads it only when the key does not exist ("The specified key does not exist."),
//         - STOPS — never overwriting — when a different object is stored there,
//         - stops on any other Wrangler error (authentication, network, CLI),
//       and re-reads every uploaded object to verify its fingerprint. Progress per
//       object and a summary (uploaded / skipped / failed); exits non-zero on any failure.
//       `--local` instead of `--remote` targets Wrangler's local R2 — a rehearsal that touches no
//       real bucket (add `--persist-to <dir>` to keep it out of worker/.wrangler/state).
//
//   --live-only  only forms marked live in the registry (every source is still verified).
//   --guarded    (kept for compatibility) prints the --upload command to run.
//
// Wrangler is always the project's own (worker/node_modules/.bin/wrangler), run from
// worker/ so it finds worker/wrangler.jsonc and your login; source paths are absolute.
// A verification problem means the folder holds a different revision than the registry
// pins — register it as a NEW version rather than replacing the old one. Uploading a
// source never activates a form.

import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const folderArg = args[0] && !args[0].startsWith('--') ? args[0] : null;
if (!folderArg) {
  console.error('usage: node scripts/verify-form-sources.mjs <path-to-docs/Forms> --bucket <uploads bucket> [--live-only] [--upload --remote|--local]');
  process.exit(2);
}
const folder = resolve(folderArg);
const flag = (name) => args.includes(name);
const bucketIndex = args.indexOf('--bucket');
const bucket = bucketIndex !== -1 && args[bucketIndex + 1] && !args[bucketIndex + 1].startsWith('--') ? args[bucketIndex + 1] : null;
const liveOnly = flag('--live-only');
const upload = flag('--upload');
const target = flag('--remote') ? '--remote' : flag('--local') ? '--local' : null;
const persistIndex = args.indexOf('--persist-to');
// --local only: where Wrangler keeps its local R2 (default worker/.wrangler/state).
const persistTo = target === '--local' && persistIndex !== -1 && args[persistIndex + 1] ? ['--persist-to', resolve(args[persistIndex + 1])] : [];

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workerDir = join(root, 'worker');
const wranglerBin = join(workerDir, 'node_modules', '.bin', 'wrangler');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// The registry's entries are one JSON object per line (generated).
const forms = readFileSync(join(root, 'packages', 'shared', 'src', 'forms.ts'), 'utf8')
  .split('\n')
  .filter((line) => line.startsWith('  {"id":'))
  .map((line) => JSON.parse(line.trim().replace(/,$/, '')));

// ── Verify ──────────────────────────────────────────────────────────────────
let problems = 0;
/** Objects to put: { key, file (absolute), sha256, contentType } */
const objects = [];
for (const form of forms) {
  // Synthetic test forms' sources are test fixtures, not PCS documents.
  if (!form.source || form.testOnly) continue;
  for (const file of [form.source.file, ...form.source.duplicates]) {
    const path = join(folder, file);
    if (!existsSync(path)) { console.error(`MISSING   ${form.id}: ${file}`); problems++; continue; }
    const sha = sha256(readFileSync(path));
    if (sha !== form.source.sha256) { console.error(`MISMATCH  ${form.id}: ${file} (${sha.slice(0, 12)} ≠ registered ${form.source.sha256.slice(0, 12)})`); problems++; }
  }
  if (!liveOnly || form.live === true) {
    objects.push({ key: `forms/sources/${form.id}/v${form.source.version}.pdf`, file: join(folder, form.source.file), sha256: form.source.sha256, contentType: 'application/pdf' });
  }
}

const viewerSource = readFileSync(join(workerDir, 'src', 'services', 'formViewer.ts'), 'utf8');
const pdfjsVersion = /PDFJS_VERSION = '([^']+)'/.exec(viewerSource)?.[1];
const pinned = [...viewerSource.matchAll(/'([a-z0-9_.]+\.(?:mjs|js|wasm))': \{ sha256: '([a-f0-9]{64})', dir: '(build|wasm)'/g)].map((m) => ({ file: m[1], sha256: m[2], dir: m[3] }));
const pdfjsDir = join(workerDir, 'node_modules', 'pdfjs-dist');
if (!pdfjsVersion || pinned.length === 0) { console.error('MISSING   pdf.js pins in formViewer.ts'); problems++; }
else if (!existsSync(join(pdfjsDir, 'package.json'))) { console.error('MISSING   worker/node_modules/pdfjs-dist (run pnpm install)'); problems++; }
else {
  const installed = JSON.parse(readFileSync(join(pdfjsDir, 'package.json'), 'utf8')).version;
  if (installed !== pdfjsVersion) { console.error(`MISMATCH  pdf.js ${installed} installed, ${pdfjsVersion} pinned`); problems++; }
  for (const { file, sha256: pin, dir } of pinned) {
    const path = join(pdfjsDir, dir, file);
    const sha = existsSync(path) ? sha256(readFileSync(path)) : null;
    if (sha !== pin) { console.error(`MISMATCH  pdf.js ${file}`); problems++; }
    objects.push({ key: `assets/pdfjs/${pdfjsVersion}/${file}`, file: path, sha256: pin, contentType: file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript' });
  }
}

const sourceCount = forms.filter((f) => f.source && !f.testOnly).length;
console.log(`${sourceCount} registered sources and ${pinned.length} pdf.js files checked; ${problems} problem(s).`);
if (problems > 0) process.exit(1);

const bucketName = bucket ?? '<UPLOADS_BUCKET_NAME>';
const sourcesToPut = objects.filter((o) => o.key.startsWith('forms/')).length;
const label = `${sourcesToPut} source PDF${sourcesToPut === 1 ? '' : 's'}${liveOnly ? ' (live forms only)' : ''} + ${objects.length - sourcesToPut} viewer files`;

if (!upload) {
  if (flag('--guarded')) {
    console.log(`\nGuarded upload of ${label} — run:\n`);
    console.log(`node scripts/verify-form-sources.mjs ${JSON.stringify(folderArg)} --bucket ${bucketName}${liveOnly ? ' --live-only' : ''} --upload --remote`);
    process.exit(0);
  }
  console.log(`\nUpload commands for the private uploads bucket — ${label} (printed, not run; run from worker/):\n`);
  for (const o of objects) console.log(`npx wrangler r2 object put "${bucketName}/${o.key}" --file "${o.file}" --content-type ${o.contentType} --remote`);
  console.log('\n(For a guarded upload that never overwrites and verifies each object, use --upload --remote.)');
  process.exit(0);
}

// ── Guarded upload ──────────────────────────────────────────────────────────
if (!bucket) { console.error('--upload needs --bucket <uploads bucket name>'); process.exit(2); }
if (!target) { console.error('--upload needs --remote (the real bucket) or --local (Wrangler\'s local R2, for a rehearsal)'); process.exit(2); }
if (!existsSync(wranglerBin)) { console.error(`Wrangler not found at ${wranglerBin} — run pnpm install.`); process.exit(2); }

const MISSING = /The specified key does not exist/;

/** Runs the project's Wrangler from worker/; stdout as bytes, stderr as text. */
function wrangler(argv) {
  const r = spawnSync(wranglerBin, argv, { cwd: workerDir, maxBuffer: 256 * 1024 * 1024, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', FORCE_COLOR: '0', NO_COLOR: '1' } });
  if (r.error) return { ok: false, status: null, stdout: Buffer.alloc(0), stderr: String(r.error) };
  // Wrangler colours its messages regardless of NO_COLOR; strip the escape codes so errors read cleanly.
  const stderr = (r.stderr ?? Buffer.alloc(0)).toString('utf8').replace(/\u001b\[[0-9;]*m/g, '');
  return { ok: r.status === 0, status: r.status, stdout: r.stdout ?? Buffer.alloc(0), stderr };
}

/** What is stored at a key: { state: 'missing' } | { state: 'present', sha256, size } | { state: 'error', message } */
function stored(key) {
  const r = wrangler(['r2', 'object', 'get', `${bucket}/${key}`, '--pipe', target, ...persistTo]);
  if (r.ok) return { state: 'present', sha256: sha256(r.stdout), size: r.stdout.length };
  if (MISSING.test(r.stderr)) return { state: 'missing' };
  return { state: 'error', message: r.stderr.trim() || `wrangler exited with status ${r.status}` };
}

const summary = { uploaded: [], skipped: [], failed: [] };
const fail = (o, why) => { summary.failed.push({ key: o.key, why }); console.error(`  FAILED   ${why}`); };
const wranglerVersion = wrangler(['--version']).stdout.toString().trim().split('\n').pop();
console.log(`\nGuarded upload of ${label} to ${bucket} (${target === '--remote' ? 'REMOTE' : 'local rehearsal'}), wrangler ${wranglerVersion} from ${workerDir}\n`);

let stopped = false;
for (const [i, o] of objects.entries()) {
  console.log(`[${String(i + 1).padStart(2)}/${objects.length}] ${o.key}`);
  const before = stored(o.key);
  if (before.state === 'error') {
    // Authentication, network or CLI trouble: nothing after this would be trustworthy.
    fail(o, `could not read the bucket — ${before.message}`);
    stopped = true;
    break;
  }
  if (before.state === 'present') {
    if (before.sha256 === o.sha256) { summary.skipped.push(o.key); console.log('  skipped  already stored with the pinned fingerprint'); continue; }
    fail(o, `a DIFFERENT object is stored here (sha256 ${before.sha256.slice(0, 12)}…, ${before.size} bytes; pinned ${o.sha256.slice(0, 12)}…) — not overwritten`);
    stopped = true;
    break;
  }
  const put = wrangler(['r2', 'object', 'put', `${bucket}/${o.key}`, '--file', o.file, '--content-type', o.contentType, target, ...persistTo]);
  if (!put.ok) { fail(o, `upload failed — ${put.stderr.trim() || `wrangler exited with status ${put.status}`}`); stopped = true; break; }
  const after = stored(o.key);
  if (after.state !== 'present' || after.sha256 !== o.sha256) {
    fail(o, after.state === 'present' ? `uploaded object does not match its pin (got ${after.sha256.slice(0, 12)}…)` : `uploaded object could not be read back — ${after.state === 'error' ? after.message : 'missing'}`);
    stopped = true;
    break;
  }
  summary.uploaded.push(o.key);
  console.log('  uploaded and verified');
}

const notReached = objects.length - summary.uploaded.length - summary.skipped.length - summary.failed.length;
console.log(`\nSummary: ${summary.uploaded.length} uploaded, ${summary.skipped.length} skipped (already stored), ${summary.failed.length} failed${stopped && notReached > 0 ? `, ${notReached} not attempted (stopped at the first failure)` : ''}.`);
for (const f of summary.failed) console.error(`  ${f.key}: ${f.why}`);
if (summary.failed.length > 0) { console.error('\nFix the problem above and re-run: stored objects are skipped, so re-running is safe.'); process.exit(1); }
