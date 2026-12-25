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
