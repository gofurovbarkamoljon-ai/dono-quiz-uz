import test from 'node:test';
import assert from 'node:assert/strict';
import {generateQuiz,generateFlashcards} from '../src/quiz.mjs';
const first=[
 'Dars jadvalida matematika fani bor.',
 'Dars jadvalida fizika fani bor.',
 'Dars jadvalida geografiya fani bor.',
 'Dars jadvalida biologiya fani bor.',
 'Kitob bilimni mustahkamlash uchun ishlatiladi.',
 'Daftar yozuvlarni tartiblashga yordam beradi.'
];
const second=[
 'Дарс жадвалида математика фани бор.',
 'Дарс жадвалида физика фани бор.',
 'Дарс жадвалида география фани бор.',
 'Дарс жадвалида биология фани бор.',
 'Китоб билимни мустаҳкамлаш учун ишлатилади.',
 'Дафтар ёзувларни тартиблашга ёрдам беради.'
];
function key(s){return s.normalize('NFC').toLocaleLowerCase('uz').replace(/[‘’ʻʼ]/g,"'").replace(/\s+/gu,' ').trim().replace(/[.!?]+$/u,'').trim();}
test('cloze questions and cards never hide ambiguous source-backed answer in either Uzbek script',()=>{
 for(const sample of [first,second]){
  const pages=[{page:1,text:sample.slice(0,3).join('\n')},{page:2,text:sample.slice(3).join('\n')}];
  const normalized=new Set(sample.map(key));
  for(let seed=0;seed<25;seed++){
    const quiz=generateQuiz(pages,{count:6,seed});
    const cards=generateFlashcards(pages,{count:6,seed});
    assert.ok(quiz.length>=3);assert.ok(cards.length>=3);
    const blanks=[...quiz.map(q=>({front:q.question,answer:q.answer,source:q.source})),...cards.filter(c=>c.kind==='cloze').map(c=>({front:c.front,answer:c.back,source:c.source}))];
    for(const item of blanks){
      const pattern=key(item.front);
      assert.notEqual(pattern,key(sample[0].replace(sample[0].split(' ')[2],'_____')));
      assert.ok(pages.find(p=>p.page===item.source.page).text.includes(item.source.text));
      assert.equal(item.front.replace('_____',item.answer),item.source.text);
    }
    for(const q of quiz)assert.equal(q.choices.filter(c=>normalized.has(key(q.question.replace('_____',c)))).length,1);
    assert.equal(new Set(quiz.map(q=>key(q.question))).size,quiz.length);
    assert.equal(new Set(cards.filter(c=>c.kind==='cloze').map(c=>key(c.front))).size,cards.filter(c=>c.kind==='cloze').length);
  }
 }
});
test('concept distractors exclude exact alternative source statements across punctuation, whitespace and pages',()=>{
 const lines=[...first,'Dars  jadvalida  kimyo  fani  bor','Dars jadvalida tarix fani bor.','Dars jadvalida adabiyot fani bor.'];
 const p=[{page:4,text:lines.slice(0,3).join('\n')},{page:5,text:lines.slice(3).join('\n')}], normalized=new Set(lines.map(key));
 for(let seed=0;seed<25;seed++){
  const quiz=generateQuiz(p,{count:8,mode:'concept',seed});
  assert.ok(quiz.length>=3);
  for(const q of quiz){
   assert.equal(q.choices.filter(c=>normalized.has(key(c))).length,1);
   assert.equal(q.answer,q.source.text);
   assert.ok(p.find(x=>x.page===q.source.page).text.includes(q.source.text));
  }
 }
});
