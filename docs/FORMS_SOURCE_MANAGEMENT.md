# PCS Form Sources — Storage, Versions and Activation

How Paramount Care's source PDFs are stored, how a new version is introduced without
disturbing anything already signed, and how PCS Forms is switched on in an environment.

## Where things live

| What | Where | In Git? |
|---|---|---|
| Source PDFs (canonical) | Private R2 bucket of each environment: `forms/sources/<formId>/v<version>.pdf` | No |
| Source PDFs (staging) | Local `docs/Forms/` (ignored by `.gitignore`) | No |
| Which PDF each form/version is | `packages/shared/src/forms.ts` — file, version, PCS revision, **sha256**, pages | Yes |
| Field positions per version | `worker/src/services/formLayouts.ts` (+ `formLayouts/`: job descriptions, specialty checklists in compact form) | Yes |
| Extraction tooling (checklist content + positions from the PDFs) | `scripts/form-extraction/` (Python + PyMuPDF; not part of any build) | Yes |
| In-app viewer library | R2 `assets/pdfjs/<version>/<file>` — pdf.js + its image decoders, pinned by sha256 in `worker/src/services/formViewer.ts` | No (from `pdfjs-dist`) |
| Questionnaire / checklist content per version | `packages/shared/src/formContent.ts` (+ `formContent/`) — questions, options, skills, rating scale, exactly as printed | Yes |
| Completed (signed) forms | R2 `forms/completed/<applicationId>/<formId>/v<version>/r<revision>.pdf`, written once | No |
| PCS Representative signoff copies | R2 `forms/reviewed/<applicationId>/<formId>/v<version>/r<revision>.pdf` (revision = the applicant copy signed off), written once | No |

The Worker serves or signs a source only if its bytes match the registry's sha256 for that
version, so a file replaced in place is refused rather than silently used.

No PCS source PDF is in Git. The automated tests use **synthetic** forms (registry `testOnly`,
pinned to `worker/test/fixtures/syntheticFormFixture.ts`) that are active only when the Worker's
`ENVIRONMENT` is `test`: a two-version Read + Sign form (`synthetic_read_sign`), a questionnaire
(`synthetic_questionnaire`) and a two-page skills checklist (`synthetic_skills_checklist`). CI
exercises the real integrity check, layouts, stamping, answers, version history, recovery,
corrections and staff signoff without any PCS document.

### Verifying the real sources locally

With `docs/Forms` present:

1. `node scripts/verify-form-sources.mjs docs/Forms --bucket <bucket>` — every registered
   source matches its pinned sha256.
2. `pnpm --filter worker exec vitest run --config vitest.config.node.mts test/node/formPdf.spec.ts test/node/pcsFormRenders.spec.ts`
   — the real-source tests run (they are skipped when `docs/Forms` is absent, as in CI): pins,
   and name, signature, date, answers, circled ratings and the signoff line on the sources' own
   lines for the Fingernail Policy, JCAHO Guidelines Review, Latex, TB, ICU Job Description and
   ICU Skills Checklist.
3. For any new layout, render a completed copy and inspect every page before releasing the form:
   `PCS_RENDER_OUT=<dir>` keeps the rendered PDFs from step 2.

## Checking and uploading sources

```
node scripts/verify-form-sources.mjs docs/Forms --bucket <environment bucket>
```

Checks every registered source (and its duplicates) and the pinned pdf.js files, then
**prints** — never runs — the `wrangler r2 object put` commands for that bucket
(`paramountcare-uploads-dev`, `paramountcare-uploads-uat`, …). Review, then run them.

## Introducing a new version of a source PDF

A new PCS revision is always a **new version**; never overwrite an existing version's object.

1. Put the new PDF in `docs/Forms/` (keep the old one until step 7).
2. In `forms.ts`, raise the form's `source.version` and update `sha256`, `pages`, `bytes`,
   `revision` (the generator in the forms audit computes these from the file).
   Move the previous `source` into the form's `previousSources` — **never delete a version
   anyone may have signed**: a signed copy is always regenerated on the exact version signed.
3. Measure and add the new version's placements in `formLayouts.ts`, and **keep the old
   version's entry**. Render and inspect a completed copy.
4. Run `verify-form-sources.mjs`; upload the new key `forms/sources/<formId>/v<new>.pdf`.
   **Leave every earlier version's object in place.**
5. Deploy. Effects:
   - Applicants who signed the old version but haven't submitted see *"This form was updated —
     please review and sign it again"*; their old signature no longer satisfies the step.
   - Submitted applications keep their completed PDF exactly as signed.
   - A submitted application whose signed copy is missing is still recovered on the version it
     signed (its submission record names the version and fingerprint) — no need to repair
     outstanding applications before introducing a version.
6. Keep the old staging file too, or at least its R2 object, for as long as anyone may have
   signed that version.

## Switching PCS Forms on in an environment

PCS Forms is controlled by the Worker, per environment (`worker/wrangler.jsonc` `vars`):

- `PCS_FORMS_ENABLED` — off unless exactly `"true"` (the committed value is `"false"`).
- `PCS_FORMS_ACTIVE_FORMS` — optional comma-separated allowlist of form ids; narrows the
  forms marked `live` in the registry, never widens it.
