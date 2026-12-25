import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {
  MAX_TEXT, crc32, createDocx, readZipDocumentXml, makeZip, parseWordXml,
  joinPdfItems, extractPdfText, layoutText, createJpegPdf
} from './core.mjs';

const te = s => new TextEncoder().encode(s);
const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const xml='<?xml version="1.0"?><w:document xmlns:w="'+w+'"><w:body><w:p><w:r><w:t>O‘zbekiston</w:t></w:r></w:p></w:body></w:document>';
test('DOCX is an OOXML ZIP with safely escaped Unicode, paragraph and tab text',async()=>{
  const docx=createDocx('Oʻzbekcha — Кирилл\nA & B < C "D"\tY');
  assert.equal(Buffer.from(docx.subarray(0,4)).toString('hex'),'504b0304');
  const doc=await readZipDocumentXml(docx);
  assert.match(doc,/Oʻzbekcha — Кирилл/);
  assert.match(doc,/A &amp; B &lt; C &quot;D&quot;/);
  assert.match(doc,/<w:tab\/>/);
  assert.match(doc,/<w:sectPr>/);
  assert.throws(()=>createDocx(''),/bo‘sh/);
  assert.throws(()=>createDocx('x'.repeat(MAX_TEXT+1)),/150 000/);
});

test('actual DEFLATE OOXML ZIP entry and CRC verification',async()=>{
  // A standard single-entry compressed ZIP fixture, generated with Node zlib.
  const bytes=te(xml), name=te('word/document.xml'),compressed=deflateRawSync(bytes),crc=crc32(bytes);
  const l=Buffer.alloc(30), c=Buffer.alloc(46), end=Buffer.alloc(22);
  l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(8,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(compressed.length,18);l.writeUInt32LE(bytes.length,22);l.writeUInt16LE(name.length,26);
  c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(compressed.length,20);c.writeUInt32LE(bytes.length,24);c.writeUInt16LE(name.length,28);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(46+name.length,12);end.writeUInt32LE(30+name.length+compressed.length,16);
  const zip=Buffer.concat([l,name,compressed,c,name,end]);
  assert.equal(await readZipDocumentXml(zip),xml);
  const bad=Buffer.from(zip);bad[30+name.length]^=0xff;
  await assert.rejects(readZipDocumentXml(bad));
  const tooBig=Buffer.from(zip);
  tooBig.writeUInt32LE(9*1024*1024,22);
  tooBig.writeUInt32LE(9*1024*1024,30+name.length+compressed.length+24);
  await assert.rejects(readZipDocumentXml(tooBig),/katta/);
});

test('ZIP rejects missing/duplicate content, wrong local filename, encrypted flag and checksum',async()=>{
  await assert.rejects(readZipDocumentXml(makeZip([['other',xml]])),/topilmadi/);
  await assert.rejects(readZipDocumentXml(makeZip([['word/document.xml',xml],['word/document.xml',xml]])),/bir nechta/);
  const bad=makeZip([['word/document.xml',xml]]), changed=Uint8Array.from(bad);changed[30]=88;
  await assert.rejects(readZipDocumentXml(changed),/nomi/);
  const corrupt=Uint8Array.from(bad);corrupt[30+'word/document.xml'.length]^=1;
  await assert.rejects(readZipDocumentXml(corrupt),/nazorat summasi/);
  const encrypted=Uint8Array.from(bad),v=new DataView(encrypted.buffer);
  const cd=v.getUint32(encrypted.length-22+16,true);
  v.setUint16(6,0x801,true);v.setUint16(cd+8,0x801,true);
  await assert.rejects(readZipDocumentXml(encrypted),/Shifrlangan/);
});

test('DOCX parser rejects DTD before any parsing',()=>{
  class MustNotParse {parseFromString(){assert.fail('unsafe XML parsed');}}
  assert.throws(()=>parseWordXml('<!DOCTYPE w:document [<!ENTITY x "x">]>'+xml,MustNotParse),/xavfli/);
});

test('PDF text joining keeps lines and numbers, with bounded length',()=>{
  const items=[{str:'2026',transform:[1,0,0,1,0,50],width:10,height:10,hasEOL:true},{str:'Bilim',transform:[1,0,0,1,0,30],width:12,height:10},{str:'olish',transform:[1,0,0,1,15,30],width:12,height:10}];
  assert.equal(joinPdfItems(items),'2026\nBilim olish');
  assert.throws(()=>joinPdfItems([{str:'x'.repeat(MAX_TEXT+1)}]),/150 000/);
});
function plainPdf(){
  const parts=['%PDF-1.4\n'];let at=Buffer.byteLength(parts[0]);const offsets=[0];
  const obj=(id,body)=>{offsets[id]=at;const s=id+' 0 obj\n'+body+'\nendobj\n';parts.push(s);at+=Buffer.byteLength(s);};
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>');
  obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>');
  obj(4,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const content='BT /F1 20 Tf 50 750 Td (DONO PDF text 2026) Tj ET';
  obj(5,'<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream');
  obj(6,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 7 0 R >>');
  obj(7,'<< /Length 0 >>\nstream\n\nendstream');
  const xref=at;parts.push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Root 1 0 R /Size '+offsets.length+' >>\nstartxref\n'+xref+'\n%%EOF\n');
  return te(parts.join(''));
}
test('vendored PDF.js extracts REAL embedded text and reports missing text page',async()=>{
  const pdfjs=await import('./vendor/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
  const out=await extractPdfText(pdfjs,plainPdf());
  assert.equal(out.total,2);assert.equal(out.textless,1);assert.equal(out.text,'DONO PDF text 2026');
  assert.match(await readZipDocumentXml(createDocx(out.text)),/DONO PDF text 2026/);
});
test('raster PDF layout wraps long words and enforces page bounds',()=>{
  assert.deepEqual(layoutText('A B C D',s=>s.length,{width:3,linesPerPage:2,maxPages:2}),[['A B','C D']]);
  assert.deepEqual(layoutText('abcdefgh',s=>s.length,{width:3,linesPerPage:2,maxPages:2}),[['abc','def'],['gh']]);
  assert.throws(()=>layoutText('a\nb\nc',s=>s.length,{width:3,linesPerPage:1,maxPages:2}),/sahifa/);
});
test('JPEG PDF has working object offsets and complete trailer',()=>{
  // One small valid RGB JPEG (PDF object integrity, not browser canvas rendering).
  const jpg=Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUEBAQEAwUEBAQGBQUGCA0ICAcHCBALDAkNExAUExIQEhIUFx0ZFBYcFhISGiMaHB4fISEhFBkkJyQgJh0gISD/2wBDAQUGBggHCA8ICA8gFRIVICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICD/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD7LooooA//2Q==','base64'));
  const pdf=createJpegPdf([jpg,jpg],{width:1,height:1});
  const s=Buffer.from(pdf).toString('latin1');
  assert.match(s,/%PDF-1\.4/);assert.match(s,/\/Count 2/);
  const offset=Number(/startxref\n(\d+)/.exec(s)[1]);
  assert.equal(s.slice(offset,offset+4),'xref');
  const rows=s.slice(offset).split('\n');
  for(let i=1;i<9;i++){const n=Number(rows[i+2].slice(0,10));assert.equal(s.slice(n,n+String(i).length+6),i+' 0 obj');}
  assert.match(s,/%%EOF\n$/);
  assert.throws(()=>createJpegPdf([Uint8Array.from([1,2,3,4])]),/rasm/);
});
