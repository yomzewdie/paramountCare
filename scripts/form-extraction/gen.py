import os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.environ.get("FORM_EXTRACT_OUT", os.path.join(HERE, "out"))
os.makedirs(OUT, exist_ok=True)
import fitz, json, re, sys, string
F=os.path.join(ROOT, 'docs/Forms/')
DIG={'0','1','2','3'}
def norm(s): return re.sub(r'\s+',' ',(s or '').replace('\n',' ')).strip()
def strip_bullet(s): return re.sub(r'^[••]\s*','',s).strip()

def first_line_after(lines, pat):
    for i,l in enumerate(lines):
        if re.search(pat,l): return i
    return -1

def generate(form_id, path, columns=None, heading_sections=None, text_tables=None, skip_rows=(), heading_end=None, item_choices=None):
    d=fitz.open(F+path)
    H=d[0].rect.height
    # rating columns: x of the '0' digits
    zeros=[]
    for p in d:
        zeros+= [round((w[0]+w[2])/2) for w in p.get_text('words') if w[4]=='0' and w[0]>250]
    zx=sorted(set(zeros))
    clusters=[]
    for x in zx:
        if clusters and x-clusters[-1][-1]<30: clusters[-1].append(x)
        else: clusters.append([x])
    clusters=[c for c in clusters if sum(zeros.count(v) for v in c)>3]
    centers=[sum(c)/len(c) for c in clusters]
    ncols=len(centers)
    assert (ncols==1 and not columns) or (columns and ncols==len(columns)), (form_id, centers)
    label_limit=min(centers)-18
    # header texts
    p1=d[0].get_text().splitlines()
    p1n=[norm(l) for l in p1 if norm(l)]
    i_name=first_line_after(p1n,r'^PRINT NAME'); i_inst=first_line_after(p1n,r'^Please CIRCLE')
    title=' '.join(p1n[i_name+1:i_inst]).strip()
    instructions=p1n[i_inst]
    scale_line=p1n[i_inst+1]
    scale=[{'value':m.group(1),'label':norm(m.group(2))} for m in re.finditer(r'(\d)\s*=\s*(.+?)(?=\s+\d\s*=|$)',scale_line)]
    assert [s['value'] for s in scale]==['0','1','2','3'], (form_id, scale_line)
    alltext='\n'.join(p.get_text() for p in d)
    m=re.search(r'(The information I have given[\s\S]*?facilities\.)',alltext)
    attestation=norm(m.group(1))
    sections=[]; circles=[]; skipped=[]; tables=[]; cur=None; group=None; group_x=None; heading=None
    in_text=None; seen=set(); used_zero=set(); ignored=[]; stack=[]
    def pop_group():
        g=stack.pop()
        if g['kids']==0: skipped.append(g['label'])
    def flush_stack():
        while stack: pop_group()
    for pno,page in enumerate(d):
        words=page.get_text('words')
        boldspans=[sp['bbox'] for b in page.get_text('dict')['blocks'] for l in b.get('lines',[]) for sp in l['spans'] if ('Bold' in sp['font'] or (sp['flags'] & 16)) and sp['text'].strip()]
        tabs=page.find_tables().tables
        for ti,t in enumerate(tabs):
            # rows: the detected table rows, but a "row" that holds several
            # rated lines (a merged table) is split at each line of digits.
            rowspans=[]
            for row in t.rows:
                y0,y1=row.bbox[1],row.bbox[3]
                zs=sorted({round((w[1]+w[3])/2) for w in words if w[4]=='0' and y0<(w[1]+w[3])/2<y1 and w[0]>label_limit})
                lines=[]
                for z in zs:
                    if not lines or z-lines[-1]>4: lines.append(z)
                if len(lines)>1:
                    lab=sorted({round((w[1]+w[3])/2) for w in words if y0<(w[1]+w[3])/2<y1 and w[0]<label_limit and w[0]>=t.bbox[0]-2})
                    extra=[]
                    for z in lab:
                        if min(abs(z-L) for L in lines)>6 and (not extra or z-extra[-1]>4): extra.append(z)
                    allc=sorted(lines+extra)
                    bounds=[y0]+[(allc[k]+allc[k+1])/2 for k in range(len(allc)-1)]+[y1]
                    for k in range(len(allc)): rowspans.append((bounds[k],bounds[k+1],[None],True))
                else:
                    rowspans.append((y0,y1,row.cells,False))
            class R: pass
            rowobjs=[]
            for a,b,cells,split in rowspans:
                r=R(); r.bbox=(t.bbox[0],a,t.bbox[2],b); r.cells=cells if not split else [(t.bbox[0],a,t.bbox[0]+10,b)]; rowobjs.append(r)
            for row in rowobjs:
                y0,y1=row.bbox[1],row.bbox[3]
                rw=[w for w in words if y0<(w[1]+w[3])/2<y1 and w[0]>=t.bbox[0]-2 and w[2]<=t.bbox[2]+2]
                digs=[w for w in rw if w[4] in DIG and w[0]>label_limit]
                lw=sorted([w for w in rw if w[0]<label_limit],key=lambda w:(round(w[1]/2),w[0]))
                label=norm(' '.join(w[4] for w in lw))
                rightw=[w for w in rw if w[0]>=label_limit and w[4] not in DIG]
                righttext=norm(' '.join(w[4] for w in sorted(rightw,key=lambda w:(round(w[1]/2),w[0]))))
                lx=lw[0][0] if lw else None
                # overlapping detected tables: each printed line is read once
                sig_words=lw+digs
                if sig_words:
                    sig=(pno,round(min(w[1] for w in sig_words)),round(min(w[0] for w in sig_words)))
                    if sig in seen: continue
                    seen.add(sig)
                # text-table mode (RRT)
                if text_tables:
                    hit=[tt for tt in text_tables if label.startswith(tt['title'])]
                    if hit:
                        in_text=dict(hit[0]); in_text['rows']=[]; in_text['other']=[]; in_text['value_x']=None; in_text['_others']=False
                        tables.append(in_text); continue
                if in_text is not None:
                    cells=[c for c in row.cells if c]
                    if label==in_text.get('labelHeader'):
                        continue
                    if in_text['value_x'] is None and len(cells)>1: in_text['value_x']=round(cells[-1][0]+4,1)
                    if in_text.get('otherLabel') and label.startswith(in_text['otherLabel'].split(':')[0]):
                        in_text['_others']=True; continue
                    base=round(H-y1+4,1)
                    if in_text['_others']:
                        in_text['other'].append({'page':pno+1,'y':base,'labelX':round(cells[0][0]+4,1)})
                    elif label:
                        in_text['rows'].append({'label':label,'page':pno+1,'y':base})
                    continue
                if not label and not digs: continue
                if label in skip_rows: skipped.append(label); continue
                letters_=[ch for ch in label if ch.isalpha()]
                mostly_upper=len(letters_)>3 and sum(ch.isupper() for ch in letters_)/len(letters_)>0.85 and not label.endswith(':')
                header_with_digits=bool(digs) and bool(re.match(r'^[A-Z]\.\s',label)) and mostly_upper
                if header_with_digits:
                    ignored.append(label); digs=[]
                if not digs:
                    firstcell=row.cells[0]
                    first_txt=norm(page.get_textbox(fitz.Rect(firstcell))) if firstcell else ''
                    is_section=(not first_txt and not row.cells==[None]) or bool(re.match(r'^[A-Z]\.\s',label)) or mostly_upper
                    if is_section:
                        if cur is not None and not cur['items'] and (label in cur['title']):
                            continue   # continuation line of a heading split across rows
                        if heading_end and label==heading_end: heading=None
                        if heading_sections and label in heading_sections:
                            heading=label; cur=None; group=None; continue
                        cur={'title':label,'items':[]}
                        if heading: cur['heading']=heading
                        sections.append(cur); group=None; flush_stack(); continue
                    # a group heading, or (if nothing turns out to sit under it) a row with nothing to circle
                    bold=bool(lw) and all(any(bb[0]-1<=(w[0]+w[2])/2<=bb[2]+1 and bb[1]-1<=(w[1]+w[3])/2<=bb[3]+1 for bb in boldspans) for w in lw)
                    hx=lx if lx is not None else 0
                    while stack and stack[-1]['x']>=hx-3: pop_group()
                    if stack and stack[-1].get('child_x') is None: stack[-1]['child_x']=hx
                    stack.append({'label':strip_bullet(label),'x':hx,'kids':0,'bold':bold}); continue
                if cur is None:
                    cur={'title':'','items':[]}
                    if heading: cur['heading']=heading
                    sections.append(cur); group=None; flush_stack()
                elif False:
                    pass  # a table continuing at the top of the next page
                def is_child(top):
                    if lx is None: return False
                    # the first row under a heading sets how its rows are indented
                    if top.get('child_x') is not None: return lx>=top['child_x']-3
                    return lx>top['x']+3 or (top['bold'] and lx>=top['x']-3)
                while stack and not is_child(stack[-1]): pop_group()
                item={'label':strip_bullet(label)}
                if item_choices and label in item_choices:
                    ch=item_choices[label]
                    item['label']=ch['label']
                    item['choice']={'options':[{'value':o.lower(),'label':o} for o in ch['options']],'required':ch.get('required',False)}
                    item['_choice']=[]
                    for o in ch['options']:
                        w=[w for w in lw if w[4]==o][-1]
                        item['_choice'].append((o.lower(),pno+1,round((w[0]+w[2])/2,1),round(H-(w[1]+w[3])/2,1),round((w[2]-w[0])/2+4,1)))
                if stack:
                    if stack[-1].get('child_x') is None: stack[-1]['child_x']=lx
                    stack[-1]['kids']+=1
                    if len(stack)>1: stack[-2]['kids']+=1
                    item['group']=stack[-1]['label']
                    if len(stack)>1: item['parentGroup']=stack[-2]['label']
                ds=sorted(digs,key=lambda w:w[0])
                # columns by proximity of each digit to the column centres of its "0"
                bycol={}
                for k in range(0,len(ds),4):
                    chunk=ds[k:k+4]
                    assert [w[4] for w in chunk]==['0','1','2','3'], (form_id,label,[w[4] for w in ds])
                    zx0=(chunk[0][0]+chunk[0][2])/2
                    zkey=(pno,round(zx0),round(chunk[0][1]))
                    if zkey in used_zero: continue
                    used_zero.add(zkey)
                    ci=min(range(ncols),key=lambda i:abs(centers[i]-zx0))
                    bycol[ci]=[(round((w[0]+w[2])/2,1),round(H-(w[1]+w[3])/2,1)) for w in chunk]
                if not bycol: continue
                if columns and len(bycol)<ncols: item['columns']=[columns[i]['value'] for i in sorted(bycol)]
                item['_c']={i:(pno+1,v) for i,v in bycol.items()}
                cur['items'].append(item)
            # a new table on the same page without a heading starts an untitled section
            if ti+1<len(tabs):
                nxt=tabs[ti+1]
                fr=nxt.rows[0]; frw=[w for w in words if fr.bbox[1]<(w[1]+w[3])/2<fr.bbox[3]]
                if any(w[4] in DIG and w[0]>label_limit for w in frw) and in_text is None and nxt.bbox[1]>t.bbox[3]:
                    cur=None; group=None; flush_stack()
    flush_stack()
    # ids
    letters=string.ascii_lowercase
    out_sections=[]; rows=[]; choices=[]
    for si,s in enumerate(sections):
        sid=letters[si] if si<26 else 'z'+letters[si-26]
        items=[]
        for ii,it in enumerate(s['items']):
            iid=f"{sid}{ii+1:02d}"
            o={'id':iid,'label':it['label']}
            if it.get('group'): o['group']=it['group']
            if it.get('parentGroup'): o['parentGroup']=it['parentGroup']
            if it.get('columns'): o['columns']=it['columns']
            if it.get('choice'):
                o['choice']=it['choice']
                for v,pg,x,y,rx in it['_choice']: choices.append([f"choice:{iid}={v}",pg,x,y,rx])
            items.append(o)
            for ci,(pg,coords) in it['_c'].items():
                key=f"{iid}.{columns[ci]['value']}" if columns else iid
                rows.append([key,pg,coords[0][1],[c[0] for c in coords]])
        so={'id':sid,'title':s['title'],'items':items}
        if s.get('heading'): so['heading']=s['heading']
        out_sections.append(so)
    # text tables
    out_tables=[]; text_place=[]
    for tt in tables:
        tid=tt['id']
        rr=[{'id':f"r{n+1}",'label':r['label']} for n,r in enumerate(tt['rows'])]
        o={'id':tid,'title':tt['title'],'labelHeader':tt['labelHeader'],'valueHeader':tt['valueHeader'],'rows':rr,'maxLength':tt.get('maxLength',60)}
        if tt['other']: o['otherRows']=len(tt['other']); o['otherLabel']=tt['otherLabel']
        out_tables.append(o)
        for n,r in enumerate(tt['rows']): text_place.append([f"text:{tid}.r{n+1}",r['page'],r['y'],tt['value_x']])
        for n,r in enumerate(tt['other']):
            text_place.append([f"text:{tid}.other{n+1}.label",r['page'],r['y'],r['labelX']])
            text_place.append([f"text:{tid}.other{n+1}.value",r['page'],r['y'],tt['value_x']])
    # name, signature, date, reviewer
    def underscores(page):
        res=[]
        for b in page.get_text('dict')['blocks']:
            for l in b.get('lines',[]):
                for sp in l['spans']:
                    for mm in re.finditer(r'_{8,}',sp['text']):
                        # approximate x of the run within the span
                        x0,x1=sp['bbox'][0],sp['bbox'][2]; n=len(sp['text'])
                        a=x0+(x1-x0)*mm.start()/n; b2=x0+(x1-x0)*mm.end()/n
                        res.append((round(a,1),round(b2,1),round(H-sp['origin'][1],1),sp['text'][:mm.start()].strip()))
        return res
    us1=underscores(d[0])
    name=[u for u in us1 if True]
    # the PRINT NAME rule: on the line containing "PRINT NAME"
    pn=[w for w in d[0].get_text('words') if w[4].startswith('NAME')]
    pny=H-pn[0][3]
    nm=min(us1,key=lambda u:abs(u[2]-pny-2))
    placements={'name':{'page':1,'x':round(nm[0]+3,1),'y':round(nm[2]+2,1),'maxWidth':round(nm[1]-nm[0]-6,1)}}
    # signature lines: find the page with "Reviewed by PCS Representative"
    for pno in range(d.page_count-1,-1,-1):
        pg=d[pno]
        rv=[w for w in pg.get_text('words') if w[4]=='Reviewed']
        sg=[w for w in pg.get_text('words') if w[4]=='Signature']
        if rv and sg:
            us=underscores(pg)
            def rule_above(wy, x, wide):
                cand=[u for u in us if 0<u[2]-wy<30 and (u[0]-6<=x<=u[1])]
                return min(cand,key=lambda u:u[2]-wy)
            sgy=H-sg[-1][3]; rvy=H-rv[-1][3]
            dates=[w for w in pg.get_text('words') if w[4]=='Date']
            dsg=min(dates,key=lambda w:abs((H-w[3])-sgy)); drv=min(dates,key=lambda w:abs((H-w[3])-rvy))
            s_r=rule_above(sgy,sg[-1][0]+2,True); sd_r=rule_above(H-dsg[3],dsg[0]+2,True)
            r_r=rule_above(rvy,rv[-1][0]+2,True); rd_r=rule_above(H-drv[3],drv[0]+2,True)
            placements['signature']={'page':pno+1,'x':round(s_r[0]+2,1),'y':round(s_r[2]+2,1),'width':round(min(s_r[1]-s_r[0]-4,190),1),'height':22}
            placements['date']={'page':pno+1,'x':round(sd_r[0]+3,1),'y':round(sd_r[2]+2,1),'maxWidth':round(sd_r[1]-sd_r[0]-6,1)}
            placements['reviewerName']={'page':pno+1,'x':round(r_r[0]+3,1),'y':round(r_r[2]+2,1),'maxWidth':round(r_r[1]-r_r[0]-6,1)}
            placements['reviewerDate']={'page':pno+1,'x':round(rd_r[0]+3,1),'y':round(rd_r[2]+2,1),'maxWidth':round(rd_r[1]-rd_r[0]-6,1)}
            break
    total_zero=sum(1 for p in d for w in p.get_text('words') if w[4]=='0' and w[0]>label_limit)
    assert total_zero==len(rows)+len(ignored), (form_id,'printed zeros',total_zero,'mapped',len(rows),'ignored',ignored)
    keys=[r[0] for r in rows]; assert len(set(keys))==len(keys), (form_id,'duplicate keys')
    content={'kind':'skills_checklist','title':title,'instructions':instructions,'ratingScale':scale}
    if columns: content['ratingColumns']=columns
    content['sections']=out_sections
    if out_tables: content['textTables']=out_tables
    content['attestation']=attestation; content['reviewerLine']='Reviewed by PCS Representative'
    layout={'formId':form_id,'sourceVersion':1,'pages':d.page_count,'rows':rows,'text':text_place,'choices':choices,**placements}
    return content, layout, skipped+[('rated heading, digits not used',x) for x in ignored]

if __name__=='__main__':
    cfg=json.load(open(os.path.join(HERE, 'config.json')))
    for c in cfg:
        if len(sys.argv)>1 and c['id'] not in sys.argv[1:]: continue
        content,layout,skipped=generate(c['id'],c['file'],c.get('columns'),c.get('headingSections'),c.get('textTables'),tuple(c.get('skipRows',[])),c.get('headingEnd'),c.get('itemChoices'))
        json.dump({'content':content,'layout':layout,'skipped':skipped},open(os.path.join(OUT, c['id'] + '.json'),'w'),indent=1,ensure_ascii=False)
        n=sum(len(s['items']) for s in content['sections'])
        print(c['id'],'| title:',content['title'],'| scale:',[s['label'] for s in content['ratingScale']],'| sections',len(content['sections']),'items',n,'ratings',len(layout['rows']),'| skipped',skipped,'| tables',[ (t['id'],len(t['rows']),t.get('otherRows')) for t in content.get('textTables',[])])
        print('   name',layout['name'],'\n   sig',layout.get('signature'),'\n   date',layout.get('date'),'\n   rev',layout.get('reviewerName'),layout.get('reviewerDate'))
