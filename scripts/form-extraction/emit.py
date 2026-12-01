import os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.environ.get("FORM_EXTRACT_OUT", os.path.join(HERE, "out"))
os.makedirs(OUT, exist_ok=True)
import json, fitz, hashlib, re
cfg=[c for c in json.load(open(os.path.join(HERE, 'config.json'))) if c['id']!='skills_checklist_icu']
SH=os.path.join(ROOT, 'packages/shared/src/formContent/specialty/')
WK=os.path.join(ROOT, 'worker/src/services/formLayouts/specialtyChecklistData.ts')
import os; os.makedirs(SH,exist_ok=True)
def const(fid): return fid.upper()+'_V1'
def j(v): return json.dumps(v,ensure_ascii=False)
index=[]
layouts=[]
for c in cfg:
    o=json.load(open(os.path.join(OUT, c['id'] + '.json'))); content=o['content']; L=o['layout']
    rev=re.search(r'\[Revised ([^\]]+)\]|\(Revised ([^)]+)\)', fitz.open(os.path.join(ROOT, 'docs/Forms/')+c['file'])[0].get_text())
    revtxt=(rev.group(1) or rev.group(2)) if rev else 'no revision date'
    lines=[]
    lines.append(f"// {content['title']} — source v1 ({c['file'].split('/')[-1]}, {'revised '+revtxt if rev else revtxt}).")
    lines.append("// GENERATED from the source PDF's own text and table structure (never retyped):")
    lines.append("// sections, groups, skills, the rating scale and attestation exactly as printed.")
    if o['skipped']: lines.append("// Source rows with nothing to circle (not asked): "+'; '.join(x if isinstance(x,str) else f"{x[1]} ({x[0]})" for x in o['skipped'])+'.')
    lines.append("import type { ChecklistContent } from '../../formContent';")
    lines.append("")
    lines.append(f"export const {const(c['id'])}: ChecklistContent = {{")
    lines.append(f"  kind: 'skills_checklist',")
    lines.append(f"  title: {j(content['title'])},")
    lines.append(f"  instructions: {j(content['instructions'])},")
    lines.append(f"  ratingScale: {j(content['ratingScale'])},")
    if content.get('ratingColumns'): lines.append(f"  ratingColumns: {j(content['ratingColumns'])},")
    lines.append("  sections: [")
    for s in content['sections']:
        head=', '.join(f"{k}: {j(s[k])}" for k in ('id','title','heading') if k in s)
        lines.append(f"    {{ {head}, items: [")
        for it in s['items']: lines.append(f"      {j(it)},")
        lines.append("    ] },")
    lines.append("  ],")
    if content.get('textTables'): lines.append(f"  textTables: {j(content['textTables'])},")
    lines.append(f"  attestation: {j(content['attestation'])},")
    lines.append(f"  reviewerLine: {j(content['reviewerLine'])},")
    lines.append("};")
    fname=c['id'].replace('skills_checklist_','')
    open(SH+fname+'.ts','w').write('\n'.join(lines)+'\n')
    index.append((c['id'],const(c['id']),fname))
    # compact layout
    xs=[]; rows=[]
    for key,pg,y,xx in L['rows']:
        t=tuple(xx)
        if t not in xs: xs.append(t)
        rows.append([key,pg,y,xs.index(t)])
    layouts.append({'formId':c['id'],'sourceVersion':1,'pages':L['pages'],'name':L['name'],'signature':L['signature'],'date':L['date'],'reviewerName':L['reviewerName'],'reviewerDate':L['reviewerDate'],'xs':[list(x) for x in xs],'rows':rows,'text':L['text'],'choices':L.get('choices',[])})
# shared index
idx=["// Skills checklist content for the specialty packages (generated; see each file).",""]
for fid,cn,fn in index: idx.append(f"import {{ {cn} }} from './{fn}';")
idx.append("import type { ChecklistContent } from '../../formContent';")
idx.append("")
idx.append("/** Source version 1 of each specialty skills checklist, by form id. */")
idx.append("export const SPECIALTY_CHECKLISTS_V1: Readonly<Record<string, ChecklistContent>> = {")
for fid,cn,fn in index: idx.append(f"  {fid}: {cn},")
idx.append("};")
open(SH+'index.ts','w').write('\n'.join(idx)+'\n')
# worker data
w=["// Measured positions for the specialty skills checklists (generated from each source PDF's own text: every circle is",
   "// centred on the printed number the applicant would circle; name, signature, date and the PCS Representative line",
   "// on the source's own rules). Expanded into FormLayouts by specialtyChecklistLayouts.ts.",
   "import type { CompactChecklistLayout } from './specialtyChecklistLayouts';","",
   "export const SPECIALTY_CHECKLIST_LAYOUT_DATA: readonly CompactChecklistLayout[] = ["]
for l in layouts:
    w.append("  {")
    for k in ('formId','sourceVersion','pages','name','signature','date','reviewerName','reviewerDate','xs'):
        w.append(f"    {k}: {j(l[k])},")
    w.append("    rows: [")
    for r in l['rows']: w.append(f"      {j(r)},")
    w.append("    ],")
    w.append(f"    text: {j(l['text'])},")
    if l['choices']: w.append(f"    choices: {j(l['choices'])},")
    w.append("  },")
w.append("];")
open(WK,'w').write('\n'.join(w)+'\n')
print('wrote',len(index),'checklists'); import subprocess
print(subprocess.run(['du','-ch',SH,WK],capture_output=True,text=True).stdout)
