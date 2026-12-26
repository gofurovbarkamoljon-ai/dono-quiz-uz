import test from 'node:test';
import assert from 'node:assert/strict';
test('review UI only saves on explicit request, exact repeatable key loads, source mismatch and explicit clear',async()=>{
 class Node{
  constructor(){this.value='';this.hidden=false;this.disabled=false;this.textContent='';this.children=[];this.dataset={};this.events={}}
  addEventListener(k,v){this.events[k]=v} replaceChildren(){this.children=[]} setAttribute(k,v){this[k]=v} append(...c){this.children.push(...c)}
  querySelector(sel){let id=sel.match(/data-feedback="(\d+)"/)?.[1];const search=n=>n?.dataset?.feedback===id?n:n?.children?.map(search).find(Boolean);return search(this)}
 }
 const nodes=new Map(),get=k=>{if(!nodes.has(k))nodes.set(k,new Node());return nodes.get(k)},map=new Map();
 let calls=0;
 const previous=Object.getOwnPropertyDescriptor(globalThis,'FormData');
 globalThis.document={documentElement:{dataset:{standalone:'yes'}},getElementById:get,createElement:()=>new Node(),createTextNode:s=>s};
 globalThis.location={protocol:'file:'};
 globalThis.window={addEventListener(){},confirm:()=>true};
 globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>{calls++;map.set(k,v)},removeItem:k=>map.delete(k)};
 globalThis.FormData=class{has(){return false}get(){return null}};
 try{
  await import('../demo/app.mjs');get('mode').value='cloze';get('count').value='5';get('repeatableQuiz').checked=true;
  get('example').onclick();get('generate').onclick();
  get('answers').onsubmit({preventDefault(){},currentTarget:get('answers')});assert.equal(calls,0);
  assert.match(get('reviewProgress').textContent,/Mashq qilingan savollar: 5/);
  await get('saveReview').onclick();assert.equal(calls,1);assert.equal(map.size,1);
  assert(![...map.values()][0].includes('Temirbeton'));assert.match(get('reviewStatus').textContent,/saqlandi/);
  get('generate').onclick();await get('loadReview').onclick();assert.match(get('reviewStatus').textContent,/tiklandi/);
  assert.match(get('reviewProgress').textContent,/Mashq qilingan savollar: 5/);
  get('lesson').value=get('lesson').value+' Qorli tog‘lar suv manbalarini hosil qiladi.';get('lesson').events.input();get('generate').onclick();
  await get('loadReview').onclick();assert.match(get('reviewStatus').textContent,/topilmadi/);
  get('example').onclick();get('generate').onclick();await get('loadReview').onclick();await get('clearReview').onclick();assert.equal(map.size,0);
  get('answers').onsubmit({preventDefault(){},currentTarget:get('answers')});await get('saveReview').onclick();
  map.set('unrelated','preserved');get('example').onclick();get('clearAllReview').onclick();assert.deepEqual([...map.entries()],[['unrelated','preserved']]);
 }finally{delete globalThis.document;delete globalThis.location;delete globalThis.window;delete globalThis.localStorage;Object.defineProperty(globalThis,'FormData',previous)}
});
