import test from 'node:test';
import assert from 'node:assert/strict';
import { generateFlashcards } from '../src/quiz.mjs';
const text='Fotosintez — o‘simlikning yorug‘lik yordamida organik modda hosil qilish jarayoni. Poydevor inshoot yuklarini gruntga uzatadi. Арматура чўзилиш кучларини қабул қилади.';
test('flashcards prioritize verbatim definitions and preserve source/page',()=>{
 const cards=generateFlashcards([{page:7,text}],{count:3,seed:42});
 assert.equal(cards.length,3);
 assert.equal(cards[0].kind,'definition');
 assert.equal(cards[0].front,'Fotosintez');
 for(const c of cards){
   assert.equal(c.source.page,7);
   assert.ok(text.includes(c.source.text));
   if(c.kind==='cloze')assert.equal(c.front.replace('_____',c.back),c.source.text);
   else assert.ok(c.source.text.includes(c.front+' — '+c.back));
 }
 assert.deepEqual(cards,generateFlashcards([{page:7,text}],{count:3,seed:42}));
});
test('flashcards handle duplicate, empty, oversized and invalid material',()=>{
 assert.equal(generateFlashcards(text+' '+text,{count:50,seed:1}).length,3);
 assert.deepEqual(generateFlashcards('Salom'),[]);
 assert.deepEqual(generateFlashcards('O‘rganish qanday amalga oshiriladi?'),[]);
 assert.throws(()=>generateFlashcards('x'.repeat(150001)),RangeError);
 assert.throws(()=>generateFlashcards(text,{count:51}),RangeError);
 assert.throws(()=>generateFlashcards([{page:-1,text}]),TypeError);
});
