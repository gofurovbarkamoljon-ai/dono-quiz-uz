import test from 'node:test';
import assert from 'node:assert/strict';
import './core.js';

test('study tool UI creates, edits and downloads a draft; stale TXT reads cannot overwrite newer input', async()=>{
  const nodes=new Map(), downloads=[], urls=new Map();
  class Element {
    constructor(tag='div'){this.tagName=tag;this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.dataset={};this.children=[];this.listeners={};this.files=[];this.maxLength=-1;}
    addEventListener(event,handler){(this.listeners[event]??=[]).push(handler);}
    async fire(event){return Promise.all((this.listeners[event]??[]).map(fn=>fn({target:this})));}
    click(){
      if(this.disabled)return;
      if(this.tagName==='a'&&this.download){downloads.push({name:this.download,blob:urls.get(this.href)});return;}
      return this.fire('click');
    }
    append(...elements){this.children.push(...elements);}
    replaceChildren(...elements){this.children=elements;}
    remove(){}
  }
  const g=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
  const previous={document:globalThis.document,create:URL.createObjectURL,revoke:URL.revokeObjectURL,timer:globalThis.setTimeout};
  globalThis.document={getElementById:g,createElement:tag=>new Element(tag),body:new Element('body')};
  URL.createObjectURL=blob=>{const url='blob:'+urls.size;urls.set(url,blob);return url;};
  URL.revokeObjectURL=()=>{};
  globalThis.setTimeout=()=>{};
  try{
    for(const id of ['editor','exports'])g(id).hidden=true;
    g('mode').value='slides';g('count').value='3';
    await import('./app.js');
    assert.equal(g('office').disabled,true);
    await g('sample').click();await g('generate').click();
    assert.equal(g('editor').hidden,false);assert.equal(g('exports').hidden,false);
    assert.equal(g('sections').children.length,3);assert.equal(g('office').textContent,'PPTX yuklash');
    // fieldset -> [legend, heading label, body label, ...]; edit title and body in UI.
    const item=g('sections').children[0],heading=item.children[1].children[0],body=item.children[2].children[0];
    heading.value='Tahrirlangan slayd';await heading.fire('input');
    body.value='Yangi tahrir <x>';await body.fire('input');
    await g('office').click();await g('downloadHtml').click();await g('downloadText').click();
    assert.equal(downloads.length,3);assert.equal(downloads[0].name,'dono-slides.pptx');
    const signature=new Uint8Array(await downloads[0].blob.arrayBuffer()).slice(0,4);
    assert.deepEqual([...signature],[80,75,3,4]);
    assert.ok((await downloads[1].blob.text()).includes('Yangi tahrir &lt;x&gt;'));
    assert.ok((await downloads[2].blob.text()).includes('Tahrirlangan slayd'));
    await g('add').click();assert.equal(g('sections').children.length,4);
    // Change material: block stale export.
    g('source').value='Yangi matn';await g('source').fire('input');
    assert.equal(g('office').disabled,true);
    await g('office').click();assert.equal(downloads.length,3);
    // Slow file read must not replace material that user types during the read.
    let resolve;
    g('file').files=[{name:'slow.txt',size:30,text:()=>new Promise(r=>{resolve=r;})}];
    const pending=g('file').fire('change');
    assert.equal(g('generate').disabled,true);
    g('source').value='Yangi tanlangan matn.';await g('source').fire('input');
    assert.equal(g('generate').disabled,false);
    resolve('Eski va bekor qilingan TXT');await pending;
    assert.equal(g('source').value,'Yangi tanlangan matn.');
    // Real TXT filename becomes source citation instead of previous bibliography.
    g('file').files=[{name:'yangi.txt',size:40,text:async()=> 'Bir yangi gap bor. Ikkinchi yangi gap ham bor.'}];
    await g('file').fire('change');assert.equal(g('sourceLabel').value,'yangi.txt');
    g('mode').value='referat';await g('mode').fire('change');await g('generate').click();
    assert.equal(g('office').disabled,false);assert.equal(g('office').textContent,'DOCX yuklash');
    await g('office').click();assert.equal(downloads[3].name,'dono-referat.docx');
  } finally {
    globalThis.document=previous.document;URL.createObjectURL=previous.create;URL.revokeObjectURL=previous.revoke;globalThis.setTimeout=previous.timer;
  }
});

test('study UI reads real PDF sample through vendored module and clears page labels on edit',async()=>{
 const nodes=new Map();
 class Element{
  constructor(){this.value='';this.textContent='';this.children=[];this.listeners={};this.dataset={};this.hidden=false;this.disabled=false;this.files=[];}
  addEventListener(e,f){(this.listeners[e]??=[]).push(f);}
  async fire(e){return Promise.all((this.listeners[e]??[]).map(f=>f({target:this})));}
  click(){if(!this.disabled)return this.fire('click');}
  append(...xs){this.children.push(...xs);}
  replaceChildren(...xs){this.children=xs;}
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
 const prev=globalThis.document;
 globalThis.document={baseURI:new URL('./index.html',import.meta.url).href,getElementById:get,createElement:()=>new Element()};
 try{
   get('mode').value='slides';get('count').value='5';
   await import('./app.js?study-pdf-test');
   await get('samplePdf').click();
   assert.match(get('status').textContent,/2 sahifa o‘qildi/);
   assert.equal(get('title').value,'Temirbeton');
   await get('generate').click();
   const labels=get('sections').children.flatMap(s=>s.children.map(c=>c.textContent)).filter(s=>s.startsWith('Asl manba'));
   assert.equal(labels.length,5);assert.ok(labels.every(s=>/\([12]-sahifa\)/.test(s)));
   get('source').value+=' Yangi matn.';await get('source').fire('input');
   assert.equal(get('office').disabled,true);await get('generate').click();
   assert.ok(get('sections').children.flatMap(s=>s.children.map(c=>c.textContent)).filter(s=>s.startsWith('Asl manba')).every(s=>!s.includes('-sahifa')));
   const pdf=(await import('../../src/pdf.mjs')).examplePdfBytes();
   get('file').files=[{name:'dars.pdf',size:pdf.byteLength,arrayBuffer:async()=>pdf.buffer.slice(pdf.byteOffset,pdf.byteOffset+pdf.byteLength)}];
   await get('file').fire('change');assert.match(get('status').textContent,/2 sahifa o‘qildi/);assert.equal(get('sourceLabel').value,'dars.pdf');
   get('file').files=[{name:'x.docx',size:31*1024*1024,arrayBuffer:()=>{throw Error('must not read')}}];
   await get('file').fire('change');assert.match(get('status').textContent,/30 MiB/);
 }finally{globalThis.document=prev;}
});
