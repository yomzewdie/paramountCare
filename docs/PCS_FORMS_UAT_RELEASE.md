# PCS Forms — UAT release runbook

Release of the PCS Forms implementation into the **existing** UAT environment (no new
environment, EAS project, TestFlight app, Worker, database or portal, and no applicant-level
targeting — activation stays per environment). Every step is run by hand, together, in order.
Both switches stay off until Step F:

```
PCS_FORMS_ENABLED=false
PCS_FORMS_SPECIALTY_ENABLED=false
```

## Verified configuration (read-only checks, 2026-11-30)

| Item | Value |
|---|---|
| Repository / branch | `~/nursing-onboarding-poc`, `platform/mobile-app` (HEAD `2d6ca9c`) |
| UAT Worker | `worker-uat` (`wrangler.jsonc` env `uat`), https://worker-uat.yomzewdie.workers.dev — current version `8f348486-d5b1-47c9-908a-a4ac504c2d4e` (deployed 2026-11-24, = HEAD) |
| UAT D1 | `paramountcare-db-uat` — no pending migrations; this release adds none |
| UAT R2 | `paramountcare-uploads-uat` (private) |
| Admin Portal | Vercel `paramount9/paramount-care-admin-uat`, root `frontend`, **production branch `platform/mobile-app`** — a push deploys it |
| EAS | project `760d3c4c-d127-415f-b7b2-22c4bbc2dad8`, owner `yomzewdie`; profile `uat-testflight` (extends `uat`: `APP_ENV=uat`, `API_BASE_URL=https://worker-uat.yomzewdie.workers.dev`, EAS environment `preview`, store distribution, remote `autoIncrement`) |
| iOS app | `com.paramountcare.applicant.uat`, ASC app id `6815871606`; latest build **8** (`uat-testflight`, 2026-11-24) → next build **9** |
| Android | profile `uat-android` (internal APK, same UAT Worker), `com.paramountcare.applicant_uat`; last build 2 (2026-09-24) |

## Step A — Git checkpoint

See "Commit" in the release report for the exact staging list. After pushing:
- GitHub Actions `CI` runs on `platform/mobile-app` (typecheck, lint, worker/frontend/mobile tests, frontend build, Worker dry run).
- **Vercel deploys the UAT Admin Portal from the push.** That is safe before the Worker: every
  new portal field is optional and the new controls (signoff, Generate missing forms, answers)
  appear only when the Worker returns their data.

## Step B — UAT source assets (private R2)

Upload **all 48 registered source PDFs + the 7 pinned viewer files**. Uploading a source never
activates a form: only `live` forms can be active, so the 18 inactive sources (TB, declinations,
Application, ER/PICU/Acute Dialysis/GI Lab/EMT/CST/CT Tech) stay unused until a later version
activates them — and are already in place for that.

```bash
cd ~/nursing-onboarding-poc
node scripts/verify-form-sources.mjs docs/Forms --bucket paramountcare-uploads-uat                       # verify only: 48 sources, 7 pdf.js files, 0 problems
node scripts/verify-form-sources.mjs docs/Forms --bucket paramountcare-uploads-uat --upload --local \
  --persist-to /tmp/pcs-r2-rehearsal                                                                       # optional rehearsal against local R2 (no remote)
node scripts/verify-form-sources.mjs docs/Forms --bucket paramountcare-uploads-uat --upload --remote      # the real upload
```

The uploader runs the project's own Wrangler (`worker/node_modules/.bin/wrangler`) from `worker/`
with absolute paths, so it works from any directory. For each of the 55 objects it reads the key
first: an object already stored with the pinned sha256 is **skipped**; a missing key (Wrangler's
"The specified key does not exist.") is **uploaded and read back to verify**; a **different**
object at the key, or any other Wrangler error (authentication, network, CLI), **stops** the run
with the message — nothing is ever overwritten. It prints progress and a summary (uploaded /
skipped / failed / not attempted) and exits non-zero on failure. Re-running is safe: stored objects
are skipped (e.g. `pcs_application/v1.pdf`, already uploaded by hand, is skipped if it matches).

