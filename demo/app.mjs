import { generateQuiz, formatQuizMarkdown, generateFlashcards, generateGlossary, formatGlossaryText, gradePracticeRound, editQuizQuestions, formatQuizPrint, reviewQuizKey, validReviewRecord, updateReviewEntries, dueReviewQuestions } from '../src/quiz.mjs';
import { extractPdfPages, pdfModuleUrls, examplePdfBytes, conversionCoreUrl } from '../src/pdf.mjs';
const $ = id => document.getElementById(id);
let cards = [], cardIndex = 0, glossary=[];
let pages = null, quiz = [], fullQuiz = [], activeUrl = null, sourceRevision = 0;
let masteredIds = [], roundCount = 0, retryQuestions = null, roundGraded = false;
let answerInputs = [], submitAnswer = null, teacherFields = [];
let reviewEntries=[],reviewBusy=false,reviewEpoch=0,reviewSavedBaseline=null;
const REVIEW_PREFIX='dono-quiz-review-v1:';
function resetReview(){reviewEpoch++;reviewEntries=[];reviewBusy=false;reviewSavedBaseline=null;$('reviewStatus').textContent='';paintReview()}
function paintReview(){
  const due=dueReviewQuestions(fullQuiz,reviewEntries);
  $('reviewProgress').textContent=fullQuiz.length?'Takrorlashga tayyor: '+due.length+' / '+fullQuiz.length+'. Mashq qilingan savollar: '+reviewEntries.length+'.':'';
  $('dueReview').disabled=!fullQuiz.length||!due.length||reviewBusy;
  $('saveReview').disabled=!reviewEntries.length||reviewBusy;
  $('exportReview').disabled=!reviewEntries.length||reviewBusy;
  $('loadReview').disabled=!fullQuiz.length||reviewBusy;
  $('clearReview').disabled=!fullQuiz.length||reviewBusy;
  $('clearAllReview').disabled=reviewBusy;
}
async function reviewAction(action){
  if(!fullQuiz.length||reviewBusy)return;
  const target=fullQuiz,epoch=reviewEpoch;reviewBusy=true;paintReview();
  const current=()=>target===fullQuiz&&epoch===reviewEpoch;
  try{
    const key=await reviewQuizKey(target);
    if(!current())return;
    const storeKey=REVIEW_PREFIX+key;
    if(action==='save'){
      if(!reviewEntries.length)return;
      let count=0;for(let i=0;i<localStorage.length;i++)if(localStorage.key(i)?.startsWith(REVIEW_PREFIX))count++;
      if(count>=20&&localStorage.getItem(storeKey)===null)throw Error('20 ta test chegarasi. Keraksiz saqlangan mashqlarni o‘chiring.');
      const existing=localStorage.getItem(storeKey);
      if(existing!==reviewSavedBaseline){
        const message=existing===null
          ?'Bu testning avval saqlangan jadvali boshqa oynada o‘chirilgan. Joriy jadvalni qayta saqlaysizmi?'
          :'Bu test uchun avval saqlangan natija bor yoki boshqa oynada o‘zgargan. Avvalgi jadval o‘rniga joriy jadvalni saqlaysizmi?';
        if(!window.confirm(message))return;
      }
      const value={version:1,key,entries:reviewEntries};
      if(!validReviewRecord(value,target))throw Error('Natija noto‘g‘ri.');
      // Only a successful write acknowledges a new stored baseline.
      const serialized=JSON.stringify(value);localStorage.setItem(storeKey,serialized);reviewSavedBaseline=serialized;$('reviewStatus').textContent='Natija shu brauzerda saqlandi.';
    }else if(action==='load'){
      if(reviewEntries.length&&!window.confirm('Joriy saqlanmagan mashq natijasi o‘rniga shu testning avvalgi holatini ochasizmi?'))return;
      const raw=localStorage.getItem(storeKey);
      if(!raw){$('reviewStatus').textContent='Aynan shu test uchun saqlangan natija topilmadi.';return}
      if(raw.length>20000)throw Error('Saqlangan natija noto‘g‘ri.');
      const value=JSON.parse(raw);
      if(value.key!==key||!validReviewRecord(value,target))throw Error('Saqlangan natija mos emas.');
      reviewEntries=value.entries;reviewSavedBaseline=raw;$('reviewStatus').textContent='Avvalgi mashq jadvali tiklandi. Vaqti kelgan savollarni oching.';
    }else if(action==='clear'){
      if(!window.confirm('Shu testning saqlangan mashq jadvali o‘chirilsinmi?'))return;
      localStorage.removeItem(storeKey);reviewEntries=[];reviewSavedBaseline=null;$('reviewStatus').textContent='Saqlangan va joriy takrorlash jadvali o‘chirildi.';
    }else if(action==='export'){
      if(!reviewEntries.length)return;
      saveOutput(JSON.stringify({version:1,key,entries:reviewEntries},null,2),'application/json;charset=utf-8','dono-mashq-natijasi.json');$('reviewStatus').textContent='Mashq natijasi JSON fayli tayyor.';
    }
  }catch(e){if(current())$('reviewStatus').textContent=e.message?.startsWith('20 ta test')?e.message:'Natija saqlanmadi yoki olinmadi. Brauzer xotirasi va aynan bir xil testni tekshiring. Joriy mashq o‘zgarmagan.'}
  finally{if(current()){reviewBusy=false;paintReview()}}
}
$('saveReview').onclick=()=>reviewAction('save');
$('loadReview').onclick=()=>reviewAction('load');
$('exportReview').onclick=()=>reviewAction('export');
$('clearReview').onclick=()=>reviewAction('clear');
$('clearAllReview').onclick=()=>{
  if(reviewBusy||!window.confirm('Bu brauzerdagi DONO Quiz saqlangan barcha mashq jadvallari o‘chirilsinmi?'))return;
  try{const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(REVIEW_PREFIX))keys.push(k)}for(const k of keys)localStorage.removeItem(k);resetReview();$('reviewStatus').textContent='Saqlangan barcha mashq jadvallari o‘chirildi.'}catch{$('reviewStatus').textContent='O‘chirish tasdiqlanmadi.'}
};
$('dueReview').onclick=()=>{
  if(reviewBusy)return;
  const due=dueReviewQuestions(fullQuiz,reviewEntries);
  if(due.length)renderPracticeRound(due);
};
function closeTeacher() {
  $('teacherEditor').hidden = true;
  $('editTeacher').setAttribute('aria-expanded', 'false');
  $('teacherQuestions').replaceChildren();
  $('teacherStatus').textContent = '';
  teacherFields = [];
}
function updatePracticeProgress() {
  $('practiceProgress').textContent = fullQuiz.length
    ? 'O‘zlashtirildi: ' + masteredIds.length + ' / ' + fullQuiz.length + '. Tekshirilgan urinishlar: ' + roundCount + '.'
    : '';
}
function resetPractice() {
  masteredIds = []; roundCount = 0; retryQuestions = null; roundGraded = false;
  $('retryMistakes').hidden = true;
  updatePracticeProgress();
}
function clearPrint() {
  if (document.body) document.body.classList.remove('dono-printing');
  $('printText').textContent = '';
}
if (typeof window !== 'undefined') window.addEventListener('afterprint', clearPrint);

