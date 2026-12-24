import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { extractPdfPages } from '../src/pdf.mjs';
import { generateQuiz } from '../src/quiz.mjs';

function fixture() {
  const lines = [
    'Temirbeton konstruksiya beton va armaturadan tashkil topadi.',
    'Poydevor inshoot yuklarini gruntga uzatadi.',
    'Armatura chozilish kuchlarini qabul qiladi.',
    'Beton siqilish kuchlarini yaxshi qabul qiladi.',
    'Koprik tayanchlari inshoot yuklarini uzatadi.'
  ];
  const stream = 'BT /F1 12 Tf 50 760 Td 24 TL ' + lines.map(s => '(' + s + ') Tj T*').join(' ') + ' ET';
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [4 0 R] /Count 1 >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>', '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream'];
  let pdf = '%PDF-1.4\n', offsets = [];
  objects.forEach((o, i) => { offsets.push(pdf.length); pdf += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const xref = pdf.length;
  pdf += 'xref\n0 ' + (objects.length+1) + '\n0000000000 65535 f \n' + offsets.map(n => String(n).padStart(10,'0')+' 00000 n \n').join('') + 'trailer\n<< /Root 1 0 R /Size '+(objects.length+1)+' >>\nstartxref\n'+xref+'\n%%EOF';
  return new TextEncoder().encode(pdf);
}

test('actual generated PDF yields local text and questions', async t => {
  let pdfjs;
  try { pdfjs = process.env.DONO_QUIZ_PDFJS ? await import(pathToFileURL(process.env.DONO_QUIZ_PDFJS).href) : await import('pdfjs-dist/legacy/build/pdf.mjs'); }
  catch { return t.skip('Optional PDF.js dependency not installed'); }
  if (process.env.DONO_QUIZ_PDFJS_WORKER) pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(process.env.DONO_QUIZ_PDFJS_WORKER).href;
  const { pages } = await extractPdfPages(pdfjs, fixture());
  assert.equal(pages.length, 1); assert.ok(pages[0].text.includes('Temirbeton'));
  const quiz = generateQuiz(pages, { count: 4, seed: 8 });
  assert.ok(quiz.length >= 3);
  assert.ok(quiz.every(q => q.source.page === 1 && pages[0].text.includes(q.source.text)));
});
