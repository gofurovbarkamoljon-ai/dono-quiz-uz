# Matndan hujjat va slaydlar

DONO Quiz Uz'ning mustaqil, bepul va mahalliy ta'lim vositasi.

- Ishga tushirish: ochiq saytning `tools/study/index.html` manzili yoki ushbu papkaning to'rtta dastur faylini (index.html, study.css, core.js, app.js) yuklab, index.html'ni ochish.
- Mavzu, xohishga ko'ra tayyorlagan shaxs va manba ma'lumotlarini kiriting. 150 000 belgigacha matn yoki 600 KB gacha TXT fayl. Taqdimotda 1–12 mazmun slaydi va muqova.
- Taqdimot oddiy editable PPTX, referat/mustaqil ish/dars rejasi oddiy editable DOCX; barcha turlarda HTML va TXT fayllari. HTML fayli mustaqil ishlaydi, slayd havolalari va chop etish uslubi bor; brauzerda chop etib PDF saqlash mumkin.
- Referat va mustaqil ish andozasi: kirish, asosiy qismlar, tahlil vazifalari, xulosa, manbalar. Dars rejasi: maqsad, 45 daqiqalik taklif etilgan vaqt taqsimoti va tahrirlanadigan bo'limlar.
- Manba parchalari kiritilgan matnning aynan ketma-ket qismidan olinadi; uzoq gap bo'lsa 320 belgigacha qisqartiriladi. Manba nomi/bibliografiyasi foydalanuvchi tomonidan kiritiladi yoki to'ldirilmagan deb belgilanadi. Sarlavha va asosiy matnni tahrirlang, yangi bo'lim qo'shing, tartiblang. Bu generativ AI, tayyor ilmiy ish yoki fakt tekshiruvchi emas.

## Sinov va cheklovlar

`node --test tools/study/study.test.mjs tools/study/ui.test.mjs`: manba aniqligi, chegaralar, xavfsiz HTML/XML matn, DOCX/PPTX ZIP tarkibi va UI (brauzer-ekvivalent DOM mock), faylni bekor qilish holatlari. Mustaqil Python yoxud Office kutubxonalari bilan sintetik eksportlarni ochish ham tavsiya qilinadi. XML va ZIP struktura tekshiruvi Microsoft Office/LibreOffice'da to'liq vizual render tasdig'i emas. Oddiy maket, murakkab jadval, rasm, diagramma, animatsiya, skan PDF/OCR yoki PDF↔Word sahifa maketini o'zgartirmasdan konvertatsiya bu sahifada yo'q. HTML va TXT muqobil formatlar.

Hech qanday serverga matn yoki fayl yuborilmaydi, AI API, cookie, localStorage yoki akkaunt ishlatilmaydi. Sahifa ichidagi qoralamani saqlab qolish uchun eksport qiling.

## PDF va DOCX import (0.8.0)

Sayt yoki mahalliy serverda TXT, matn qatlamli PDF yoki DOCX fayl tanlang; yordamchi modullar aynan shu saytdan yuklanadi. PDF/DOCX 30 MiB, PDF 200 sahifagacha. Ajratilgan matnni tekshiring. PDF manba parchalarida sahifa raqami barcha eksportlarda ko‘rsatiladi; manba matnini qo‘lda o‘zgartirish eski sahifa mosligini bekor qiladi. DOCX asosiy matni olinadi, maket, rasmlar, murakkab jadvallar va sahifa raqamlari saqlanmaydi. Skaner uchun OCR kerak. Sintetik matn/PDF/Word namunalari orqali fayl yuklamasdan sinash mumkin. Hech bir hujjat serverga yuborilmaydi.
