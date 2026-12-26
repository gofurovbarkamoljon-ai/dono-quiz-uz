import test from 'node:test';
import assert from 'node:assert/strict';
import {generateQuiz,reviewQuizKey,validReviewRecord,updateReviewEntries,dueReviewQuestions} from '../src/quiz.mjs';
const text='Temirbeton mustahkam konstruksiya hisoblanadi. Beton siqilish kuchlarini yaxshi qabul qiladi. Poydevor inshoot yuklarini gruntga uzatadi. Armatura cho‘zilish kuchlarini qabul qiladi. Ko‘prik tayanchlari oraliq konstruksiyasidan yuklarni qabul qiladi. Suv o‘tkazgich inshooti yo‘l ko‘tarmasi ostidan suv o‘tkazadi.';
const quiz=generateQuiz(text,{count:5,seed:42}),day=86400000,now=Date.UTC(2026,11,26);
test('repeatable exact quiz key changes on different source, answer, or teacher edit',async()=>{
 const key=await reviewQuizKey(quiz);
 assert.match(key,/^[a-f0-9]{64}$/);
 assert.equal(await reviewQuizKey(generateQuiz(text,{count:5,seed:42})),key);
 for(const modified of [[{...quiz[0],source:{...quiz[0].source,text:'Other'}},...quiz.slice(1)],[{...quiz[0],answerIndex:(quiz[0].answerIndex+1)%quiz[0].choices.length},...quiz.slice(1)],[{...quiz[0],edited:true},...quiz.slice(1)]])assert.notEqual(await reviewQuizKey(modified),key);
});
test('incorrect due immediately, correct due tomorrow, early retries cannot accelerate, next due increases and wrong resets',()=>{
 const q=quiz[0],grade=correct=>({items:[{id:q.id,correct}]});
 let rows=updateReviewEntries([],grade(false),now);
 assert.equal(rows[0].dueAt,now);assert.equal(rows[0].wrong,1);
 rows=updateReviewEntries(rows,grade(true),now);
 assert.equal(rows[0].dueAt,now+day);assert.equal(rows[0].streak,1);
 assert.equal(dueReviewQuestions(quiz,rows,now).length,quiz.length-1);
 rows=updateReviewEntries(rows,grade(true),now+1000);assert.equal(rows[0].streak,1);assert.equal(rows[0].dueAt,now+day);
 rows=updateReviewEntries(rows,grade(true),now+day);assert.equal(rows[0].streak,2);assert.equal(rows[0].dueAt,now+4*day);
 rows=updateReviewEntries(rows,grade(false),now+day+1);assert.equal(rows[0].dueAt,now+day+1);assert.equal(rows[0].streak,0);
});
test('review storage validates exact fields, ranges, duplicate and foreign ids; no source or answers',async()=>{
 const key=await reviewQuizKey(quiz),entries=updateReviewEntries([],{items:[{id:quiz[0].id,correct:true}]},now),record={version:1,key,entries};
 assert(validReviewRecord(record,quiz));assert(!JSON.stringify(record).includes('Temirbeton'));
 for(const r of [{...record,text},{...record,entries:[...entries,...entries]},{...record,entries:[{...entries[0],id:999}]},{...record,entries:[{...entries[0],streak:99}]},{...record,entries:[{...entries[0],dueAt:-5}]},{...record,entries:[{...entries[0],source:text}]}])assert(!validReviewRecord(r,quiz));
});
