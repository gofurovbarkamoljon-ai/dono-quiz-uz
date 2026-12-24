import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createDemoServer } from '../demo/server.mjs';
import { formatQuizMarkdown, generateQuiz } from '../src/quiz.mjs';

test('root redirects to the working demo and required assets exist', async t => {
  const server = createDemoServer();
  server.listen(0,'127.0.0.1');await once(server,'listening'); t.after(()=>server.close());
  const base = 'http://127.0.0.1:'+server.address().port;
  const redirect=await fetch(base,{redirect:'manual'});
  assert.equal(redirect.status,302);
  const page=await fetch(base+redirect.headers.get('location'));assert.equal(page.status,200);
  const html=await page.text();
  for(const relative of ['./style.css','./app.mjs']){
    const asset=await fetch(new URL(relative,page.url));assert.equal(asset.status,200);assert.ok(html.includes(relative));
  }
  for(const name of ['/src/quiz.mjs','/src/pdf.mjs','/demo/standalone.html'])assert.equal((await fetch(base+name)).status,200);
  assert.equal((await fetch(base+'/.env')).status,404);assert.equal((await fetch(base+'/package.json')).status,404);assert.equal((await fetch(base+'/',{method:'POST'})).status,405);
});
test('teacher export can hide the answer key; standalone file is generated', async ()=>{
 const text = await readFile(new URL('../examples/temirbeton.txt',import.meta.url),'utf8');
 const quiz=generateQuiz(text,{seed:22});
 const pupil=formatQuizMarkdown(quiz,{includeAnswers:false}),teacher=formatQuizMarkdown(quiz);
 assert.ok(teacher.includes('Javoblar va manbalar'));assert.ok(!pupil.includes('Javoblar va manbalar'));
 assert.ok(pupil.includes('### 1.'));assert.ok(teacher.includes(quiz[0].answer));
 const html=await readFile(new URL('../demo/standalone.html',import.meta.url),'utf8');
 assert.ok(html.includes('data-standalone="yes"'));assert.ok(!html.includes('<script type="module" src='));
 assert.ok(html.includes('function generateQuiz'));
 const root=await readFile(new URL('../index.html',import.meta.url),'utf8');assert.equal(root,html);
});
