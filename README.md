# DONO Quiz Uz

**Mahalliy ishlaydigan o‘zbekcha dars testi generatori.** Matn, matnli PDF yoki Word (DOCX) fayldan manbaga asoslangan testlar va o‘quv kartochkalari tuzing, javoblarni tekshiring va natijani eksport qiling.

DONO Quiz Uz is an open-source, privacy-first toolkit for creating practice questions from Uzbek lesson material. It is a standalone learning component derived from the DONO AI quiz workflow; the hosted DONO AI application, user accounts, financial data and private server configuration are **not** part of this repository.

## Ochiq veb-dastur / Live web app

**[DONO Quiz Uz’ni brauzerda ishlatish](https://gofurovbarkamoljon-ai.github.io/dono-quiz-uz/)**. Hisob yoki o‘rnatish shart emas; matn, TXT, matn qatlamli PDF yoki DOCX fayldan test tuzish qurilmada bajariladi. PDF va DOCX importini **Namunaviy PDF** va **Namunaviy Word** bilan ham sinab ko‘ring. Feedback: [GitHub Issues](https://github.com/gofurovbarkamoljon-ai/dono-quiz-uz/issues).

## Tezkor oflayn demo / One-file demo

**[Oflayn HTML faylini ochish yoki yuklab olish](demo/standalone.html)**. Faylni yuklab olib brauzeringizda oching: Node.js, hisob va internet kerak emas. Yuklab olingan bir faylli HTML internet bo‘lmasa TXT va bevosita matn bilan ishlaydi. PDF va DOCX uchun onlayn sayt yoki mahalliy to‘liq demo ishlatiladi: PDF.js yordamchi fayllari saytning o‘zidan yuklanadi.

## Imkoniyatlar / Features

- O‘zbek lotin va kirill yozuvi, apostrof variantlari va Unicode matn; boshqa tillardagi matn ham ishlashi mumkin.
- Bo‘sh joyni to‘ldirish (cloze) va manbaga mos fikrni tanlash (concept).
- Har bir javobning asl gapini va PDF sahifa raqamini ko‘rsatadi.
- O‘quv kartochkalari: matndagi tire bilan ajratilgan ta’riflar va bo‘sh joyli gaplar; javobni oching, manbasini tekshiring, oldingi/keyingi kartochkaga o‘ting. Hech qanday o‘quvchi ma’lumoti saqlanmaydi.
- Matn qatlamli PDF va DOCX fayllarni bevosita brauzerda o‘qish; fayllar serverga yuborilmaydi. DOCX 30 MiB gacha; asosiy matn olinadi, asl maket/rasm va sahifa raqamlari olinmaydi.
- Takrorlanuvchi testlar uchun seed, avtomatik baholash, JSON va Markdown eksport (javobsiz test varag‘i, alohida javoblar va manbalar).
- Oraliqli takrorlash: xato savollar bugun; ketma-ket to‘g‘ri javoblar 1, 3, 7, 14 va 30 kundan keyin (muddatdan oldin qayta yechish intervalni oshirmaydi). **Bir xil test** bilan aynan o‘sha matn/tur/son va test savollarini qayta yaratib, ixtiyoriy saqlangan jadvalni tiklang. Savollar, javoblar yoki ularning manba parchalari o‘zgarsa, boshqa test hisoblanadi.
- Mashq jadvali faqat aniq “Shu test natijasini qurilmada saqlash” tanlanganda browser localStorage’da saqlanadi; SHA-256 test belgisi, savol raqami, urinish soni, takrorlash sanasi (eng ko‘pi 20 test), savol matni yoki ism yo‘q. Alohida JSON eksport, bitta test yoki barcha jadvalni o‘chirish mumkin. Saqlash odatda o‘chiq, boshqa qurilmaga sinxronlash va JSON import yo‘q. Umumiy qurilmada saqlamang; hashing shifrlash emas.
- AI API kaliti, hisob, serverdagi foydalanuvchi ma’lumotlari bazasi yoki sun’iy intellekt xizmati talab qilinmaydi.

This is a rule-based study tool, not a generative LLM. Questions and answers are drawn from the supplied text. Teachers and students should review each question before using it for an assessment.

## Ishga tushirish / Quick start (Node.js 20+)

```bash
npm install
npm test
npm run demo
```

Brauzerda terminal ko‘rsatgan mahalliy manzilni oching. Matn kiriting yoki PDF/TXT/DOCX fayl tanlang, testni yeching. Brauzer uchun PDF.js fayllari repositoryda mavjud; CLI orqali PDF import uchun ixtiyoriy pdfjs-dist paketini o‘rnating. Birinchi URL avtomatik ravishda to‘liq demoga yo‘naltiradi. Keyin matn, matnli PDF va DOCX bilan ishlash uchun internet yoki API talab qilinmaydi.

### CLI

Text-only mode runs without installing optional dependencies:

```bash
node bin/dono-quiz.mjs examples/temirbeton.txt --count 5 --seed 42
```

PDF (requires the optional `pdfjs-dist` dependency):

```bash
node bin/dono-quiz.mjs dars.pdf --count 10 --mode concept --seed 42
node bin/dono-quiz.mjs examples/temirbeton.txt --format questions > test.md
node bin/dono-quiz.mjs examples/temirbeton.txt --seed 42 --format markdown > javoblar.md
```

### JavaScript API

```js
import { generateQuiz, gradeQuiz } from './src/quiz.mjs';

const questions = generateQuiz([
  { page: 1, text: 'Temirbeton konstruksiya beton va armaturadan tashkil topadi. Poydevor inshoot yuklarini gruntga uzatadi. Beton siqilish kuchlarini yaxshi qabul qiladi.' }
], { count: 3, seed: 42 });

console.log(questions);
console.log(gradeQuiz(questions, [0, 2, 1]));
```

Each question includes the candidate choices, zero-based correct answer index, exact source sentence and optional PDF page. `gradeQuiz` accepts zero-based choice indexes. The generator returns fewer questions than requested if there is insufficient material.

## O‘quv kartochkalari / Flashcards

Dars matnini kiriting, TXT, matn qatlamli PDF yoki DOCX tanlang, savol/kartochka sonini belgilang va **Kartochkalar tuzish** tugmasini bosing. Ta’rif yoki gapdagi so‘zni yoddan eslang, so‘ng javobni ko‘rsating. Kartochkalar manba matnidan olinadi; avtomatik fakt tekshirish yoki generativ AI emas. PDF’dan ajratilgan savol va kartochkalarda manba sahifa raqami ham saqlanadi. Yangi matn kiritilsa eski kartochkalar tozalanadi.

## Atamalar lug‘ati / Source glossary

**Atamalar lug‘ati** tugmasi matndagi tire bilan ajratilgan ta’riflarni asl shaklda ko‘rsatadi. Qo‘shimcha so‘zlar takrorlanishiga ko‘ra tanlanadi va manbadagi asl gap bilan beriladi, ular tayyor ta’rif emas. Lug‘at oddiy yordamchi fe’llarni ajratib tashlaydi, manbadagi haqiqiy ta’riflarni o‘zgartirmaydi. PDF sahifalari ko‘rsatiladi; DOCX va oddiy matnga sahifa raqami o‘ylab topilmaydi. TXT shaklida yuklab olish mumkin. Manbani almashtirsangiz lug‘at tozalanadi.

## Mashq va o‘qituvchi vositalari / Practice and teacher tools

- Testni yechgach, xato va javobsiz savollarni qayta mashq qiling. O‘zlashtirilgan savollar soni va urinishlar faqat joriy sahifa xotirasida turadi; sahifa yangilanganda natija saqlanmaydi.
- O‘qituvchi test savol va variantlarini tahrirlashi, bitta to‘g‘ri javob belgilashi mumkin. Asl manba o‘zgarmaydi; tahrir o‘qituvchi tomonidan tekshirilishi kerak. Saqlash mashq natijalarini qayta boshlaydi.
- Test varag‘i hamda javoblar kalitini alohida chop eting (brauzerning Print/PDF funksiyasi). Eksport to‘liq test uchun, o‘quvchi javoblari eksport qilinmaydi. Onlayn yoki mahalliy to‘liq versiyada **Test varag‘i (Word)** va **Javoblar kaliti (Word)** tugmalari orqali ikkita alohida tahrirlanadigan DOCX fayl yuklanadi. Bitta HTML oflayn nusxada chop etish/Markdown ishlaydi.

## Hujjatlar va slaydlar / Study documents

**[Slayd, referat, mustaqil ish va dars rejasi](https://gofurovbarkamoljon-ai.github.io/dono-quiz-uz/tools/study/index.html)**. Kiritilgan matn, TXT, matn qatlamli PDF yoki DOCX faylidan qoralama va aniq manba parchalari yaratiladi. PDF sahifa raqamlari eksportda saqlanadi; manba matni qo‘lda o‘zgartirilsa eski raqamlar bekor qilinadi. PDF/DOCX 30 MiB gacha, PDF 200 sahifagacha; OCR va asl DOCX maketi tiklanmaydi. Slaydlar PowerPoint (PPTX); referat, mustaqil ish va dars rejasi Word (DOCX) sifatida tahrirlanadi. HTML va TXT variantlari ham mavjud. Bu shablonlar generativ AI yoki internet tadqiqoti emas: manbalarni, tahlil va xulosalarni foydalanuvchi tekshiradi va to‘ldiradi. Ma’lumotlar qurilmada qoladi; yuklab olinmasa saqlanmaydi.

## PDF ↔ Word konvertori / Text conversion

**[PDF va Word matn konvertori](https://gofurovbarkamoljon-ai.github.io/dono-quiz-uz/tools/conversion/index.html)**. Matn qatlamli PDF’dan tahrirlanadigan DOCX, DOCX asosiy matnidan rasmli A4 PDF yoki brauzerning chop etish funksiyasi orqali matnli PDF. Fayl serverga yuborilmaydi, asl nusxa o‘zgarmaydi; PDF.js shu saytning o‘zida xizmat qiladi (Apache-2.0).

Bu matn konvertori: OCR, asl maket, rasm, formula va jadval tuzilishini tiklamaydi. Yuklanadigan rasmli PDF matni belgilanmaydi/qidirilmaydi. 30 MiB, 200 PDF sahifa, 150 000 belgi, raster PDF 60 sahifagacha. Tafsilot: [konvertor qo‘llanmasi](tools/conversion/README.md).

## Cheklovlar / Limitations

- The tool reads PDFs with an embedded text layer, not scanned images. Use OCR separately for scanned PDFs. Password-protected PDFs are not bypassed.
- Source punctuation and multi-column PDF reading order can affect question quality.
- Concept questions test correspondence to the lesson text, not deeper reasoning. Distractors are selected from source vocabulary; exact alternative statements and ambiguous one-word blanks are filtered. Semantic ambiguity still requires teacher review.
- Max input: 150,000 characters, 400 pages or 60 MiB PDF, 50 requested questions.
- The project does not send a user's text, PDFs or DOCX documents to external services. Do not share confidential teaching material or private test results in public issues.

## Loyiha yo‘l xaritasi / Roadmap

- Improve Uzbek morphology and distractor relevance.
- Add practice repetition for missed cards, teacher editing, lesson planning, and reliable local document tools in stages.
- Add easier teacher review and export to common learning formats.
- Test more public-domain and openly licensed Uzbek texts.
- Improve accessibility and gather voluntary feedback from educators.

The project is an early-stage module. It has no claimed adoption metrics yet. See [version history](CHANGELOG.md) and the [verification report](docs/verification.md) for actual changes and tests. The GitHub test workflow is intended to keep regressions visible; all test results should be read from actual test runs.

## O‘qituvchi uchun / For teachers

[O‘qituvchilar uchun amaliy qo‘llanma](docs/teacher-guide.md) testni tekshirish, tarqatish va fikr-mulohaza yuborishni tushuntiradi.

## Contributing

Bug reports and improvements are welcome. Please use synthetic, public-domain, or appropriately licensed sample texts. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

DONO Quiz Uz own source code is released under the [MIT License](LICENSE). The bundled PDF.js browser modules and optional CLI dependency are separately licensed under Apache-2.0 by their contributors. No DONO AI production secrets, databases, user records, hosted-service code, or visual assets are included here.
