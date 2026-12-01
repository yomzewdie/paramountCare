import os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.environ.get("FORM_EXTRACT_OUT", os.path.join(HERE, "out"))
os.makedirs(OUT, exist_ok=True)
import fitz, re, json
F=os.path.join(ROOT, 'docs/Forms/')
JDS={
 'job_description_cna':'CNA/CNA Job Description.pdf',
 'job_description_med_surg':'RN:NP/Med-Surg/Med-Surg Job Description.pdf',
 'job_description_tele_dou':'RN:NP/Tele-DOU/Tele-DOU Job Description.pdf',
 'job_description_er':'RN:NP/ER/ER Job Description.pdf',
 'job_description_or':'RN:NP/OR/OR Job Description.pdf',
 'job_description_pacu':'RN:NP/PACU/PACU job description.pdf',
 'job_description_l_and_d':'RN:NP/L&D : Post Partum/L&D : Post-Partum Job Description.pdf',
 'job_description_nursery_nicu':'RN:NP/Nursery : NICU/Nursery : NICU Job Description.pdf',
 'job_description_picu':'RN:NP/PICU/PICU Job Description.pdf',
 'job_description_cath_lab':'RN:NP/Cath Lab/Cath Lab Job Description.pdf',
 'job_description_acute_dialysis':'RN:NP/Acute Dialysis/Acute Dialysis Job Description.pdf',
 'job_description_psychiatric':'RN:NP/Psychiatric/Psychiatric Job Description.pdf',
 'job_description_gi_lab':'GI Lab/GI Lab Job Description.pdf',
 'job_description_rrt':'RRT/RRT Job Description.pdf',
 'job_description_emt':'Tech/EMT/EMT Job Description.pdf',
 'job_description_xray_tech':'Tech/X-Ray Tech/X-ray Tech Job Description.pdf',
 'job_description_cst':'Tech/OR Tech (CST)/OR Tech (CST) Job Description.pdf',
 'job_description_anesthesia_tech':'Tech/Anesthesia Tech/Anesthesia Tech Job Description.pdf',
}
def runs(d):
    out=[]
    for pno,p in enumerate(d):
        H=p.rect.height
        for b in p.get_text('dict')['blocks']:
            for l in b.get('lines',[]):
                for sp in l['spans']:
                    for m in re.finditer(r'_{8,}',sp['text']):
                        x0,x1=sp['bbox'][0],sp['bbox'][2]; n=len(sp['text'])
                        out.append({'page':pno+1,'x0':x0+(x1-x0)*m.start()/n,'x1':x0+(x1-x0)*m.end()/n,'base':H-sp['origin'][1]})
    return out
def labels(d,word):
    res=[]
    for pno,p in enumerate(d):
        H=p.rect.height
        for b in p.get_text('dict')['blocks']:
            for l in b.get('lines',[]):
                t=''.join(s['text'] for s in l['spans']).strip()
                if t.startswith(word): res.append({'page':pno+1,'x':l['bbox'][0],'base':H-l['spans'][0]['origin'][1]})
    return res
res={}
for fid,f in JDS.items():
    d=fitz.open(F+f); H=d[0].rect.height; R=runs(d)
    def above(lab):
        # the rule just above a label: same page within 30pt, else the last rule at the bottom of the previous page
        same=[r for r in R if r['page']==lab['page'] and 0<r['base']-lab['base']<30 and r['x0']-8<=lab['x']<=r['x1']]
        if same: return min(same,key=lambda r:r['base']-lab['base'])
        prev=[r for r in R if r['page']==lab['page']-1 and r['base']<90 and r['x0']-8<=lab['x']<=r['x1']]
        return min(prev,key=lambda r:r['base']) if prev else None
    sig=labels(d,'Employee Signature')[-1]; date=[l for l in labels(d,'Date') if l['page']==sig['page'] and abs(l['base']-sig['base'])<3][-1]
    name=[l for l in labels(d,'Print Name')][-1]
    rs,rd,rn=above(sig),above(date),above(name)
    out={'pages':d.page_count,
      'signature':{'page':rs['page'],'x':round(rs['x0']+2,1),'y':round(rs['base']+2,1),'width':round(min(rs['x1']-rs['x0']-4,180),1),'height':22},
      'date':{'page':rd['page'],'x':round(rd['x0']+3,1),'y':round(rd['base']+2,1),'maxWidth':round(rd['x1']-rd['x0']-6,1)},
      'name':{'page':rn['page'],'x':round(rn['x0']+3,1),'y':round(rn['base']+2,1),'maxWidth':round(rn['x1']-rn['x0']-6,1)}}
    res[fid]=out
    print(fid,out)
json.dump(res,open(os.path.join(OUT, 'jd_layouts.json'),'w'),indent=1)
