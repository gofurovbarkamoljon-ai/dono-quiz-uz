#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { generateQuiz, formatQuizMarkdown } from '../src/quiz.mjs';
import { readPdf } from '../src/pdf.mjs';

const usage = 'Usage: node bin/dono-quiz.mjs <lesson.txt|lesson.pdf> [--count 5] [--mode cloze|concept] [--seed 42] [--format json|markdown|questions]';
async function main() {
  const [path, ...args] = process.argv.slice(2);
  if (!path || path === '--help') return console.log(usage);
  const opts = {}; let format = 'json';
  for (let i = 0; i < args.length; i += 2) {
    if (i + 1 >= args.length) throw new Error(usage);
    if (args[i] === '--count') opts.count = Number(args[i + 1]);
    else if (args[i] === '--seed') opts.seed = Number(args[i + 1]);
    else if (args[i] === '--mode') opts.mode = args[i + 1];
    else if (args[i] === '--format') { format = args[i + 1]; if(!['json','markdown','questions'].includes(format)) throw new Error('Invalid output format'); }
    else throw new Error('Unknown option: ' + args[i]);
  }
  const extension = extname(path).toLowerCase();
  let input, metadata = {};
  if (extension === '.pdf') {
    const { pages, ...rest } = await readPdf(new Uint8Array(await readFile(path)));
    input = pages; metadata = rest;
    if (!pages.length) throw new Error('PDF has no extractable text. Use a text-layer PDF or OCR the document first.');
  } else if (extension === '.txt') input = await readFile(path, 'utf8');
  else throw new Error('Supported formats: .txt, .pdf');
  const questions = generateQuiz(input, opts);
  if (format === 'json') console.log(JSON.stringify({ count: questions.length, ...metadata, questions }, null, 2));
  else console.log(formatQuizMarkdown(questions,{includeAnswers:format === 'markdown'}));
  if (!questions.length) console.error('Not enough suitable source sentences or distractors.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
