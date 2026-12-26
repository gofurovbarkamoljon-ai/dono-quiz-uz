/**
 * DONO Quiz Uz. Source-grounded, local multiple-choice quiz generation.
 * No AI service, account, network request, or student data storage is required.
 */
const MAX_TEXT = 150_000;
const TOKEN = /[\p{L}\p{M}]+(?:[‘’ʻʼ'-][\p{L}\p{M}]+)*/gu;
const STOP = new Set(
  ('bilan kerak uchun yoki hamda orqali bo\'ladi bo\'lib hisoblanadi qilib uning bunda qanday bo\'lgan bo\'yicha ular haqida mumkin ushbu kabi tomonidan orqali mazkur esa bo\'lsa barcha ancha juda o\'sha shunda bunda shuning ' +
  'билан керак учун ёки ҳамда орқали бўлади бўлиб ҳисобланади қилиб унинг бунда қандай бўлган бўйича улар ҳақида мумкин ушбу каби томонидан мазкур барча ' +
  'that from this with which their about these those therefore because would should also').split(' ').map(normalize)
);
function normalize(word) {
  return word.normalize('NFC').toLocaleLowerCase('uz').replace(/[‘’ʻʼ]/g, "'");
}
function tokens(text) {
  return Array.from(text.matchAll(TOKEN), m => ({ word: m[0], key: normalize(m[0]), start: m.index, end: m.index + m[0].length }));
}
function wordScript(word) { return /\p{Script=Cyrillic}/u.test(word) ? 'cyrl' : /\p{Script=Latin}/u.test(word) ? 'latn' : 'other'; }
function suffix(word) {
  const k = normalize(word);
  return ['larining','lariga','lardan','larda','larni','ning','lari','lar','dan','ga','da','ni','lik','ning','нинг','лари','лар','дан','га','да','ни','лик'].find(ending => k.length > ending.length + 2 && k.endsWith(ending)) || '';
}
function good(token) {
  return token.word.length >= 4 && token.word.length <= 40 && !STOP.has(token.key);
}
function rngFrom(seed) {
  if (seed === undefined) return Math.random;
  if (!Number.isInteger(seed)) throw new TypeError('seed must be an integer');
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function normalizePages(input) {
  const pages = typeof input === 'string' ? [{ text: input }] : input;
  if (!Array.isArray(pages)) throw new TypeError('Expected text or [{page, text}]');
  if (pages.length > 400) throw new RangeError('At most 400 pages');
  let total = 0;
  return pages.map(p => {
    if (!p || typeof p.text !== 'string') throw new TypeError('Each page must contain text');
    if (p.page !== undefined && (!Number.isInteger(p.page) || p.page < 1)) throw new TypeError('Invalid page number');
    total += p.text.length;
    if (total > MAX_TEXT) throw new RangeError('Text exceeds 150,000 characters');
    return { page: p.page ?? null, text: p.text };
  });
}
// Compare normalized wording only; returned sources remain verbatim.
function sourceSentenceKey(text) {
  return normalize(text).replace(/\s+/gu,' ').trim().replace(/[.!?]+$/u,'').trim();
}
function blankFor(sentence, token) {
  return sentence.slice(0,token.start)+'_____'+sentence.slice(token.end);
}
// A template that occurs with different answers in the supplied material is
// inherently ambiguous. A single-answer question/card must not use that blank.
function sourceCandidates(pages,{indexBlanks=true}={}) {
  const candidates=[],blankAnswers=new Map();
  for(const p of pages){
    for(const raw of p.text.split(/(?<=[.!?])\s+|\n+/u)){
      const text=raw.trim();
      if(text.length<18||text.length>350||/https?:\/\/|www\.|_{3,}|\?$/.test(text))continue;
      const words=tokens(text);if(words.length<4)continue;
      candidates.push({text,page:p.page,words});
      if(!indexBlanks)continue;
      for(const token of words){
        const key=sourceSentenceKey(blankFor(text,token));
        if(!blankAnswers.has(key))blankAnswers.set(key,token.key);
        else{
          const known=blankAnswers.get(key);
          if(known instanceof Set)known.add(token.key);
          else if(known!==token.key)blankAnswers.set(key,new Set([known,token.key]));
        }
      }
    }
  }
  return {candidates,blankAnswers};
}
/**
 * @param {string|Array<{page?:number,text:string}>} input
 * @param {{count?:number,mode?:'cloze'|'concept',seed?:number}} options
 * @returns {Array<{id:number,question:string,choices:string[],answerIndex:number,answer:string,source:{text:string,page:number|null}}>}
 *
 * Concept mode asks which sentence appears in the source. It is NOT an LLM
 * or a factual verifier. Generated quizzes should be reviewed by a teacher.
 */
export function generateQuiz(input, { count = 5, mode = 'cloze', seed } = {}) {
  if (!Number.isInteger(count) || count < 1 || count > 50) throw new RangeError('count must be 1–50');
  if (!['cloze', 'concept'].includes(mode)) throw new TypeError('Unsupported quiz mode');
  const pages = normalizePages(input), random = rngFrom(seed);
  const pool = new Map();
  const {candidates,blankAnswers}=sourceCandidates(pages);
  for (const p of pages) {
    for (const token of tokens(p.text)) if (good(token) && !pool.has(token.key)) pool.set(token.key, token);
  }
  const result = [], usedAnswers = new Set(), seenSentences = new Set(), seenBlanks=new Set();
  for (const s of shuffle(candidates, random)) {
    const sentenceKey = sourceSentenceKey(s.text);
    if (seenSentences.has(sentenceKey)) continue;
    const words = s.words;
    const sentenceKeys = new Set(words.map(t => t.key));
    const counts = new Map();
    for (const token of words) counts.set(token.key, (counts.get(token.key) || 0) + 1);
    const answerCandidates = shuffle(words.filter(t => good(t) && counts.get(t.key) === 1 && !usedAnswers.has(t.key)), random)
      .sort((a, b) => Math.min(b.word.length, 12) - Math.min(a.word.length, 12));
    for (const a of answerCandidates) {
      const blank = blankFor(s.text,a), blankKey=sourceSentenceKey(blank);
      const supported=blankAnswers.get(blankKey);
      if(mode==='cloze'&&(supported!==a.key||seenBlanks.has(blankKey)))continue;
      const replace=w=>s.text.slice(0,a.start)+w.word+s.text.slice(a.end);
      // In either mode, a competing option that appears verbatim in the
      // source is not a fair wrong answer. Filter before ranking/slicing.
      const distractors = shuffle([...pool.values()].filter(w => !sentenceKeys.has(w.key) &&
        wordScript(w.word) === wordScript(a.word) && !(supported instanceof Set && supported.has(w.key))), random)
        .sort((x, y) => { const score = w => (suffix(w.word) === suffix(a.word) ? 0 : 3) + Math.abs(w.word.length - a.word.length); return score(x) - score(y); }).slice(0, 3);
      if(distractors.length<2)continue;
      const answer=mode==='cloze'?a.word:s.text;
      const valid=mode==='cloze'?distractors.map(w=>w.word):distractors.map(replace);
      const choices = shuffle([answer, ...valid], random);
      result.push({
        id: result.length + 1,
        question: mode === 'cloze' ? blank : 'Dars matniga ko‘ra qaysi fikr to‘g‘ri?',
        choices, answerIndex: choices.indexOf(answer), answer,
        source: { text: s.text, page: s.page },
      });
      seenSentences.add(sentenceKey);seenBlanks.add(blankKey);
      usedAnswers.add(a.key);
      break;
    }
    if (result.length === count) break;
  }
  return result;
}
/** Answers are zero-based choice indexes, one per question (null for skipped). */
export function gradeQuiz(quiz, answers) {
  if (!Array.isArray(quiz) || !Array.isArray(answers)) throw new TypeError('Expected quiz and answers arrays');
  const items = quiz.map((q, i) => ({ id: q.id, correct: Number.isInteger(answers[i]) && answers[i] === q.answerIndex, answer: q.answer, source: q.source }));
  const score = items.filter(i => i.correct).length;
  return { score, total: items.length, percentage: items.length ? Math.round(100 * score / items.length) : 0, items };
}

/** Plain Markdown is easy for teachers to print or paste into a document. */
export function formatQuizMarkdown(quiz, { includeAnswers = true } = {}) {
  if (!Array.isArray(quiz)) throw new TypeError('Expected quiz array');
  const safe = v => String(v ?? '').replace(/\r?\n/g, ' ').replace(/[\\`*_{}<>#|]/g, '\\$&');
  const questions = quiz.map((q,i) => [
    '### '+(i+1)+'. '+safe(q.question)+(q.source?.page ? ' (sahifa '+q.source.page+')' : ''),
    ...q.choices.map((choice,j)=>'- '+String.fromCharCode(65+j)+') '+safe(choice))
  ].join('\n')).join('\n\n');
  const answers = quiz.map((q,i)=> (i+1)+'. '+String.fromCharCode(65+q.answerIndex)+') '+safe(q.answer)+(q.edited?' — O‘qituvchi tahriri. Asl manba: ':' — Manba: ')+safe(q.source?.text)).join('\n');
  return '# DONO Quiz Uz — test\n\n'+questions+(includeAnswers?'\n\n## Javoblar va manbalar\n\n'+answers:'')+'\n';
}

function definitionParts(sentence) {
  const def=sentence.match(/^([\p{L}\p{M}][\p{L}\p{M}‘’ʻʼ' -]{1,79})\s+[—–]\s+(.+)$/u);
  if(def&&def[2].trim().length>=8&&tokens(def[1]).length<=8&&tokens(def[2]).length>=3)
    return {term:def[1].trim(),definition:def[2].trim()};
  return null;
}

// A narrow glossary-only filter: common auxiliary verbs are not useful
// candidate terms. Do not change quiz/card generation or explicit definitions.
// Suppress "qabul" only in the auxiliary phrase, not in e.g. "qabul tartibi".
const GLOSSARY_AUX = new Set((
  "qiladi qildilar qilgan qilinadi qilindi qilmoqda qilish beradi beriladi bergan beruvchi bo'lmoqda bo'lganligini bo'lishi etadi etiladi etilgan etuvchi ta'minlaydi " +
  "қилади қилдилар қилган қилинади қилинди қилмоқда қилиш беради берилади берган берувчи бўлмоқда бўлганлигини бўлиши этади этилади этилган этувчи таъминлайди"
).split(' ').map(normalize));
const GLOSSARY_ACCEPT = new Set(['qabul','қабул']);
const GLOSSARY_ACCEPT_VERB = /^(?:qil|қил|et|эт)/u;
/** Source-only glossary. Definitions are copied, never authored.
 * Other words are candidate study terms with exact context, NOT definitions.
 * Frequencies count distinct eligible source sentences, not whole-document word counts.
 */
export function generateGlossary(input,{count=10}={}){
  if(!Number.isInteger(count)||count<1||count>50)throw new RangeError('count must be 1–50');
  const pages=normalizePages(input),{candidates}=sourceCandidates(pages,{indexBlanks:false});
  const definitions=[],seen=new Set(),definedWords=new Set(),words=new Map();
  for(const item of candidates){
    const key=sourceSentenceKey(item.text);
    if(seen.has(key))continue;seen.add(key);
    const source={text:item.text,page:item.page};
    const def=definitionParts(item.text);
    if(def){
      definitions.push({kind:'definition',term:def.term,definition:def.definition,source});
      for(const token of tokens(def.term))definedWords.add(token.key);
    }
    const used=new Set();
    for(let i=0;i<item.words.length;i++){
      const w=item.words[i],next=item.words[i+1];
      const auxiliaryPhrase=GLOSSARY_ACCEPT.has(w.key)&&next&&GLOSSARY_ACCEPT_VERB.test(next.key)&&GLOSSARY_AUX.has(next.key)
        && /^\s+$/u.test(item.text.slice(w.end,next.start));
      if(!good(w)||GLOSSARY_AUX.has(w.key)||auxiliaryPhrase||used.has(w.key))continue;used.add(w.key);
      const prior=words.get(w.key);
      if(prior)prior.sentenceCount++;
      else words.set(w.key,{kind:'context',term:w.word,sentenceCount:1,source});
    }
  }
  const contextual=[...words.entries()].filter(([key])=>!definedWords.has(key)).map(([,row])=>row)
    .sort((a,b)=>b.sentenceCount-a.sentenceCount||Math.min(b.term.length,12)-Math.min(a.term.length,12));
  return [...definitions,...contextual].slice(0,count);
}
export function formatGlossaryText(items){
  if(!Array.isArray(items))throw new TypeError('Expected glossary array');
  return 'DONO Quiz Uz — Atamalar lug‘ati\n\n'+items.map((item,i)=>{
    const page=item.source?.page?' ('+item.source.page+'-sahifa)':'';
    return (i+1)+'. '+item.term+'\n'+(item.kind==='definition'?'Matndagi ta’rif: '+item.definition:'Matndagi so‘z (ta’rif emas) · '+item.sentenceCount+' xil gapda')+'\nManba'+page+': '+item.source.text;
  }).join('\n\n')+'\n';
}

/**
 * Source-backed study cards. Explicit dash definitions are prioritized;
 * other cards hide a distinctive word from the original sentence.
 * No generated definitions, distractors, data persistence, or external service.
 */
export function generateFlashcards(input, { count = 10, seed } = {}) {
  if (!Number.isInteger(count) || count < 1 || count > 50) throw new RangeError('count must be 1–50');
  const pages = normalizePages(input), random = rngFrom(seed);
  const definitions = [], blanks = [], seen = new Set(), seenBlanks=new Set();
  const {candidates,blankAnswers}=sourceCandidates(pages);
  for (const p of candidates) {
      const sentence=p.text,key=sourceSentenceKey(sentence),words=p.words;
      if(seen.has(key))continue;
      seen.add(key);
      const source = { text: sentence, page: p.page };
      const def=definitionParts(sentence);
      if(def){
        definitions.push({kind:'definition',front:def.term,back:def.definition,source});
        continue;
      }
      const counts = new Map();
      for (const token of words) counts.set(token.key, (counts.get(token.key) || 0) + 1);
      const options=shuffle(words.filter(w=>good(w)&&counts.get(w.key)===1&&blankAnswers.get(sourceSentenceKey(blankFor(sentence,w)))===w.key&&!seenBlanks.has(sourceSentenceKey(blankFor(sentence,w)))),random)
        .sort((a,b)=>Math.min(b.word.length,12)-Math.min(a.word.length,12));
      const a=options[0];
      if(a){
        const front=blankFor(sentence,a);
        seenBlanks.add(sourceSentenceKey(front));
        blanks.push({kind:'cloze',front,back:a.word,source});
      }
  }
  return [...shuffle(definitions,random), ...shuffle(blanks,random)].slice(0,count).map((card,i)=>({id:i+1,...card}));
}

/** Grade a single practice round, returning unresolved questions and cumulative mastered IDs.
 * The caller keeps the session in memory; this helper does not store any data.
 */
export function gradePracticeRound(quiz, answers, masteredIds = []) {
  const grade = gradeQuiz(quiz, answers);
  const mastered = new Set(masteredIds);
  const remaining = [];
  grade.items.forEach((item, i) => {
    if (item.correct) mastered.add(item.id);
    else remaining.push(quiz[i]);
  });
  return { grade, remaining, masteredIds: [...mastered] };
}

/** Validate a complete teacher edit atomically; never change the exact original source. */
export function editQuizQuestions(quiz, drafts) {
  if (!Array.isArray(quiz) || !Array.isArray(drafts) || quiz.length !== drafts.length) throw new TypeError('Savollar soni mos kelmadi.');
  return quiz.map((q, i) => {
    const d = drafts[i], fail = message => { throw new RangeError((i + 1) + '-savol: ' + message); };
    if (!d || d.id !== q.id) fail('Savol mos kelmadi.');
    if (typeof d.question !== 'string' || !d.question.trim() || d.question.length > 500) fail('Savol matni 1–500 belgi bo‘lishi kerak.');
    const question = d.question.trim();
    if (!Array.isArray(d.choices) || d.choices.length !== q.choices.length || d.choices.some(c => typeof c !== 'string' || !c.trim() || c.length > 350)) fail('Har bir variant 1–350 belgi bo‘lishi kerak.');
    const choices = d.choices.map(c => c.trim());
    const keys = choices.map(c => normalize(c).replace(/\s+/gu, ' '));
    if (new Set(keys).size !== choices.length) fail('Javob variantlari takrorlanmasligi kerak.');
    if (!Number.isInteger(d.answerIndex) || d.answerIndex < 0 || d.answerIndex >= choices.length) fail('Bitta to‘g‘ri javobni tanlang.');
    const edited = !!q.edited || question !== q.question || d.answerIndex !== q.answerIndex || choices.some((c, j) => c !== q.choices[j]);
    return { ...q, question, choices, answerIndex: d.answerIndex, answer: choices[d.answerIndex], ...(edited ? { edited: true } : {}) };
  });
}

/** Text for an isolated printable worksheet or a separate answer key. */
export function formatQuizPrint(quiz, { answerKey = false } = {}) {
  if (!Array.isArray(quiz)) throw new TypeError('Expected quiz array');
  const letter = index => String.fromCharCode(65 + index);
  if (answerKey) {
    return 'DONO Quiz Uz — Javoblar kaliti\n\n' + quiz.map((q, i) =>
      (i + 1) + '. ' + letter(q.answerIndex) + ') ' + q.answer +
      (q.edited ? ' [O‘qituvchi tahrirlagan]' : '') +
      '\nAsl manba' + (q.source.page ? ' (' + q.source.page + '-sahifa)' : '') + ': ' + q.source.text
    ).join('\n\n') + '\n';
  }
  return 'DONO Quiz Uz — Test varag‘i\nIsm: ____________________  Sana: __________\n\n' +
    quiz.map((q, i) => (i + 1) + '. ' + q.question +
      (q.source.page ? ' (' + q.source.page + '-sahifa)' : '') + '\n' +
      q.choices.map((c, j) => '   ' + letter(j) + ') ' + c).join('\n')).join('\n\n') + '\n';
}

/** Exact quiz identifier for voluntary local review; source text is hashed, not persisted.
 * This is not encryption. On shared devices, use the session-only mode.
 */
export async function reviewQuizKey(quiz, subtle=globalThis.crypto?.subtle) {
  if(!Array.isArray(quiz)||!quiz.length||quiz.length>50||!subtle)throw new Error('Ko‘rib chiqish kaliti mavjud emas.');
  const exact=JSON.stringify(quiz.map(q=>[q.id,q.question,q.choices,q.answerIndex,q.source?.page??null,q.source?.text??'',!!q.edited]));
  const hash=await subtle.digest('SHA-256',new TextEncoder().encode(exact));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
export function validReviewRecord(record,quiz) {
  if(!record||record.version!==1||typeof record.key!=='string'||!/^[a-f0-9]{64}$/.test(record.key)||!Array.isArray(record.entries)||record.entries.length>quiz.length)return false;
  const ids=new Set(quiz.map(q=>q.id)),seen=new Set();
  for(const e of record.entries){
    if(!e||Object.keys(e).sort().join(',')!=='correct,dueAt,id,streak,wrong'||!ids.has(e.id)||seen.has(e.id)||![e.correct,e.wrong].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000)||!Number.isSafeInteger(e.streak)||e.streak<0||e.streak>5||e.streak>e.correct||!Number.isSafeInteger(e.dueAt)||e.dueAt<0||e.dueAt>8640000000000000)return false;
    seen.add(e.id);
  }
  return Object.keys(record).sort().join(',')==='entries,key,version';
}
/** Simple spaced review: incorrect = due now, successive correct = 1,3,7,14,30 days.
 * Counts/streaks are practice signals only, not grades or proof of knowledge.
 */
export function updateReviewEntries(previous,grade,now=Date.now()) {
  if(!Number.isSafeInteger(now)||now<0||now>8640000000000000-30*86400000)throw new TypeError('Invalid review time');
  const result=new Map(previous.map(e=>[e.id,{...e}]));
  for(const item of grade.items) {
    const prior=result.get(item.id)||{id:item.id,correct:0,wrong:0,streak:0,dueAt:0};
    const early=item.correct&&prior.streak>0&&prior.dueAt>now;
    const streak=item.correct?(early?prior.streak:Math.min(prior.streak+1,5)):0;
    result.set(item.id,{id:item.id,correct:Math.min(1000000,prior.correct+(item.correct?1:0)),wrong:Math.min(1000000,prior.wrong+(item.correct?0:1)),streak,dueAt:early?prior.dueAt:now+(streak?[1,3,7,14,30][streak-1]*86400000:0)});
  }
  return [...result.values()].sort((a,b)=>a.id-b.id);
}
export function dueReviewQuestions(quiz,entries,now=Date.now()) {
  const byId=new Map(entries.map(e=>[e.id,e]));
  return quiz.filter(q=>!byId.has(q.id)||byId.get(q.id).dueAt<=now);
}