function resetQuiz() {
  quiz = []; fullQuiz = [];
  resetPractice(); resetReview(); closeTeacher(); clearPrint();
  answerInputs = []; submitAnswer = null;
  $('quiz').hidden = true;
  $('answers').replaceChildren();
  $('result').textContent = '';
  $('wordExportStatus').textContent='';
}
function changeSource() {
  sourceRevision++;
  pages = null;
  resetQuiz();
  resetCards();
  resetGlossary();
  $('makeGlossary').disabled=false;
  $('generate').disabled = false;
  $('makeCards').disabled = false;
}
const standalone = location.protocol === 'file:';
const bundled = document.documentElement.dataset.standalone === 'yes';
if(!bundled && !standalone) { $('studyTools').href='../tools/study/index.html'; $('convertTools').href='../tools/conversion/index.html'; }
if(standalone){
  $('file').accept='.txt,text/plain'; $('fileLabel').textContent='TXT fayl'; $('standaloneNotice').hidden=false; $('wordExportControls').hidden=true;
} else {
  $('examplePdf').hidden=false; $('exampleDocx').hidden=false; $('wordExportControls').hidden=false;
}
const example = 'Temirbeton konstruksiya beton va armaturadan tashkil topadi. Beton siqilish kuchlarini yaxshi qabul qiladi. Poydevor inshoot yuklarini gruntga uzatadi. Armatura cho‘zilish kuchlarini qabul qiladi. Ko‘prik tayanchlari oraliq konstruksiyasidan keladigan yuklarni qabul qiladi. Suv o‘tkazgich inshooti yo‘l ko‘tarmasi ostidan suv o‘tkazadi.';
$('example').onclick = () => { changeSource(); $('file').value = ''; $('lesson').value = example; $('status').textContent = 'Namuna yuklandi.'; };
$('lesson').addEventListener('input', () => { changeSource(); $('file').value = ''; $('status').textContent = 'Matn o‘zgardi. Yangi test yoki kartochka tuzing.'; });
let pdfModulePromise, conversionModulePromise;
function browserConversionModule(){
  if(!conversionModulePromise){
    conversionModulePromise=import(conversionCoreUrl(import.meta.url)).catch(error=>{conversionModulePromise=null;throw error;});
  }
  return conversionModulePromise;
}
function browserPdfModule(){
  if(!pdfModulePromise){
    const urls=pdfModuleUrls(import.meta.url);
    pdfModulePromise=import(urls.module).then(pdfjs=>{ pdfjs.GlobalWorkerOptions.workerSrc=urls.worker; return pdfjs; }).catch(error=>{pdfModulePromise=null;throw error;});
  }
  return pdfModulePromise;
}
async function readLesson(kind, read, size=0) {
  changeSource();
  const revision = sourceRevision;
  $('lesson').value = '';
  $('generate').disabled = true; $('makeCards').disabled = true; $('makeGlossary').disabled=true;
  $('status').textContent = 'Fayl o‘qilmoqda…';
  const current=()=>revision===sourceRevision;
  try {
    if(kind==='pdf'){
      if(standalone) throw new Error('Bir faylli versiyada PDF import qo‘llanmaydi. TXT yoki matn kiriting.');
      if(size > 60*1024*1024) throw new Error('PDF 60 MiB dan kichik bo‘lishi kerak.');
      const pdfjs=await browserPdfModule();
      if(!current())return;
      const bytes=await read();
      if(!current())return;
      const result=await extractPdfPages(pdfjs,bytes,{onProgress:p=>{
        if(!current())throw new Error('Superseded');
        $('status').textContent='PDF: '+p.page+' / '+p.total+' sahifa';
      }});
      if(!current())return;
      pages=result.pages; $('lesson').value=pages.map(p=>p.text).join('\n\n');
      $('status').textContent=pages.length?pages.length+' sahifa o‘qildi. '+(result.skippedTextless?result.skippedTextless+' sahifada matn yo‘q. ':'')+(result.truncated?'Limitgacha o‘qildi.':''):'Matn topilmadi. Skan PDF uchun avval OCR kerak.';
    } else if(kind==='docx'){
      if(standalone) throw new Error('Bir faylli versiyada DOCX import qo‘llanmaydi. TXT yoki matn kiriting.');
      if(size>30*1024*1024)throw new Error('DOCX 30 MiB dan kichik bo‘lishi kerak.');
      const converter=await browserConversionModule();
      if(!current())return;
      const bytes=await read();
      if(!current())return;
      const content=await converter.extractDocxText(bytes);
      if(!current())return;
      pages=null; $('lesson').value=content;
      $('status').textContent='DOCX asosiy matni yuklandi. Asl sahifa maketi, rasmlar va sahifa raqamlari olinmaydi.';
    } else if(kind==='txt'){
      if(size>1_000_000)throw new Error('TXT fayl juda katta.');
      const content=await read();if(!current())return;
      pages=null; $('lesson').value=content;$('status').textContent='Matn yuklandi.';
    } else throw new Error('Faqat TXT, PDF yoki DOCX fayl tanlang.');
  } catch(e) {
    if(!current())return; pages=null;
    const m=String(e.message||'');
    const safe=/^(PDF|DOCX|TXT|Bir faylli|Faqat TXT|Matn |Bu oddiy|Bu brauzer|Murakkab|Shifrlangan|ZIP|XML)/.test(m);
    $('status').textContent=e.name==='PasswordException'?'PDF parol bilan himoyalangan. Ochiq nusxadan foydalaning.':safe?m.slice(0,220):'Fayl o‘qilmadi. Format va brauzerni tekshiring yoki matn kiriting.';
  } finally{
    if(current()){ $('generate').disabled=false; $('makeCards').disabled=false; $('makeGlossary').disabled=false; $('file').value=''; }
  }
}
$('file').addEventListener('change', async()=>{
  const file=$('file').files[0]; if(!file)return;
  const ext=file.name.toLowerCase().split('.').pop();
  return readLesson(ext, ['pdf','docx'].includes(ext)?async()=>new Uint8Array(await file.arrayBuffer()):()=>file.text(),file.size);
});
$('examplePdf').onclick=()=>{ if(!standalone){$('file').value='';return readLesson('pdf',()=>examplePdfBytes());} };
$('exampleDocx').onclick=()=>{ if(!standalone){$('file').value='';return readLesson('docx',async()=>(await browserConversionModule()).createDocx(example));} };
function renderPracticeRound(questions) {
  quiz = questions;
  retryQuestions = null; roundGraded = false; answerInputs = []; submitAnswer = null;
  $('retryMistakes').hidden = true;
  $('quiz').hidden = !quiz.length; $('answers').replaceChildren(); $('result').textContent = '';
  for (const [index, q] of quiz.entries()) {
    const field = document.createElement('fieldset'), legend = document.createElement('legend');
    legend.textContent = (index + 1) + '. ' + q.question + (q.source.page ? ' (' + q.source.page + '-sahifa)' : '');
    field.append(legend);
    q.choices.forEach((choice, i) => {
      const label = document.createElement('label'), radio = document.createElement('input');
      radio.type = 'radio'; radio.name = 'q' + q.id; radio.value = String(i);
      answerInputs.push(radio); label.append(radio, document.createTextNode(choice)); field.append(label);
    });
    const feedback = document.createElement('p'); feedback.dataset.feedback = String(q.id); field.append(feedback); $('answers').append(field);
  }
  if (quiz.length) {
    submitAnswer = document.createElement('button'); submitAnswer.type = 'submit'; submitAnswer.textContent = 'Javoblarni tekshirish'; $('answers').append(submitAnswer);
  }
  updatePracticeProgress(); paintReview();
}
$('generate').onclick = () => {
  resetQuiz();
  try {
    fullQuiz = generateQuiz(pages || $('lesson').value, { count: Number($('count').value), mode: $('mode').value, seed: $('repeatableQuiz').checked?42:undefined });
    $('status').textContent = fullQuiz.length ? fullQuiz.length + ' ta savol tayyor.' : 'Matn yoki turli so‘zlar yetarli emas. Yana bir necha gap kiriting.';
    renderPracticeRound(fullQuiz);
  } catch (e) { $('status').textContent = e.message; $('quiz').hidden = true; }
};
$('answers').onsubmit = event => {
  event.preventDefault();
  if (!quiz.length || roundGraded || reviewBusy) return;
  const data = new FormData(event.currentTarget);
  const round = gradePracticeRound(quiz, quiz.map(q => data.has('q'+q.id) ? Number(data.get('q'+q.id)) : null), masteredIds);
  masteredIds = round.masteredIds; retryQuestions = round.remaining; roundCount++; roundGraded = true;
  const grade = round.grade;
  reviewEntries=updateReviewEntries(reviewEntries,grade);paintReview();
  $('result').textContent = 'Natija: ' + grade.score + ' / ' + grade.total + ' (' + grade.percentage + '%)' +
    (retryQuestions.length ? '. Qayta mashq qilish: ' + retryQuestions.length + ' ta.' : masteredIds.length === fullQuiz.length ? '. Hammasi o‘zlashtirildi!' : '');
  grade.items.forEach((item,i) => {
    const node = $('answers').querySelector('[data-feedback="'+quiz[i].id+'"]');
    node.className=item.correct?'correct':'incorrect';
    node.textContent=(item.correct?'To‘g‘ri! ':'To‘g‘ri javob: '+item.answer+'. ')+(quiz[i].edited?'O‘qituvchi tahriri. Asl manba: ':'Manba: ')+item.source.text;
  });
  for (const radio of answerInputs) radio.disabled = true;
  if (submitAnswer) submitAnswer.disabled = true;
  $('retryMistakes').hidden = !retryQuestions.length;
  updatePracticeProgress();
};
$('retryMistakes').onclick = () => {
  if (roundGraded && retryQuestions?.length) renderPracticeRound(retryQuestions);
};
$('restartPractice').onclick = () => {
  if (!fullQuiz.length) return;
  resetPractice(); renderPracticeRound(fullQuiz);
};
$('editTeacher').onclick = () => {
  if (!$('teacherEditor').hidden) { closeTeacher(); return; }
  if (!fullQuiz.length) return;
  closeTeacher();
  $('teacherEditor').hidden = false; $('editTeacher').setAttribute('aria-expanded','true');
  for (const [index, q] of fullQuiz.entries()) {
    const field = document.createElement('fieldset'), legend = document.createElement('legend');
    legend.textContent = (index + 1) + '-savol'; field.append(legend);
    const questionLabel = document.createElement('label'), question = document.createElement('textarea');
    questionLabel.textContent = 'Savol matni'; question.value = q.question; question.maxLength = 500; question.rows = 2; question.required = true;
    questionLabel.append(question); field.append(questionLabel);
    const options = [];
    q.choices.forEach((choice, i) => {
      const row = document.createElement('div'); row.className = 'teacher-option';
      const answerLabel = document.createElement('label'), answer = document.createElement('input');
      answerLabel.textContent = String.fromCharCode(65 + i) + ') variant'; answer.type = 'text'; answer.value = choice; answer.maxLength = 350; answer.required = true;
      answerLabel.append(answer);
      const correctLabel = document.createElement('label'), correct = document.createElement('input');
      correct.type = 'radio'; correct.name = 'teacher-answer-'+q.id; correct.value = String(i); correct.checked = i === q.answerIndex;
      correctLabel.append(correct, document.createTextNode('To‘g‘ri')); row.append(answerLabel, correctLabel); field.append(row);
      options.push({answer, correct});
    });
    const source = document.createElement('p'); source.className = 'sub';
    source.textContent = 'Asl manba'+(q.source.page?' ('+q.source.page+'-sahifa)':'')+': '+q.source.text; field.append(source);
    $('teacherQuestions').append(field);
    teacherFields.push({id:q.id, question, options});
  }
};
$('teacherForm').onsubmit = event => {
  event.preventDefault();
  if (!fullQuiz.length || !teacherFields.length) return;
  try {
    const drafts = teacherFields.map(f => ({id:f.id, question:f.question.value, choices:f.options.map(o=>o.answer.value), answerIndex:f.options.findIndex(o=>o.correct.checked)}));
    fullQuiz = editQuizQuestions(fullQuiz, drafts);
    resetPractice(); resetReview(); renderPracticeRound(fullQuiz); closeTeacher();
    $('status').textContent = 'O‘qituvchi tahriri saqlandi. Yangi mashq boshlandi.';
    $('result').textContent = 'Tahrirlar saqlandi. Yangi testni yeching.';
  } catch(error) { $('teacherStatus').textContent = error.message; }
};
$('cancelTeacher').onclick = closeTeacher;
function printQuiz(answerKey) {
  if (!fullQuiz.length) return;
  $('printText').textContent = formatQuizPrint(fullQuiz,{answerKey});
  document.body.classList.add('dono-printing');
  try { window.print(); } catch (error) { clearPrint(); $('status').textContent = 'Chop etish ochilmadi: '+error.message; }
}
$('printWorksheet').onclick = () => printQuiz(false);
$('printKey').onclick = () => printQuiz(true);
function saveOutput(text,mime,name){
  if(activeUrl)URL.revokeObjectURL(activeUrl);
  activeUrl=URL.createObjectURL(new Blob([text],{type:mime}));
  const a=document.createElement('a');a.href=activeUrl;a.download=name;a.click();
}
// The full quiz (including teacher edits), not a student's answers/practice
// round, is exported. Ignore a stale export if the source or test changes.
let wordExportBusy=false;
async function exportQuizWord(answerKey){
  if(standalone||!fullQuiz.length||wordExportBusy)return;
  const target=fullQuiz,revision=sourceRevision;
  const current=()=>target===fullQuiz&&revision===sourceRevision;
  const status=$('wordExportStatus');
  wordExportBusy=true;$('wordWorksheet').disabled=true;$('wordKey').disabled=true;
  status.textContent='Word fayli tayyorlanmoqda…';
  try{
    const converter=await browserConversionModule();
    if(!current())return;
    const content=formatQuizPrint(target,{answerKey});
    const bytes=converter.createDocx(content);
    if(!current())return;
    saveOutput(bytes,'application/vnd.openxmlformats-officedocument.wordprocessingml.document',answerKey?'dono-javoblar-kaliti.docx':'dono-test-varagi.docx');
    status.textContent=answerKey?'Alohida javoblar kalitini yuklash boshlandi.':'Javob kalitisiz test varag‘ini yuklash boshlandi.';
  }catch(e){
    if(current())status.textContent='Word faylini yaratib bo‘lmadi. Test varag‘ini chop etish yoki Markdown ishlating.';
  }finally{
    if(!current()&&status.textContent==='Word fayli tayyorlanmoqda…')status.textContent='';
    wordExportBusy=false;$('wordWorksheet').disabled=false;$('wordKey').disabled=false;
  }
}
$('wordWorksheet').onclick=()=>exportQuizWord(false);
$('wordKey').onclick=()=>exportQuizWord(true);
$('download').onclick = () => saveOutput(JSON.stringify(fullQuiz,null,2),'application/json','dono-quiz.json');
$('questions').onclick = () => saveOutput(formatQuizMarkdown(fullQuiz,{includeAnswers:false}),'text/markdown;charset=utf-8','dono-test.md');
$('key').onclick = () => saveOutput(formatQuizMarkdown(fullQuiz),'text/markdown;charset=utf-8','dono-test-javoblar.md');

