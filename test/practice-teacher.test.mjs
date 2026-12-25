import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQuiz, gradePracticeRound, editQuizQuestions, formatQuizPrint } from '../src/quiz.mjs';

const lesson = 'Temirbeton konstruksiya beton va armaturadan tashkil topadi. Beton siqilish kuchlarini yaxshi qabul qiladi. Poydevor inshoot yuklarini gruntga uzatadi. Armatura cho‘zilish kuchlarini qabul qiladi. Ko‘prik tayanchlari oraliq konstruksiyasidan keladigan yuklarni qabul qiladi. Suv o‘tkazgich inshooti yo‘l ko‘tarmasi ostidan suv o‘tkazadi.';
test('practice retries incorrect and omitted answers, counts each mastered ID once', () => {
  const questions = generateQuiz(lesson, { count: 5, seed: 3 });
  assert.equal(questions.length, 5);
  const first = gradePracticeRound(questions, [questions[0].answerIndex, null, ...questions.slice(2).map(q => (q.answerIndex + 1) % q.choices.length)]);
  assert.equal(first.grade.score, 1);
  assert.deepEqual(first.masteredIds, [questions[0].id]);
  assert.deepEqual(first.remaining.map(q => q.id), questions.slice(1).map(q => q.id));
  const next = gradePracticeRound(first.remaining, first.remaining.map(q => q.answerIndex), first.masteredIds);
  assert.equal(next.grade.score, 4);
  assert.equal(next.remaining.length, 0);
  assert.equal(next.masteredIds.length, 5);
  assert.equal(new Set(gradePracticeRound(questions, questions.map(q=>q.answerIndex),next.masteredIds).masteredIds).size,5);
});

test('teacher edits are atomic, normalized unique, retain original sources and separate print views', () => {
  const original = generateQuiz([{page:7,text:lesson}], {count:3,seed:12});
  const drafts = original.map(q=>({id:q.id,question:q.question,choices:[...q.choices],answerIndex:q.answerIndex}));
  const before = JSON.stringify(original);
  drafts[0].question='Yangi savol <script>';
  drafts[0].choices=['To‘g‘ri variant','Noto‘g‘ri variant','Uchinchi variant',...drafts[0].choices.slice(3)];
  drafts[0].answerIndex=0;
  const edited = editQuizQuestions(original,drafts);
  assert.equal(JSON.stringify(original),before);
  assert.equal(edited[0].answer,'To‘g‘ri variant');
  assert.equal(edited[0].edited,true);
  assert.deepEqual(edited[0].source,original[0].source);
  assert.equal(edited[1].edited,undefined);
  const worksheet=formatQuizPrint(edited);
  const key=formatQuizPrint(edited,{answerKey:true});
  assert.match(worksheet,/Yangi savol <script>/);
  assert.match(worksheet,/7-sahifa/);
  assert.doesNotMatch(worksheet,/Asl manba|Javoblar kaliti|O‘qituvchi tahrirlagan/);
  assert.match(key,/1\. A\) To‘g‘ri variant \[O‘qituvchi tahrirlagan\]/);
  assert.match(key,/Asl manba \(7-sahifa\)/);
  assert.doesNotMatch(key,/Noto‘g‘ri variant|Yangi savol <script>/);
  const invalid = structuredClone(drafts);
  invalid[0].choices[1]="to'g'ri   variant";
  assert.throws(()=>editQuizQuestions(original,invalid),/takrorlanmasligi/);
  invalid[0].choices[1]='';
  assert.throws(()=>editQuizQuestions(original,invalid),/1–350/);
  invalid[0].choices[1]='Boshqa';
  invalid[0].answerIndex=-1;
  assert.throws(()=>editQuizQuestions(original,invalid),/to‘g‘ri javobni tanlang/);
  assert.equal(JSON.stringify(original),before);
});

