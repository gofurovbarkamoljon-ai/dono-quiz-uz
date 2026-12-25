import test from 'node:test';
import assert from 'node:assert/strict';
import {generateGlossary,formatGlossaryText} from '../src/quiz.mjs';

const d1='Fotosintez — o‘simlikda yorug‘lik yordamida modda hosil bo‘lish jarayoni.';
const d2='Хлорофилл — ёруғликни ютишга ёрдам берувчи пигмент.';
const lesson=[
 {page:2,text:d1+'\nYorug‘lik fotosintez jarayonida muhim rol o‘ynaydi.\nYorug‘lik o‘simliklarga energiya beradi.'},
 {page:5,text:d2+'\n'+d1+'\nYorug‘lik o‘simliklarga energiya beradi.\nFotosintez jarayonida kislorod ajraladi.'}
];
test('glossary copies explicit definitions, prioritizes them, and marks contextual words honestly',()=>{
 const rows=generateGlossary(lesson,{count:8});
 assert.equal(rows[0].term,'Fotosintez');assert.equal(rows[0].definition,d1.split(' — ')[1]);assert.equal(rows[0].source.page,2);
 assert.equal(rows[1].term,'Хлорофилл');assert.equal(rows[1].definition,d2.split(' — ')[1]);assert.equal(rows[1].source.page,5);
 assert.equal(rows.filter(r=>r.kind==='definition').length,2);
 const context=rows.find(r=>r.term.toLocaleLowerCase('uz')==='yorug‘lik');
 assert.equal(context.kind,'context');assert.equal(context.sentenceCount,3);assert.ok(!('definition' in context));
 for(const row of rows){
  assert.ok(lesson.find(p=>p.page===row.source.page).text.includes(row.source.text));
  if(row.kind==='definition')assert.ok(row.source.text.includes(row.definition));
  else assert.ok(row.source.text.includes(row.term));
 }
 const txt=formatGlossaryText(rows);
 assert.match(txt,/Matndagi ta’rif:/);assert.match(txt,/ta’rif emas/);assert.match(txt,/\(2-sahifa\)/);assert.match(txt,/\(5-sahifa\)/);
 assert.equal(generateGlossary(lesson,{count:1}).length,1);
 assert.deepEqual(generateGlossary(''),[]);
 assert.throws(()=>generateGlossary('a'.repeat(150001)),/150,000/);
 assert.throws(()=>generateGlossary(lesson,{count:0}),/1–50/);
});
test('different explicit definitions for the same term remain visible rather than merged; plain text has no invented pages',()=>{
 const source='Energiya — ishlash qobiliyatini ifodalovchi fizik kattalik.\nEnergiya — jismlarning ish bajarish imkoniyatini ko‘rsatuvchi kattalik.';
 const rows=generateGlossary(source,{count:3});assert.equal(rows.filter(r=>r.kind==='definition').length,2);
 assert.equal(rows[0].term,rows[1].term);assert.notEqual(rows[0].definition,rows[1].definition);
 assert.ok(rows.every(r=>r.source.page===null));
 assert.doesNotMatch(formatGlossaryText(rows),/-sahifa/);
 const context=generateGlossary('Dars materiallari orqali bilim mustahkamlanadi. Kitob bilan ishlash foydali odat.');
 assert.ok(context.length);assert.ok(context.every(r=>r.kind==='context'&&!('definition' in r)));
});
test('browser-equivalent glossary uses safe text, actual PDF source pages, TXT export and source reset',async()=>{
 class Element{
  constructor(tag){this.tag=tag;this.value='';this.children=[];this.dataset={};this.events={};this.hidden=true;this.disabled=false;}
  addEventListener(t,f){this.events[t]=f;}
  replaceChildren(){this.children=[];}
  append(...c){this.children.push(...c);}
  setAttribute(){}
  click(){downloads.push({href:this.href,name:this.download});}
 }
 const elements=new Map(),downloads=[],blobs=[];
 const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 globalThis.document={documentElement:{dataset:{standalone:'yes'}},getElementById:get,createElement:t=>new Element(t),createTextNode:t=>t};
 globalThis.location={protocol:'https:'};
 const oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL;
 URL.createObjectURL=b=>{blobs.push(b);return 'blob:fixture-'+blobs.length;};URL.revokeObjectURL=()=>{};
 try{
  await import('../demo/app.mjs');
  get('count').value='5';get('lesson').value=d1+'\nO‘simlik barglari quyosh nurlaridan foydalanadi.';
  get('lesson').events.input();get('makeGlossary').onclick();
  assert.equal(get('glossary').hidden,false);assert.equal(get('glossaryList').children.length,5);
  assert.equal(get('glossaryList').children[0].children[0].textContent,'Fotosintez');
  get('downloadGlossary').onclick();assert.equal(downloads[0].name,'dono-atamalar.txt');assert.match(await blobs[0].text(),/Matndagi ta’rif: o‘simlikda/);
  // A genuine vendored PDF import produces glossary page labels.
  await get('examplePdf').onclick();assert.equal(get('glossary').hidden,true);
  get('makeGlossary').onclick();assert.ok(get('glossaryList').children.length);
  get('downloadGlossary').onclick();assert.match(await blobs[1].text(),/\([12]-sahifa\)/);
  get('lesson').value=d1;get('lesson').events.input();
  assert.equal(get('glossary').hidden,true);assert.equal(get('glossaryList').children.length,0);
  get('downloadGlossary').onclick();assert.equal(downloads.length,2);
  let finish;get('file').files=[{name:'slow.txt',size:20,text:()=>new Promise(r=>{finish=r;})}];
  const pending=get('file').events.change();assert.equal(get('makeGlossary').disabled,true);
  get('example').onclick();assert.equal(get('makeGlossary').disabled,false);
  const current=get('lesson').value;finish('Older source');await pending;assert.equal(get('lesson').value,current);
  get('makeGlossary').onclick();get('downloadGlossary').onclick();assert.doesNotMatch(await blobs[2].text(),/-sahifa/);
 }finally{URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke;delete globalThis.document;delete globalThis.location;}
});

