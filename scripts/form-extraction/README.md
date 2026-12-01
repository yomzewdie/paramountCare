# Form extraction (skills checklists, job descriptions)

Reads the PCS source PDFs in `docs/Forms/` (never in Git) and writes, for each
skills checklist in `config.json`, the applicant-facing content
(`packages/shared/src/formContent/specialty/<id>.ts`) and the measured stamping
positions (`worker/src/services/formLayouts/specialtyChecklistData.ts`); and,
for job descriptions, the signature/date/name positions (`out/jd_layouts.json`,
hand-copied into `worker/src/services/formLayouts/jobDescriptions.ts`).

Requires Python 3 with PyMuPDF (`pip install pymupdf`). Not part of any build.

    python3 scripts/form-extraction/gen.py          # all checklists -> out/*.json
    python3 scripts/form-extraction/emit.py         # out/*.json -> TS files
    python3 scripts/form-extraction/jdlayout.py     # job description signature blocks

`gen.py` refuses to write a checklist unless every printed "0" maps to exactly
one rating slot (or a recorded heading) — a structural change in a new source
version fails loudly. After regenerating, run the node render tests with
`PCS_RENDER_OUT=<dir>` and inspect every page before release
(docs/FORMS_SOURCE_MANAGEMENT.md). The ICU checklist's shipped layout predates
this tool and is kept as signed; `gen.py` reproduces its content exactly.