test('browser-equivalent UI: teacher validation, session mastery, retry, worksheet/key, and reset', async () => {
  const elements = new Map(), printSnapshots = [], listeners = {};
  class Element {
    constructor(tag='div') {
      this.tag=tag; this.value=''; this.hidden=false; this.disabled=false; this.checked=false;
      this.textContent=''; this.children=[]; this.dataset={}; this.events={}; this.attributes={};
      const classes=new Set(); this.classList={add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)};
    }
    addEventListener(type,handler){this.events[type]=handler;}
    replaceChildren(){this.children=[];}
    append(...children){this.children.push(...children);}
    setAttribute(name,value){this.attributes[name]=value;}
    descendants(){return this.children.filter(c=>c instanceof Element).flatMap(c=>[c,...c.descendants()]);}
    querySelector(selector){
      const id=selector.match(/^\[data-feedback="(.+)"\]$/)?.[1];
      return this.descendants().find(c=>c.dataset.feedback===id);
    }
  }
  const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
  const body=new Element('body');
  globalThis.document={documentElement:{dataset:{standalone:'yes'}},body,getElementById:get,createElement:tag=>new Element(tag),createTextNode:text=>text};
  globalThis.location={protocol:'file:'};
  globalThis.window={addEventListener:(name,callback)=>{listeners[name]=callback;},print:()=>{assert.ok(body.classList.contains('dono-printing'));printSnapshots.push(get('printText').textContent);}};
  const nativeFormData=globalThis.FormData;
  globalThis.FormData=class {
    constructor(form){this.data=new Map(form.descendants().filter(e=>e.tag==='input'&&e.type==='radio'&&e.checked&&!e.disabled).map(e=>[e.name,e.value]));}
    has(key){return this.data.has(key);}
    get(key){return this.data.get(key);}
  };
  const eventFor=id=>({preventDefault(){},currentTarget:get(id)});
  const radios=field=>field.descendants().filter(e=>e.tag==='input'&&e.type==='radio');
  const choiceInputs=field=>field.descendants().filter(e=>e.tag==='input'&&e.type==='text');
  try {
    await import('../demo/app.mjs');
    get('count').value='5';get('mode').value='cloze';
    get('example').onclick();get('generate').onclick();
    assert.equal(get('answers').children.length,6);
    assert.match(get('practiceProgress').textContent,/0 \/ 5/);
    get('editTeacher').onclick();
    assert.equal(get('teacherEditor').hidden,false);
    const fields=get('teacherQuestions').children;
    assert.equal(fields.length,5);
    fields[0].descendants().find(c=>c.tag==='textarea').value='O‘zgargan savol <script>';
    const firstOptions=choiceInputs(fields[0]);
    const priorSecond=firstOptions[1].value;
    firstOptions[1].value=firstOptions[0].value;
    get('teacherForm').onsubmit(eventFor('teacherForm'));
    assert.match(get('teacherStatus').textContent,/takrorlanmasligi/);
    assert.equal(get('teacherEditor').hidden,false);
    firstOptions[1].value=priorSecond;
    fields.forEach(f=>radios(f).forEach((r,i)=>{r.checked=i===0;}));
    get('teacherForm').onsubmit(eventFor('teacherForm'));
    assert.equal(get('teacherEditor').hidden,true);
    assert.match(get('answers').children[0].children[0].textContent,/O‘zgargan savol <script>/);
    // First round: first question correct; second wrong; remaining unanswered.
    radios(get('answers').children[0])[0].checked=true;
    radios(get('answers').children[1])[1].checked=true;
    get('answers').onsubmit(eventFor('answers'));
    assert.match(get('result').textContent,/1 \/ 5/);
    assert.match(get('practiceProgress').textContent,/1 \/ 5.*1\./);
    assert.equal(get('retryMistakes').hidden,false);
    get('answers').onsubmit(eventFor('answers'));
    assert.match(get('practiceProgress').textContent,/1 \/ 5.*1\./);
    get('retryMistakes').onclick();
    assert.equal(get('answers').children.length,5); // four unresolved + submit
    assert.equal(get('retryMistakes').hidden,true);
    get('printWorksheet').onclick();listeners.afterprint();
    get('printKey').onclick();listeners.afterprint();
    assert.equal(printSnapshots.length,2);
    assert.match(printSnapshots[0],/O‘zgargan savol <script>/);
    assert.match(printSnapshots[0],/5\./);
    assert.doesNotMatch(printSnapshots[0],/Asl manba/);
    assert.match(printSnapshots[1],/5\./);
    assert.match(printSnapshots[1],/Asl manba/);
    assert.equal(body.classList.contains('dono-printing'),false);
    get('answers').children.slice(0,-1).forEach(f=>{radios(f)[0].checked=true;});
    get('answers').onsubmit(eventFor('answers'));
    assert.match(get('result').textContent,/4 \/ 4.*Hammasi o‘zlashtirildi/);
    assert.match(get('practiceProgress').textContent,/5 \/ 5.*2\./);
    assert.equal(get('retryMistakes').hidden,true);
    get('restartPractice').onclick();
    assert.equal(get('answers').children.length,6);
    assert.match(get('practiceProgress').textContent,/0 \/ 5.*0\./);
    get('editTeacher').onclick();
    assert.equal(get('teacherEditor').hidden,false);
    get('lesson').value='Yangi matn';
    get('lesson').events.input();
    assert.equal(get('teacherEditor').hidden,true);
    assert.equal(get('quiz').hidden,true);
    assert.equal(get('practiceProgress').textContent,'');
    assert.equal(get('teacherQuestions').children.length,0);
    assert.equal(get('printText').textContent,'');
  } finally {
    delete globalThis.document;delete globalThis.location;delete globalThis.window;
    globalThis.FormData=nativeFormData;
  }
});
