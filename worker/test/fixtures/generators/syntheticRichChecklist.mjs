// Generates the SYNTHETIC "rich" skills checklist test form (not a Paramount
// Care document) — two versions laid out differently — and prints the base64
// bytes, their sha256, and the exact positions of everything an applicant
// would mark, for syntheticFormFixture.ts / formLayouts.ts. Deterministic
// (fixed dates, no object streams), so re-running reproduces the same bytes.
//
//   node worker/test/fixtures/generators/syntheticRichChecklist.mjs
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import process from 'node:process';

const FIXED = new Date('2026-01-01T00:00:00Z');

async function build(version) {
  const doc = await PDFDocument.create();
  doc.setCreationDate(FIXED); doc.setModificationDate(FIXED);
  doc.setProducer('synthetic'); doc.setCreator('synthetic'); doc.setTitle(`Synthetic Rich Checklist v${version}`);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  const shift = version === 1 ? 0 : -40; // v2 is laid out lower
  const L = { version, columns: {}, rows: [], choices: [], text: [] };
  const text = (s, x, y, size = 10) => { page.drawText(s, { x, y, size, font }); return { x, y, w: font.widthOfTextAtSize(s, size), size }; };
  const centre = (t) => ({ x: Math.round((t.x + t.w / 2) * 10) / 10, y: Math.round((t.y + t.size * 0.35) * 10) / 10 });

  text('SYNTHETIC RICH CHECKLIST TEST FORM', 150, 740, 14);
  text(`Version ${version}`, 150, 722, 10);
  text('PRINT NAME ______________________________', 72, 690 + shift);
  L.name = { page: 1, x: 140, y: 692 + shift, maxWidth: 160 };
  text('Please CIRCLE your level of experience (0, 1, or 2)', 72, 660 + shift);
  text('0 = NEVER    1 = SOMETIMES    2 = OFTEN', 72, 646 + shift);
  text('A. RICH SECTION', 72, 620 + shift, 11);
  text('COL A', 330, 620 + shift); text('COL B', 450, 620 + shift);
  const colX = { a: [320, 345, 370], b: [440, 465, 490] };
  const rows = [
    { id: 'a01', label: 'Rich skill one', cols: ['a', 'b'] },
    { id: 'a02', label: 'Rich skill two (B only)', cols: ['b'] },
    { id: 'a03', label: 'Rich certification?', cols: ['a'], choice: true },
    ...(version === 2 ? [{ id: 'a04', label: 'Rich skill four (v2 only)', cols: ['a', 'b'] }] : []),
  ];
  let y = 600 + shift;
  for (const r of rows) {
    const lab = text(r.label, 72, y);
    if (r.choice) {
      const yes = text('Yes', lab.x + lab.w + 10, y); const no = text('No', lab.x + lab.w + 40, y);
      L.choices.push([`choice:${r.id}=yes`, 1, centre(yes).x, centre(yes).y, Math.round((yes.w / 2 + 4) * 10) / 10]);
      L.choices.push([`choice:${r.id}=no`, 1, centre(no).x, centre(no).y, Math.round((no.w / 2 + 4) * 10) / 10]);
    }
    for (const c of r.cols) {
      const xs = colX[c].map((x, v) => centre(text(String(v), x, y)).x);
      L.rows.push([`${r.id}.${c}`, 1, Math.round((y + 3.5) * 10) / 10, xs]);
    }
    y -= 20;
  }
  text('Rich table', 72, y - 6, 11); text('Item', 72, y - 22); text('Detail', 320, y - 22);
  let ty = y - 40;
  for (const [n, label] of [['r1', 'Row one'], ['r2', 'Row two']]) { text(label, 72, ty); L.text.push([`text:rich_table.${n}`, 1, ty, 320]); ty -= 16; }
  text('Others: Please list', 72, ty); ty -= 16;
  text('______________________', 72, ty); text('______________________', 320, ty);
  L.text.push(['text:rich_table.other1.label', 1, ty + 2, 74], ['text:rich_table.other1.value', 1, ty + 2, 322]);
  ty -= 30;
  text('The information I have given is true and accurate to the best of my knowledge.', 72, ty);
  ty -= 34;
  text('___________________________', 72, ty); text('__________________', 360, ty);
  text('Signature', 72, ty - 12); text('Date', 360, ty - 12);
  L.signature = { page: 1, x: 74, y: ty + 2, width: 150, height: 22 }; L.date = { page: 1, x: 362, y: ty + 2, maxWidth: 100 };
  ty -= 40;
  text('___________________________', 72, ty); text('__________________', 360, ty);
  text('Reviewed by PCS Representative', 72, ty - 12); text('Date', 360, ty - 12);
  L.reviewerName = { page: 1, x: 75, y: ty + 2, maxWidth: 150 }; L.reviewerDate = { page: 1, x: 362, y: ty + 2, maxWidth: 100 };
  const bytes = await doc.save({ useObjectStreams: false });
  return { bytes, layout: L };
}

for (const v of [1, 2]) {
  const { bytes, layout } = await build(v);
  process.stdout.write(`${JSON.stringify({ version: v, sha256: createHash('sha256').update(bytes).digest('hex'), size: bytes.length, base64: Buffer.from(bytes).toString("base64"), layout })}\n`);
}
