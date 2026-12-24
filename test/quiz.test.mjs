import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { generateQuiz, gradeQuiz } from '../src/quiz.mjs';
const text = await readFile(new URL('../examples/temirbeton.txt', import.meta.url), 'utf8');

test('five distinct, source-grounded cloze questions and score', () => {
  const quiz = generateQuiz(text, { count: 5, seed: 42 });
  assert.equal(quiz.length, 5);
  assert.deepEqual(quiz, generateQuiz(text, { count: 5, seed: 42 }));
  for (const q of quiz) {
    assert.equal(q.question.replace('_____', q.answer), q.source.text);
    assert.equal(q.choices[q.answerIndex], q.answer);
    assert.equal(new Set(q.choices.map(s => s.toLowerCase().replace(/[‘’ʻʼ]/g, "'"))).size, q.choices.length);
    assert.ok(text.includes(q.source.text));
  }
  assert.equal(gradeQuiz(quiz, quiz.map(q => q.answerIndex)).score, 5);
  assert.equal(gradeQuiz(quiz, []).score, 0);
});
test('concept mode supports page provenance', () => {
  const quiz = generateQuiz([{ page: 12, text }], { mode: 'concept', seed: 7 });
  assert.equal(quiz.length, 5);
  for (const q of quiz) {
    assert.equal(q.source.page, 12);
    assert.equal(q.answer, q.source.text);
    assert.equal(q.choices[q.answerIndex], q.source.text);
    assert.ok(q.choices.filter(x => x !== q.answer).every(x => !text.includes(x)));
  }
});
test('Uzbek Cyrillic and varied apostrophes', () => {
  const uzc = 'Темирбетон конструкция бетон ва арматурадан ташкил топади. Пойдевор иншоот юкларини грунтга узатади. Арматура чўзилиш кучларини қабул қилади.';
  assert.ok(generateQuiz(uzc, { seed: 1 }).length >= 2);
  const lat = 'O‘simliklar quyosh yorug‘ligidan energiya oladi. Oʻsimliklarda fotosintez jarayoni sodir bo‘ladi. Tuproq ildizlarni suv va minerallar bilan ta’minlaydi.';
  for (const q of generateQuiz(lat, { seed: 3 })) assert.equal(q.question.replace('_____', q.answer), q.source.text);
});
test('insufficient content and malformed arguments', () => {
  assert.deepEqual(generateQuiz('Salom'), []);
  assert.deepEqual(generateQuiz(''), []);
  assert.throws(() => generateQuiz(text, { count: 0 }), RangeError);
  assert.throws(() => generateQuiz(text, { mode: 'magic' }), TypeError);
  assert.throws(() => generateQuiz('x'.repeat(150001)), RangeError);
  assert.throws(() => generateQuiz([{ page: -1, text }]), TypeError);
});
