import test from 'node:test';
import assert from 'node:assert/strict';
import {readZipDocumentXml} from '../tools/conversion/core.mjs';

test('hosted teacher Word exports real distinct DOCX files, retain edits and PDF pages, cancel stale exports',async()=>{
 const nodes=new Map(),downloads=[],blobs=[];
 class Element{
  constructor(tag){this.tag=tag;this.value='';this.textContent='';this.children=[];this.dataset={};this.events={};this.hidden=true;this.disabled=false;this.checked=false;this.attributes={};}
  addEventListener(t,f){this.events[t]=f;}
  replaceChildren(){this.children=[];}
  append(...c){this.children.push(...c);}
  setAttribute(k,v){this.attributes[k]=v;}
  click(){downloads.push({href:this.href,name:this.download});}
  descendants(){return this.children.filter(c=>c instanceof Element).flatMap(c=>[c,...c.descendants()]);}
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Element('div'));return nodes.get(id);};
 globalThis.document={documentElement:{dataset:{standalone:'yes'}},getElementById:get,createElement:t=>new Element(t),createTextNode:t=>t};
 globalThis.location={protocol:'https:'};
 const nativeCreate=URL.createObjectURL,nativeRevoke=URL.revokeObjectURL;
 URL.createObjectURL=b=>{blobs.push(b);return 'blob:fixture-'+blobs.length;};URL.revokeObjectURL=()=>{};
 try{
  await import('../demo/app.mjs');
  assert.equal(get('wordExportControls').hidden,false);
  get('count').value='5';get('mode').value='cloze';await get('examplePdf').onclick();get('generate').onclick();
  get('editTeacher').onclick();
  const fields=get('teacherQuestions').children;
  fields[0].descendants().find(x=>x.tag==='textarea').value='O‘qituvchi savoli <xato>';
  fields[0].descendants().filter(x=>x.tag==='input'&&x.type==='radio').forEach((r,i)=>{r.checked=i===0;});
  get('teacherForm').onsubmit({preventDefault(){}});assert.equal(get('teacherEditor').hidden,true);
  const stale=get('wordWorksheet').onclick();get('example').onclick();await stale;
  assert.equal(downloads.length,0);assert.equal(get('wordWorksheet').disabled,false);
  // Reload PDF and edit again; generated exports must use the full edited test.
  await get('examplePdf').onclick();get('generate').onclick();get('editTeacher').onclick();
  get('teacherQuestions').children[0].descendants().find(x=>x.tag==='textarea').value='O‘qituvchi savoli <xato>';
  get('teacherForm').onsubmit({preventDefault(){}});
  await get('wordWorksheet').onclick();await get('wordKey').onclick();
  assert.deepEqual(downloads.map(d=>d.name),['dono-test-varagi.docx','dono-javoblar-kaliti.docx']);
  assert.ok(blobs.every(b=>b.type==='application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
  const worksheet=await readZipDocumentXml(new Uint8Array(await blobs[0].arrayBuffer()));
  const key=await readZipDocumentXml(new Uint8Array(await blobs[1].arrayBuffer()));
  assert.match(worksheet,/Test varag‘i/);assert.match(worksheet,/O‘qituvchi savoli &lt;xato&gt;/);
  assert.match(worksheet,/5\. /);assert.doesNotMatch(worksheet,/Asl manba|Javoblar kaliti/);
  assert.match(key,/Javoblar kaliti/);assert.match(key,/O‘qituvchi tahrirlagan/);assert.equal((key.match(/Asl manba \([12]-sahifa\)/g)||[]).length,5);
  assert.match(key,/5\. /);assert.doesNotMatch(key,/Ism:|O‘zlashtirildi/);
  get('lesson').value='Yangi matn';get('lesson').events.input();await get('wordKey').onclick();assert.equal(downloads.length,2);
 }finally{URL.createObjectURL=nativeCreate;URL.revokeObjectURL=nativeRevoke;delete globalThis.document;delete globalThis.location;}
});