## Step C — UAT Worker (flags off)

```bash
cd ~/nursing-onboarding-poc/worker
grep -n '"PCS_FORMS' wrangler.jsonc          # uat: PCS_FORMS_ENABLED "false", PCS_FORMS_SPECIALTY_ENABLED "false"
npx wrangler deploy --env uat --dry-run      # bindings: paramountcare-uploads-uat, paramountcare-db-uat, both flags "false"
npx wrangler deploy --env uat
npx wrangler deployments list --env uat      # note the new version id (rollback target stays 8f348486-…)
```

Smoke-test with the **existing Build 8** (flags off): sign in, continue an in-progress
applicant, upload a document, submit a test applicant, review/correct/clear in the portal.
Expected: no PCS Forms step, the JCAHO acknowledgement step as before, unchanged completion.

## Step D — TestFlight Build 9

```bash
cd ~/nursing-onboarding-poc/mobile
npx eas-cli build:version:get --platform ios --profile uat-testflight    # expect 8
npx eas-cli build --platform ios --profile uat-testflight                 # autoIncrement → 9
# Submit THAT build by id (not --latest):
npx eas-cli build:list --platform ios --profile uat-testflight --limit 1 --json --non-interactive
npx eas-cli submit --platform ios --profile uat-testflight --id <BUILD_ID_FROM_ABOVE>
```

Before submitting, confirm in the build page: version 0.1.0 (9), bundle id
`com.paramountcare.applicant.uat`, commit = the checkpoint commit, `API_BASE_URL` =
worker-uat. In App Store Connect add build 9 to the **Paramount UAT** TestFlight group.

## Step E — Install and smoke-test (flags off)

Install Build 9; repeat the Step C smoke test. Existing applicants continue where they were.

## Step F — Enable PCS Forms in UAT (after Build 9 is in testers' hands)

Activation is per environment. With `PCS_FORMS_ACTIVE_FORMS` unset, every **live** form is
active: the 4 general forms (Fingernail Policy, JCAHO Handbook, JCAHO Guidelines Review, Latex
Allergy) and — with the specialty switch — the 13 complete packages. TB, the declinations and
every prepared/incomplete form are not live and cannot be activated by configuration.

```bash
cd ~/nursing-onboarding-poc/worker
# In wrangler.jsonc env "uat" → vars: "PCS_FORMS_ENABLED": "true", "PCS_FORMS_SPECIALTY_ENABLED": "true"
# (commit that one-line change separately: "chore: enable PCS Forms in UAT")
npx wrangler deploy --env uat --dry-run      # confirm both "true", UAT bindings
npx wrangler deploy --env uat
```

Keep `wrangler.jsonc` the source of truth (dashboard edits are overwritten by the next deploy).

What testers will see (by design — documented, not a blocker for testing):
- **Build 8 can't complete PCS Forms.** Once enabled, submission requires the forms; an applicant
  still on Build 8 gets a submission error. Enable only after Build 9 is distributed; ask testers
  to update.
- **The old in-app JCAHO acknowledgement step is replaced** by the official Guidelines Review for
  anyone who hadn't submitted (an applicant who already did the old step signs the official form).
- **Every selected specialty's package is assigned where available** (Build 10 + the matching
  Worker). Available: CNA; RN ICU, Med-Surg, Tele-DOU, OR, PACU, L&D/Post-Partum, Nursery/NICU,
  Cath Lab, Psychiatric; Tech RRT, X-Ray Tech, Anesthesia Tech. Unavailable packages (ER, PICU,
  SDS, Interventional Radiology, GI Lab, Acute Dialysis, CT Tech, EMT, CST; every NP package; LVN
  Med-Surg/Tele-DOU/ER) are listed once as information and **do not block** — the tester completes
  what is available and submits. Packages are never partly assigned.
  *Build 9 still applies the old single-specialty rule on the device*: with Build 9 a tester
  must choose exactly one available specialty to submit.
