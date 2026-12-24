import test from 'node:test';
import assert from 'node:assert/strict';

test('standalone controls invalidate stale quizzes and ignore superseded file reads', async () => {
  class Element {
    constructor() { this.value = ''; this.hidden = false; this.disabled = false; this.textContent = ''; this.children = []; this.dataset = {}; this.events = {}; }
    addEventListener(type, handler) { this.events[type] = handler; }
    replaceChildren() { this.children = []; }
    append(...children) { this.children.push(...children); }
  }
  const elements = new Map();
  const get = id => { if (!elements.has(id)) elements.set(id,new Element()); return elements.get(id); };
  globalThis.document = { documentElement: { dataset: { standalone:'yes' } }, getElementById:get, createElement:()=>new Element(), createTextNode:text=>text };
  globalThis.location = { protocol:'file:' };
  try {
    await import('../demo/app.mjs');
    get('mode').value='cloze'; get('count').value='5';
    get('example').onclick(); get('generate').onclick();
    assert.equal(get('quiz').hidden,false);
    assert.equal(get('answers').children.length,6);
    get('lesson').value='New source';
    get('lesson').events.input();
    assert.equal(get('quiz').hidden,true);
    assert.equal(get('answers').children.length,0);
    assert.equal(get('result').textContent,'');
    let resolveRead;
    get('file').files=[{name:'slow.txt',size:30,text:()=>new Promise(resolve=>{resolveRead=resolve;})}];
    const read=get('file').events.change();
    assert.equal(get('generate').disabled,true);
    get('example').onclick();
    const example=get('lesson').value;
    assert.equal(get('generate').disabled,false);
    resolveRead('Outdated text');
    await read;
    assert.equal(get('lesson').value,example);
    get('generate').onclick();
    assert.equal(get('quiz').hidden,false);
    get('file').files=[{name:'large.txt',size:1000001}];
    await get('file').events.change();
    assert.equal(get('quiz').hidden,true);
    assert.equal(get('lesson').value,'');
    assert.match(get('status').textContent,/TXT fayl juda katta/);
    assert.equal(get('generate').disabled,false);
  } finally { delete globalThis.document; delete globalThis.location; }
});
