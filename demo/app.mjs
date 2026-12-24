import { generateQuiz, gradeQuiz, formatQuizMarkdown } from '../src/quiz.mjs';
import { extractPdfPages } from '../src/pdf.mjs';
const $ = id => document.getElementById(id);
let pages = null, quiz = [], activeUrl = null, sourceRevision = 0;
function resetQuiz() {
  quiz = [];
  $('quiz').hidden = true;
  $('answers').replaceChildren();
  $('result').textContent = '';
}
function changeSource() {
  sourceRevision++;
  pages = null;
  resetQuiz();
  $('generate').disabled = false;
}
const standalone = location.protocol === 'file:' || document.documentElement.dataset.standalone === 'yes';
if(standalone){$('file').accept='.txt,text/plain';$('fileLabel').textContent='TXT fayl';$('standaloneNotice').hidden=false;}
const example = 'Temirbeton konstruksiya beton va armaturadan tashkil topadi. Beton siqilish kuchlarini yaxshi qabul qiladi. Poydevor inshoot yuklarini gruntga uzatadi. Armatura cho‘zilish kuchlarini qabul qiladi. Ko‘prik tayanchlari oraliq konstruksiyasidan keladigan yuklarni qabul qiladi. Suv o‘tkazgich inshooti yo‘l ko‘tarmasi ostidan suv o‘tkazadi.';
$('example').onclick = () => { changeSource(); $('file').value = ''; $('lesson').value = example; $('status').textContent = 'Namuna yuklandi.'; };
$('lesson').addEventListener('input', () => { changeSource(); $('file').value = ''; $('status').textContent = 'Matn o‘zgardi. Yangi test tuzing.'; });
$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  if (!file) return;
  changeSource();
  const revision = sourceRevision;
  $('lesson').value = '';
  $('generate').disabled = true;
  $('status').textContent = 'Fayl o‘qilmoqda…';
  try {
    if (file.name.toLowerCase().endsWith('.pdf')) {
      if(standalone)throw new Error('Bir faylli versiyada PDF import qo‘llanmaydi. TXT yoki matn kiriting.');
      if(file.size > 60*1024*1024)throw new Error('PDF 60 MiB dan kichik bo‘lishi kerak.');
      const pdfjs = await import('../node_modules/pdfjs-dist/build/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('../node_modules/pdfjs-dist/build/pdf.worker.mjs', import.meta.url).href;
      const result = await extractPdfPages(pdfjs, new Uint8Array(await file.arrayBuffer()), { onProgress: p => { if (revision === sourceRevision) $('status').textContent = p.page + ' / ' + p.total + ' sahifa'; } });
      if (revision !== sourceRevision) return;
      pages = result.pages; $('lesson').value = pages.map(p => p.text).join('\n\n');
      $('status').textContent = pages.length ? pages.length + ' sahifa o‘qildi. ' + (result.skippedTextless ? result.skippedTextless + ' sahifada matn yo‘q. ' : '') + (result.truncated?'Limitgacha o‘qildi.':'') : 'Matn topilmadi. Skan PDF uchun avval OCR kerak.';
    } else {
      if (file.size > 1_000_000) throw new Error('TXT fayl juda katta.');
      const content = await file.text();
      if (revision !== sourceRevision) return;
      pages = null; $('lesson').value = content; $('status').textContent = 'Matn yuklandi.';
    }
  } catch (e) { if (revision !== sourceRevision) return; pages = null; $('status').textContent = e.message && (e.message.includes('MiB')||e.message.includes('Bir faylli')||e.message.includes('TXT fayl')) ? e.message : e.name === 'PasswordException' ? 'PDF parol bilan himoyalangan. Ochiq nusxadan foydalaning.' : 'Fayl o‘qilmadi. PDF.js o‘rnatilganini tekshiring yoki matn kiriting.'; }
  finally { if (revision === sourceRevision) { $('generate').disabled = false; $('file').value = ''; } }
});
$('generate').onclick = () => {
  resetQuiz();
  try {
    quiz = generateQuiz(pages || $('lesson').value, { count: Number($('count').value), mode: $('mode').value });
    $('status').textContent = quiz.length ? quiz.length + ' ta savol tayyor.' : 'Matn yoki turli so‘zlar yetarli emas. Yana bir necha gap kiriting.';
    $('quiz').hidden = quiz.length === 0; $('answers').replaceChildren(); $('result').textContent = '';
    for (const q of quiz) {
      const field = document.createElement('fieldset'), legend = document.createElement('legend');
      legend.textContent = q.id + '. ' + q.question + (q.source.page ? ' (' + q.source.page + '-sahifa)' : '');
      field.append(legend);
      q.choices.forEach((choice, i) => { const label = document.createElement('label'), radio = document.createElement('input'); radio.type = 'radio'; radio.name = 'q'+q.id; radio.value = String(i); label.append(radio, document.createTextNode(choice)); field.append(label); });
      const feedback = document.createElement('p'); feedback.dataset.feedback = String(q.id); field.append(feedback); $('answers').append(field);
    }
    if (quiz.length) { const button = document.createElement('button'); button.type = 'submit'; button.textContent = 'Javoblarni tekshirish'; $('answers').append(button); }
  } catch (e) { $('status').textContent = e.message; $('quiz').hidden = true; }
};
$('answers').onsubmit = event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const grade = gradeQuiz(quiz, quiz.map(q => data.has('q'+q.id) ? Number(data.get('q'+q.id)) : null));
  $('result').textContent = 'Natija: ' + grade.score + ' / ' + grade.total + ' (' + grade.percentage + '%)';
  grade.items.forEach((item,i) => {const node = $('answers').querySelector('[data-feedback="'+quiz[i].id+'"]'); node.className=item.correct?'correct':'incorrect'; node.textContent=(item.correct?'To‘g‘ri! ':'To‘g‘ri javob: '+item.answer+'. ')+'Manba: '+item.source.text;});
};
function saveOutput(text,mime,name){
  if(activeUrl)URL.revokeObjectURL(activeUrl);
  activeUrl=URL.createObjectURL(new Blob([text],{type:mime}));
  const a=document.createElement('a');a.href=activeUrl;a.download=name;a.click();
}
$('download').onclick = () => saveOutput(JSON.stringify(quiz,null,2),'application/json','dono-quiz.json');
$('questions').onclick = () => saveOutput(formatQuizMarkdown(quiz,{includeAnswers:false}),'text/markdown;charset=utf-8','dono-test.md');
$('key').onclick = () => saveOutput(formatQuizMarkdown(quiz),'text/markdown;charset=utf-8','dono-test-javoblar.md');