// A source change discards the old flashcards, just like the old quiz.
function resetCards() {
  cards=[]; cardIndex=0; $('cards').hidden=true; $('cardBack').hidden=true;
  for(const id of ['cardFront','cardAnswer','cardSource','cardProgress','cardKind']) $(id).textContent='';
}
function renderCard() {
  const card=cards[cardIndex]; if(!card) return;
  $('cardProgress').textContent=(cardIndex+1)+' / '+cards.length+' kartochka';
  $('cardKind').textContent=card.kind==='definition'?'Matndagi ta’rifni eslang':'Bo‘sh joydagi so‘zni eslang';
  $('cardFront').textContent=card.front;
  $('cardAnswer').textContent=card.back;
  $('cardSource').textContent='Manba'+(card.source.page?' ('+card.source.page+'-sahifa)':'')+': '+card.source.text;
  $('cardBack').hidden=true;
  $('revealCard').setAttribute('aria-expanded','false');
  $('revealCard').textContent='Javobni ko‘rsatish';
  $('prevCard').disabled=cardIndex===0; $('nextCard').disabled=cardIndex===cards.length-1;
}
$('makeCards').onclick=()=>{
  resetCards();
  try{
    cards=generateFlashcards(pages||$('lesson').value,{count:Number($('count').value)});
    $('status').textContent=cards.length?cards.length+' ta kartochka tayyor.':'Kartochkalar uchun yetarli to‘liq gaplar yo‘q.';
    if(cards.length){ $('cards').hidden=false; renderCard(); }
  } catch(e){ $('status').textContent=e.message; resetCards(); }
};
$('revealCard').onclick=()=>{
  if(!cards.length)return;
  const show=$('cardBack').hidden; $('cardBack').hidden=!show;
  $('revealCard').setAttribute('aria-expanded',String(show));
  $('revealCard').textContent=show?'Javobni yashirish':'Javobni ko‘rsatish';
};
$('prevCard').onclick=()=>{if(cardIndex>0){cardIndex--;renderCard();}};
$('nextCard').onclick=()=>{if(cardIndex<cards.length-1){cardIndex++;renderCard();}};