test('glossary downranks auxiliary verbs and phrases in Latin and Cyrillic without discarding real terms or definitions',()=>{
 const fixture=[
  {page:2,text:"Beton siqilish kuchlarini qabul qiladi. Armatura cho‘zilish kuchlarini qabul qiladi. Temirbeton konstruksiya mustahkamligini ta’minlaydi. Beton qabul tartibi loyiha hujjatida yozilgan."},
  {page:3,text:"Бетон сиқилиш кучларини қабул қилади. Арматура чўзилиш кучларини қабул қилади. Темирбетон конструкция мустаҳкамлигини таъминлайди. Қабул тартиби ҳужжатда белгиланган."},
  {page:4,text:"Qabul — hujjatlarni tegishli tartibda olish jarayoni."}
 ];
 const context=generateGlossary(fixture.slice(0,2),{count:50});
 const normalize=x=>x.toLocaleLowerCase('uz');
 const terms=new Map(context.map(r=>[normalize(r.term),r]));
 for(const word of ['qiladi','қилади','ta’minlaydi','таъминлайди'])assert.equal(terms.has(word),false);
 assert.equal(terms.get('qabul').sentenceCount,1);
 assert.equal(terms.get('қабул').sentenceCount,1);
 assert.match(terms.get('qabul').source.text,/qabul tartibi/);
 assert.match(terms.get('қабул').source.text,/Қабул тартиби/);
 for(const word of ['beton','armatura','temirbeton','бетон','арматура','темирбетон'])assert.ok(terms.has(word),word);
 for(const row of context)assert.ok(fixture.find(p=>p.page===row.source.page).text.includes(row.source.text));
 const withDefinition=generateGlossary(fixture,{count:50});
 assert.equal(withDefinition[0].term,'Qabul');assert.equal(withDefinition[0].kind,'definition');
 assert.equal(withDefinition[0].source.page,4);
});
