import test from 'node:test';
import assert from 'node:assert/strict';

async function withReviewUi(name, scenario) {
  class Node {
    constructor(){this.value='';this.hidden=false;this.disabled=false;this.textContent='';this.children=[];this.dataset={};this.events={}}
    addEventListener(k,v){this.events[k]=v} replaceChildren(){this.children=[]} setAttribute(k,v){this[k]=v} append(...children){this.children.push(...children)}
    querySelector(sel){const id=sel.match(/data-feedback="(\d+)"/)?.[1];const search=n=>n?.dataset?.feedback===id?n:n?.children?.map(search).find(Boolean);return search(this)}
  }
  const nodes=new Map(),get=k=>{if(!nodes.has(k))nodes.set(k,new Node());return nodes.get(k)},map=new Map();
  const state={calls:0,fail:false,lastAttempt:null,confirmAllowed:false,prompts:[]};
  const previous=Object.getOwnPropertyDescriptor(globalThis,'FormData');
  globalThis.document={documentElement:{dataset:{standalone:'yes'}},getElementById:get,createElement:()=>new Node(),createTextNode:s=>s};
  globalThis.location={protocol:'file:'};
  globalThis.window={addEventListener(){},confirm:message=>{state.prompts.push(message);return state.confirmAllowed}};
  globalThis.localStorage={
    get length(){return map.size},
    key:i=>[...map.keys()][i],
    getItem:k=>map.get(k)??null,
    setItem:(k,v)=>{state.calls++;state.lastAttempt=[k,v];if(state.fail)throw new DOMException('Quota exceeded','QuotaExceededError');map.set(k,v)},
    removeItem:k=>map.delete(k),
  };
  globalThis.FormData=class{has(){return false}get(){return null}};
  try{
    await import('../demo/app.mjs?'+name);
    get('mode').value='cloze';get('count').value='5';get('repeatableQuiz').checked=true;
    get('example').onclick();get('generate').onclick();
    const grade=()=>get('answers').onsubmit({preventDefault(){},currentTarget:get('answers')});
    const nextRound=()=>{get('restartPractice').onclick();grade()};
    grade();assert.equal(state.calls,0);
    await get('saveReview').onclick();assert.equal(state.calls,1);
    const key=[...map.keys()][0],baseline=map.get(key);
    assert.equal(state.prompts.length,0);
    await scenario({get,map,state,key,baseline,nextRound});
  }finally{
    delete globalThis.document;delete globalThis.location;delete globalThis.window;delete globalThis.localStorage;
    Object.defineProperty(globalThis,'FormData',previous);
  }
}

test('failed review write does not change the acknowledged baseline or require a false overwrite confirmation',async()=>{
  await withReviewUi('failed-write',async({get,map,state,key,baseline,nextRound})=>{
    nextRound();
    state.fail=true;
    await get('saveReview').onclick();
    assert.equal(state.calls,2);
    assert.equal(map.get(key),baseline);
    assert.match(get('reviewStatus').textContent,/saqlanmadi/);
    assert.match(get('reviewProgress').textContent,/Mashq qilingan savollar: 5/);
    state.fail=false;
    await get('saveReview').onclick();
    assert.equal(state.prompts.length,0,'unchanged storage is not another tab conflict');
    assert.equal(state.calls,3);
    assert.notEqual(map.get(key),baseline);
    assert.match(get('reviewStatus').textContent,/saqlandi/);
  });
});

test('another tab writing the rejected payload is still a conflict, not an acknowledged save',async()=>{
  await withReviewUi('external-equal-failed-write',async({get,map,state,key,baseline,nextRound})=>{
    nextRound();
    state.fail=true;
    await get('saveReview').onclick();
    assert.equal(map.get(key),baseline);
    const rejected=state.lastAttempt[1];
    assert.notEqual(rejected,baseline);
    // Simulate a different tab persisting that exact candidate after this tab's write failed.
    map.set(key,rejected);
    nextRound();state.fail=false;
    await get('saveReview').onclick();
    assert.equal(state.prompts.length,1);
    assert.equal(state.calls,2,'declined cross-tab replacement must not write');
    assert.equal(map.get(key),rejected);
    state.confirmAllowed=true;
    await get('saveReview').onclick();
    assert.equal(state.prompts.length,2);
    assert.equal(state.calls,3);
    assert.notEqual(map.get(key),rejected);
  });
});

test('another tab deleting a previously acknowledged review requires confirmation before restoring it',async()=>{
  await withReviewUi('external-delete',async({get,map,state,key,nextRound})=>{
    map.delete(key);nextRound();
    await get('saveReview').onclick();
    assert.equal(state.prompts.length,1);
    assert.match(state.prompts[0],/o‘chirilgan/);
    assert.equal(state.calls,1);
    assert.equal(map.has(key),false);
    state.confirmAllowed=true;
    await get('saveReview').onclick();
    assert.equal(state.prompts.length,2);
    assert.equal(state.calls,2);
    assert.equal(map.has(key),true);
  });
});
