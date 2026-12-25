import test from 'node:test';
import assert from 'node:assert/strict';

test('standalone controls invalidate stale quizzes and ignore superseded file reads', async () => {
  class Element {
    constructor() { this.value = ''; this.hidden = false; this.disabled = false; this.textContent = ''; this.children = []; this.dataset = {}; this.events = {}; }
    addEventListener(type, handler) { this.events[type] = handler; }
    replaceChildren() { this.children = []; }
    setAttribute(name, value) { this[name] = value; }
    append(...children) { this.children.push(...children); }
  }
  const elements = new Map();
  const get = id => { if (!elements.has(id)) elements.set(id,new Element()); return elements.get(id); };
  globalThis.document = { documentElement: { dataset: { standalone:'yes' } }, getElementById:get, createElement:()=>new Element(), createTextNode:text=>text };
  globalThis.location = { protocol:'file:' };
  try {
    await import('../demo/app.mjs');
    get('mode').value='cloze'; get('count').value='5';
    assert.equal(get('file').accept,'.txt,text/plain');
    assert.equal(get('wordExportControls').hidden,true);
    get('file').files=[{name:'sample.docx',size:100,arrayBuffer:()=>assert.fail('offline DOCX read')}];
    await get('file').events.change();
    assert.match(get('status').textContent,/Bir faylli versiyada DOCX/);
    assert.equal(get('generate').disabled,false);
    get('example').onclick(); get('generate').onclick();
    assert.equal(get('quiz').hidden,false);
    assert.equal(get('answers').children.length,6);
    get('makeCards').onclick();
    assert.equal(get('cards').hidden,false);
    assert.equal(get('cardBack').hidden,true);
    assert.equal(get('prevCard').disabled,true);
    assert.match(get('cardProgress').textContent,/1 \/ 5/);
    get('revealCard').onclick();
    assert.equal(get('cardBack').hidden,false);
    assert.match(get('cardSource').textContent,/Manba:/);
    get('nextCard').onclick();
    assert.equal(get('cardBack').hidden,true);
    assert.match(get('cardProgress').textContent,/2 \/ 5/);
    get('prevCard').onclick();
    assert.match(get('cardProgress').textContent,/1 \/ 5/);
    get('lesson').value='New source';
    get('lesson').events.input();
    assert.equal(get('quiz').hidden,true);
    assert.equal(get('cards').hidden,true);
    assert.equal(get('answers').children.length,0);
    assert.equal(get('result').textContent,'');
    let resolveRead;
    get('file').files=[{name:'slow.txt',size:30,text:()=>new Promise(resolve=>{resolveRead=resolve;})}];
    const read=get('file').events.change();
    assert.equal(get('generate').disabled,true);
    assert.equal(get('makeCards').disabled,true);
    get('example').onclick();
    const example=get('lesson').value;
    assert.equal(get('generate').disabled,false);
    assert.equal(get('makeCards').disabled,false);
    resolveRead('Outdated text');
    await read;
    assert.equal(get('lesson').value,example);
    get('generate').onclick();
    assert.equal(get('quiz').hidden,false);
    get('file').files=[{name:'large.txt',size:1000001}];
    await get('file').events.change();
    assert.equal(get('quiz').hidden,true);
    assert.equal(get('cards').hidden,true);
    assert.equal(get('lesson').value,'');
    assert.match(get('status').textContent,/TXT fayl juda katta/);
    assert.equal(get('generate').disabled,false);
    assert.equal(get('makeCards').disabled,false);
  } finally { delete globalThis.document; delete globalThis.location; }
});