- Already-submitted and cleared applications are unaffected (their requirements are frozen).

## Specialty packages: UAT vs production

| | UAT (now) | Possible production rule (PCS to decide) |
|---|---|---|
| Several specialties | Every available package assigned | Same |
| A selected specialty with no available package (missing/incorrect source, not approved for the position) | Reported once to the applicant as information; **does not block**; recorded as `unavailable` with the reason in `submissionRecord.specialtyCoverage` and shown in Admin ("Specialty forms") | Block submission until PCS supplies an approved package, or require a recruiter to waive it |
| NP / LVN with "Registered Nurse" wording | Not assigned (held); unavailable | Approved wording or NP/LVN versions required |

Nothing in the record needs migrating to switch rules: the coverage already distinguishes given,
completed packages from unavailable ones.

## Step G — Test

Representative coverage: Fingernail (Read + Sign); JCAHO Handbook (73-page scanned viewer) and
Guidelines Review (handbook link, official acknowledgement); Latex (Yes/No); CNA (standard
checklist); ICU (multi-section); OR (Scrub/Circulate); Med-Surg (optional Yes/No); RRT (optional
text tables); X-Ray (long checklist); each package's Job Description; PCS Representative signoff;
Needs Correction → re-sign → revision 2. Record business feedback against
`docs/FORMS_EXPANSION_AUDIT.md` → "Consolidated outstanding PCS decisions".

## Step H — Rollback

Fastest (no code change): set the variables back and redeploy the same code:

```bash
cd ~/nursing-onboarding-poc/worker
# In wrangler.jsonc env "uat" → both PCS_FORMS_* vars back to "false"
grep -n '"PCS_FORMS' wrangler.jsonc
npx wrangler deploy --env uat
```

(Variables changed in the Cloudflare dashboard are overwritten by the next `wrangler deploy` —
keep `wrangler.jsonc` the source of truth.) If the new Worker itself must be withdrawn:
`npx wrangler rollback 8f348486-d5b1-47c9-908a-a4ac504c2d4e --env uat` (the pre-release version;
PCS data written meanwhile stays stored, unused).

With the flags off: the PCS Forms step and its requirements disappear for in-progress applicants
(the old JCAHO acknowledgement step returns for anyone who hadn't done it); saved signatures,
drafts and answers stay stored; completed PDFs, submission records and Admin recovery are
unaffected; Builds 8 and 9 both onboard normally.

## Real-device checklist

Automated tests cover logic, server enforcement, PDF placement and Admin rendering. These need a
real device (Build 9 on iPhone; the `uat-android` APK on Android):

**Viewer** — first load spinner; single-page (Fingernail), multi-page (ICU JD), scanned 73-page
JCAHO Handbook: scroll end to end, pinch-zoom, memory (no reload/crash), back and reopen;
airplane mode → error + Try again; expired sign-in (~1 h idle) → Try again recovers; iOS
Lockdown Mode renders (no-WebAssembly decoders).
**Accessibility** — largest Dynamic Type / font scale (rating chips wrap); VoiceOver and TalkBack
announce page labels, checkbox (acknowledgement/attestation) text, rating "0, THEORY ONLY"…,
OR column names, text-table fields, signature field, section "n of m rated". Known limitation:
the PDF's own text is not read aloud. Displaying a document does not prove it was read.
**Questionnaire / checklist** — Latex Yes/No required; nothing preselected; ICU long checklist;
OR Scrub/Circulate; Med-Surg optional Yes/No; RRT optional tables; rapid taps; leave and return;
background the app mid-edit; force-quit and reopen (answers restored; at most the last ~1 s of
taps may be lost if the app is killed without first going to the background); airplane mode while
rating ("couldn't be saved", then saves on reconnect); sign.
**Submission / Admin** — completion %; missing form blocks submit; submit; Admin View/Download each
signed PDF (layout as on the original); answers by section; signoff copy; Needs Correction →
applicant re-signs → revision 2 + earlier kept; Generate missing forms.
