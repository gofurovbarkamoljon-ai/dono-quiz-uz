import test from 'node:test';
import assert from 'node:assert/strict';
import { pdfModuleUrls, examplePdfBytes, extractPdfPages } from '../src/pdf.mjs';
import { generateQuiz, generateFlashcards } from '../src/quiz.mjs';
const vendor = '/tools/conversion/vendor/';
test('hosted root, nested Pages and local demo all use same-origin vendored PDF assets',()=>{
 for(const [url,base] of [
  ['https://example.test/dono-quiz-uz/','https://example.test/dono-quiz-uz'],
  ['https://example.test/dono-quiz-uz/index.html?v=1','https://example.test/dono-quiz-uz'],
  ['https://example.test/dono-quiz-uz/demo/standalone.html','https://example.test/dono-quiz-uz'],
  ['http://127.0.0.1:8080/demo/app.mjs','http://127.0.0.1:8080']
 ]){
   const paths=pdfModuleUrls(url);
   assert.equal(paths.module,base+vendor+'pdf.min.mjs');
   assert.equal(paths.worker,base+vendor+'pdf.worker.min.mjs');
 }
});
test('built-in PDF really extracts two pages and gives page-backed quiz and flashcards',async()=>{
 const pdfjs=await import('../tools/conversion/vendor/pdf.min.mjs');
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('../tools/conversion/vendor/pdf.worker.min.mjs',import.meta.url).href;
 const result=await extractPdfPages(pdfjs,examplePdfBytes());
 assert.deepEqual(result.pages.map(p=>p.page),[1,2]);
 assert.match(result.pages[0].text,/Temirbeton/);
 assert.match(result.pages[1].text,/Ko['’ʻ‘]prik/);
 const quiz=generateQuiz(result.pages,{count:8,seed:42}),cards=generateFlashcards(result.pages,{count:8,seed:42});
 assert.ok(quiz.length>=6);
 assert.ok(cards.length>=6);
 for(const item of [...quiz,...cards])assert.ok(result.pages.find(p=>p.page===item.source.page).text.includes(item.source.text));
});
test('browser-equivalent hosted flow loads sample and real PDF bytes; edits clear old provenance',async()=>{
 class Element{
  constructor(){this.value='';this.children=[];this.dataset={};this.events={};this.hidden=true;this.disabled=false;}
  addEventListener(t,f){this.events[t]=f;}
  replaceChildren(){this.children=[];}
  append(...c){this.children.push(...c);}
  setAttribute(){}
 }
 const elements=new Map();
 const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
 globalThis.document={documentElement:{dataset:{standalone:'yes'}},getElementById:get,createElement:()=>new Element(),createTextNode:t=>t};
 globalThis.location={protocol:'https:'};
 try{
  await import('../demo/app.mjs');
  get('count').value='5';get('mode').value='cloze';
  assert.equal(get('examplePdf').hidden,false);
  await get('examplePdf').onclick();
  assert.match(get('status').textContent,/2 sahifa o‘qildi/);
  get('generate').onclick();get('makeCards').onclick();
  assert.equal(get('answers').children.length,6);
  assert.ok(get('answers').children.slice(0,-1).every(el=>/\([12]-sahifa\)/.test(el.children[0].textContent)));
  // File selection uses the same loader as the built-in example.
  const data=examplePdfBytes(),ab=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
  get('file').files=[{name:'lesson.pdf',size:data.length,arrayBuffer:async()=>ab}];
  await get('file').events.change();
  assert.match(get('status').textContent,/2 sahifa o‘qildi/);
  get('generate').onclick();
  assert.ok(get('answers').children.slice(0,-1).every(el=>/-sahifa\)/.test(el.children[0].textContent)));
  let resolvePdf;get('file').files=[{name:'slow.pdf',size:data.length,arrayBuffer:()=>new Promise(resolve=>{resolvePdf=resolve})}];
  const pending=get('file').events.change();
  for(let n=0;n<50&&!resolvePdf;n++)await new Promise(setImmediate);
  assert.equal(typeof resolvePdf,'function');
  get('example').onclick();const newText=get('lesson').value;resolvePdf(ab);await pending;
  assert.equal(get('lesson').value,newText);
  get('generate').onclick();
  assert.ok(get('answers').children.slice(0,-1).every(el=>!/-sahifa\)/.test(el.children[0].textContent)));
  get('file').files=[{name:'x.exe',size:4,text:async()=>'no'}];await get('file').events.change();
  assert.match(get('status').textContent,/Faqat TXT, PDF yoki DOCX/);
  assert.equal(get('quiz').hidden,true);
 }finally{delete globalThis.document;delete globalThis.location;}
});