// Glossary is source-bound and never stored. All user-provided text uses
// textContent; DOCX sources do not invent page numbers.
function resetGlossary(){
  glossary=[];$('glossary').hidden=true;$('glossaryList').replaceChildren();$('glossaryProgress').textContent='';
}
$('makeGlossary').onclick=()=>{
  resetGlossary();
  try{
    glossary=generateGlossary(pages||$('lesson').value,{count:Number($('count').value)});
    $('status').textContent=glossary.length?glossary.length+' ta atama tayyor.':'Atamalar uchun yetarli to‘liq gaplar yo‘q.';
    if(!glossary.length)return;
    $('glossary').hidden=false;
    $('glossaryProgress').textContent=glossary.filter(x=>x.kind==='definition').length+' ta aniq ta’rif, '+glossary.filter(x=>x.kind==='context').length+' ta kontekstli so‘z.';
    for(const row of glossary){
      const item=document.createElement('div'),title=document.createElement('dt'),details=document.createElement('dd'),kind=document.createElement('p'),source=document.createElement('p');
      item.className='glossary-row';title.textContent=row.term;
      kind.textContent=row.kind==='definition'?'Matndagi ta’rif: '+row.definition:'Matnda uchragan so‘z (ta’rif emas) · '+row.sentenceCount+' xil gapda';
      source.className='sub';source.textContent='Manba'+(row.source.page?' ('+row.source.page+'-sahifa)':'')+': '+row.source.text;
      details.append(kind,source);item.append(title,details);$('glossaryList').append(item);
    }
  }catch(e){$('status').textContent=e.message;resetGlossary();}
};
$('downloadGlossary').onclick=()=>{if(glossary.length)saveOutput(formatGlossaryText(glossary),'text/plain;charset=utf-8','dono-atamalar.txt');};
