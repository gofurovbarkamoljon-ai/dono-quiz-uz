import test from 'node:test';
import assert from 'node:assert/strict';
import './core.js';
const S=globalThis.DonoStudy;
const source='Fotosintez — o‘simliklar yorug‘likdan foydalanadi. Suv ildiz orqali kiradi. Хлорофилл ёруғликни ютади. <script>alert(1)</script> ishonchsiz belgi.';
function unzipStored(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),out=new Map(),decoder=new TextDecoder();
 let pos=0;while(v.getUint32(pos,true)===0x04034b50){
  assert.equal(v.getUint16(pos+8,true),0);
  const size=v.getUint32(pos+18,true),len=v.getUint16(pos+26,true),extra=v.getUint16(pos+28,true);
  const name=decoder.decode(bytes.slice(pos+30,pos+30+len));const start=pos+30+len+extra;
  out.set(name,decoder.decode(bytes.slice(start,start+size)));pos=start+size;
 }
 assert.equal(v.getUint32(pos,true),0x02014b50);assert.equal(v.getUint32(bytes.length-22,true),0x06054b50);
 assert.equal(v.getUint16(bytes.length-12,true),out.size);
 return out;
}
test('source snippets are exact, bounded, distinct and Unicode-safe',()=>{
 const samples=S.snippets(source,3);
 assert.equal(samples.length,3);
 for(const s of samples)assert.ok(source.includes(s));
 assert.equal(S.snippets('Yangi gap shu yerda. Yangi gap shu yerda.',3).length,1);
 const long='Xatboshi '+('o‘quvchi '.repeat(100));const [q]=S.snippets(long,1);
 assert.ok(q.length<=320);assert.ok(long.includes(q));
 assert.deepEqual(S.snippets('',3),[]);
 assert.throws(()=>S.snippets('x'.repeat(150001),3),RangeError);
});
test('slides require actual material, other modes are honest editable templates',()=>{
 assert.throws(()=>S.createDraft({mode:'slides',title:'Sinov',source:''}),/gap/);
 assert.throws(()=>S.createDraft({mode:'referat',title:'',source}),/Mavzu/);
 for(const mode of ['referat','independent','lesson']){
   const noSource=S.createDraft({mode,title:'Sinov'});
   assert.ok(noSource.sections.length>=3);
   assert.ok(noSource.sections.every(s=>!s.quote));
   const d=S.createDraft({mode,title:'Sinov',source,sourceLabel:'Sintetik manba',count:3});
   assert.ok(d.sections.some(s=>s.quote));assert.ok(d.sections.filter(s=>s.quote).every(s=>s.quote.split('\n').every(q=>source.includes(q))));
 }
});
test('HTML, TXT and editable source metadata remain truthful; HTML escapes hostile text',()=>{
 const d=S.createDraft({mode:'slides',title:'<img src=x onerror=alert(1)>',author:'<script>bad</script>',source,count:3,sourceLabel:'a&b'});
 d.sections[0].body='Edited <svg onload="evil"> matn';
 const html=S.toHtml(d),txt=S.toText(d);
 assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<img src=x'));
 assert.ok(!html.includes('<svg onload'));assert.ok(html.includes('&lt;svg'));
 assert.ok(html.includes('Manba parchasi'));assert.ok(html.includes('Qoralama'));
 assert.ok(html.includes('a&amp;b'));assert.ok(html.includes('#s1'));
 assert.ok(txt.includes(d.sections[0].quote));assert.ok(txt.includes('Edited'));
});
test('DOCX emits a valid stored ZIP layout with escaped document and editable body',()=>{
 const draft=S.createDraft({mode:'referat',title:'Sinov & <kitob>',source,sourceLabel:'Manba & 1',count:3});
 draft.sections[0].body='Mening tahlilim <xml>';
 const files=unzipStored(S.toDocx(draft));
 assert.ok(files.has('[Content_Types].xml'));assert.ok(files.has('_rels/.rels'));
 const xml=files.get('word/document.xml');assert.ok(xml.startsWith('<?xml'));
 assert.ok(xml.includes('Sinov &amp; &lt;kitob&gt;'));assert.ok(xml.includes('Mening tahlilim &lt;xml&gt;'));
 assert.ok(xml.includes('Manba parchasi'));assert.ok(!xml.includes('<script>'));
});
test('PPTX contains cover, generated slides, relationship parts, source labels and escaped text',()=>{
 const draft=S.createDraft({mode:'slides',title:'Sinov & <slayd>',source,sourceLabel:'Manba & 1',count:3});
 draft.sections[0].body='Edited <text>';
 const z=unzipStored(S.toPptx(draft));
 assert.ok(z.has('ppt/slideMasters/slideMaster1.xml'));assert.ok(z.has('ppt/slideLayouts/slideLayout1.xml'));
 assert.equal([...z.keys()].filter(k=>/^ppt\/slides\/slide\d+\.xml$/.test(k)).length,4);
 assert.ok(z.get('ppt/slides/slide1.xml').includes('Sinov &amp; &lt;slayd&gt;'));
 const xml=z.get('ppt/slides/slide2.xml');
 assert.ok(xml.includes('Edited &lt;text&gt;'));assert.ok(xml.includes('Manba parchasi'));assert.ok(xml.includes('Manba &amp; 1'));
 assert.throws(()=>S.toDocx(draft),/PPTX/);
});
test('export limits prevent malformed or oversized draft sections',()=>{
 const d=S.createDraft({mode:'slides',title:'Sinov',source,count:3});
 d.sections[0].body='x'.repeat(651);
 assert.throws(()=>S.toHtml(d),RangeError);
 d.sections[0].body='short';d.sections[0].heading='';
 assert.throws(()=>S.toPptx(d),/sarlavha/);
});

test('PDF quote provenance is preserved in all exports and not reused after source edit',()=>{
 const pages=[{page:1,text:'Temirbeton beton va armaturadan tashkil topadi.'},{page:3,text:'Poydevor yuklarni gruntga uzatadi. Beton siqilish kuchini qabul qiladi.'}];
 const source=pages.map(p=>p.text).join('\n\n');
 for(const mode of ['slides','referat','independent','lesson']){
   const d=S.createDraft({mode,title:'Manba sinovi',source,sourcePages:pages,count:3,sourceLabel:'Sintetik PDF'});
   const sourced=d.sections.filter(s=>s.quote);
   assert.ok(sourced.length>0);
   for(const s of sourced) for(const line of s.quote.split('\n'))assert.ok(s.quotePages.some(n=>pages.find(p=>p.page===n).text.includes(line)));
   const text=S.toText(d),html=S.toHtml(d);
   assert.match(text,/-sahifa\)/);assert.match(html,/-sahifa\)/);
   const entries=unzipStored(mode==='slides'?S.toPptx(d):S.toDocx(d));
   assert.ok([...entries.values()].some(x=>x.includes('-sahifa)')));
 }
 const invalid=S.createDraft({mode:'slides',title:'Edit',source:source+' Yangi matn.',sourcePages:pages,count:3});
 assert.ok(invalid.sections.every(s=>s.quotePages.length===0));
});