- `PCS_FORMS_SPECIALTY_ENABLED` — position/specialty packages (Job Descriptions, Skills
  Checklists); off unless exactly `"true"` (committed `"false"`). Kept off until PCS decides how
  an applicant with several specialties is assigned. When on, an applicant with no specialty,
  several specialties, or a specialty whose package isn't complete and active is told so and the
  PCS Forms step stays incomplete — never a silent pick or bypass.
- A form can be catalogued for a position but **held** for it (`activationHeldFor` in the
  registry — today NP for every RN/NP specialty form and LVN for the Med-Surg, Tele-DOU and ER
  forms, whose sources name "Registered Nurse"). A held form is never assigned to that
  position, so its package is incomplete and the applicant is told so. Forms marked
  "prepared" (not `live`) — ER, PICU, Acute Dialysis, GI Lab, EMT and CST job descriptions,
  the CT Tech and CST checklists — have content/layouts and tests but can't be activated.

Off: no PCS Forms step, nothing required or generated, every app build works, and nothing
stored (signatures, drafts, completed PDFs) is removed — switching it on again resumes where
applicants left off. A form can be released or held back with `PCS_FORMS_ACTIVE_FORMS` alone
(no app release) as long as the installed app supports its type. The app build with this batch
supports Read + Sign, Handbook (read-only), Questionnaire and Skills Checklist; it renders
questions and skills from the content the Worker sends, so a new checklist of a supported type
needs content + layout in the Worker, not an app release. An older build supports Read + Sign
only — do not activate questionnaires or checklists until the new build is installed.

While the JCAHO Guidelines Review is active, the old in-app `jcaho_review` acknowledgement step is
not asked for (it is replaced, so nobody acknowledges twice). Applications already submitted with
the old step keep it as submitted.

Order for an environment:
1. Upload the sources and pdf.js files (`verify-form-sources.mjs`).
2. Ship and install the mobile build that has PCS Forms.
3. Deploy the Worker with `PCS_FORMS_ENABLED` still `"false"`; smoke-test.
4. Set `PCS_FORMS_ENABLED` to `"true"` and redeploy (or set the variable in the dashboard).

To roll back, set it to `"false"` again — nothing is lost.

## What a submitted application must carry

At submission, the application snapshot records exactly which signed PDFs it requires — the
I-9, the W-4, and each signed PCS form with the source version and fingerprint signed
(`submissionRecord`), alongside the signatures themselves. That record is final: switching
PCS Forms on or off, changing the active forms, assigning forms differently or publishing a
new source version never changes what an already-submitted application requires.

- **Recorded applications:** a required PDF that wasn't stored shows as **Signed forms
  missing** (with the exact problem when one is known — e.g. a missing or altered source for
  that version), blocks clearance (no override), and **Generate missing forms** recovers it on
  the recorded version. Recovery works whatever the PCS Forms switch says.
- **Applications submitted before the record existed:** nothing is retroactively required and
  nothing new blocks clearance. A missing I-9 or W-4 is offered under **Not generated at
  submission**, generated only from complete original signed data — never fabricated.

Recovery is idempotent and write-once: storage itself refuses a second write to a key, so
concurrent repairs produce one PDF and never overwrite one.

## Adding or revising a skills checklist

1. Add the source to the registry (sha256, pages, revision) and an entry to
   `scripts/form-extraction/config.json` (rating columns, text tables, in-row choices or a
   heading's scope if the source has them).
2. `python3 scripts/form-extraction/gen.py <id>` then `emit.py` — it refuses to write unless
   every printed "0" maps to one rating slot.
3. Run the node render tests with `PCS_RENDER_OUT=<dir>`; they check every circle sits on the
   printed number of its value, then render a sample with varied ratings and the signoff copy.
   Inspect every page. A form is not complete on automated tests alone.
4. A new version of a signed source keeps the old version's content and layout (never edit
   them in place).

## Staff review of signed forms

- A signed **skills checklist** is an optional review requirement (`form:<formId>`) on the
  clinician's document reviews — for a submitted application, taken from its immutable records
  (the submission record; the clinician list uses the application's completed PDFs), never
  from session data: Pending until reviewed, never required for clearance; a
  correction blocks clearance only while open. The applicant answers a correction by re-signing
  the form in the app, which stores the next revision immediately (the earlier one is kept,
  superseded) and returns the review to Pending.
- **PCS Representative signoff** (Admin → application → Completed PCS forms → Answers): a
  separate write-once copy of the applicant's current signed revision with the staff member's
  name and the date (Pacific) on the source's reviewer line, audited (`pcs_form_reviewed`). The
  applicant's PDF is never altered; one signoff per applicant revision; it changes no review or
  clearance state.

## In-app viewer: limitations and device testing

- The viewer renders the original PDF as page images (pdf.js), so a screen reader hears page
  labels ("Page 3 of 73") but not the PDF's text. The acknowledgement sentence and signature
  are native, accessible controls. Adding pdf.js's text layer is a possible later improvement.
- Showing a PDF is not evidence that anyone read or understood it; the applicant's explicit
  acknowledgement and signature are the record.
- The viewer is verified in desktop Chrome (a good proxy for Android's WebView, not for iOS).
  It must be checked on real iOS and Android devices before UAT — see the device checklist in
  the forms audit.
