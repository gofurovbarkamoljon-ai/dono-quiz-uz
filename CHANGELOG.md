# Changelog

## 0.12.1 — 2026-12-26

- Acknowledge review-save state only after browser storage confirms the write; retry after a failed write no longer falsely reports another-window conflict.
- Ask for confirmation before overwriting an externally updated or removed review record. No storage format, privacy scope or automatic save changes.

## 0.12.0

- Optional repeatable tests and spaced review schedule; explicit local storage, JSON progress export and per-test/all review reset. No automatic tracking or upload.
- Exact quiz digest prevents wrong-source recovery; immediate retries do not advance future review date.

## 0.11.1 — 2026-12-25

- Improve source-glossary candidate quality with a narrow Latin/Cyrillic auxiliary-verb filter and phrase-aware handling of qabul qiladi. Preserve explicit definitions and source provenance; quiz/card generation is unchanged.

## 0.11.0 — 2026-12-25

- Export the full teacher-editable test worksheet and answer key as two separate browser-local DOCX files.
- Preserve exact sources and PDF page numbers in the answer key; student worksheet does not mark answers, and private student responses are not exported.
- Drop stale exports if source/test changes; keep the offline single-file TXT/print/Markdown workflow.

## 0.10.0 — 2026-12-25

- Source-grounded glossary with verbatim explicit dash definitions and distinct contextual terms (not inferred definitions).
- Preserve exact source sentences and optional PDF page labels, download plain TXT glossary, and reset on source edits/import.

## 0.9.1 — 2026-12-25

- Prevent source-backed alternative answers from being treated as wrong in cloze/concept questions.
- Skip ambiguous one-word blanks in both quizzes and study cards; normalize whitespace and final punctuation for comparisons without changing verbatim source.
- Add regression cases for repeated sentence templates, Latin/Cyrillic and PDF provenance.

## 0.9.0 — 2026-12-25

- Direct local DOCX input on the quiz and flashcard page with a synthetic Word sample.
- Reuse bounded ZIP/XML text extraction, reject unsupported formats and preserve source text without fabricated page numbers.
- Preserve the downloaded one-file TXT-only behavior and PDF provenance; test stale reads and import limits.

## 0.8.0 — 2026-12-25

- Direct local PDF/DOCX import for slides, referat, independent work and lesson plans using existing same-origin modules.
- Preserve exact PDF quote page attribution in PPTX, DOCX, HTML and TXT; invalidate on manual text edits.
- Synthetic PDF and Word examples; format/size limits and stale-read safeguards.

## 0.7.0 — 2026-12-25

- Enable direct local PDF import on the public quiz and flashcard page using existing same-origin PDF.js assets.
- Two-page embedded PDF example, page provenance, stale-load cancellation and format validation.
- Downloaded single HTML remains offline TXT/text-only; no document upload.

## 0.6.0 — 2026-12-25

- Added a local text-only PDF↔Word tool with editable DOCX export and downloadable raster A4 PDF.
- Optional browser print-to-PDF; bounds, XML/ZIP validation and transparent OCR/layout limitations.
- Same-origin unmodified PDF.js vendor assets pinned and licensed; no external file upload or service.

## 0.5.0 — 2026-12-25

- Added local editable slide, referat, independent-study and lesson-plan drafts.
- Actual PPTX/DOCX, standalone HTML and TXT exports with verbatim source snippets.
- Main navigation and demo server routes for new tools; no upload, storage or paid service.

## 0.4.0 — 2026-12-25

- Retry missed/unanswered quiz questions and track session-only mastery.
- Edit questions, choices, correct answers while retaining exact original sources.
- Separate printable student worksheet and teacher answer key; regression tests.

## 0.3.0 — 2026-12-25

- Added source-grounded study flashcards with definition and cloze formats, reveal and navigation.
- Preserve page provenance in the full PDF demo; reset cards on material changes.
- Added regression tests for source fidelity, duplicates, input limits, and UI state.

## 0.2.0 - 2026-12-24

- Fixed a root-path browser demo startup issue; added HTTP route integration tests.
- Added dependency-free single-file offline text demo and teacher/student Markdown exports.
- Improved same-script distractor selection and Uzbek suffix matching.
- Added teacher guide, issue templates, automated test workflow, and reproducible standalone build.

## 0.1.0 - 2026-12-24

- First independent public release of the local Uzbek quiz generator.
- Unicode tokenization, cloze and source-matching modes, page citations, seeded tests and grading.
- Local TXT/PDF import, CLI JSON export and interactive browser demo.
- Unit tests for text, Cyrillic, apostrophe variants, extraction bounds, and PDF page provenance.

## 0.2.1 — 2026-12-24
- Clear old quizzes when lesson material changes; ignore a file read that completes after a newer source is chosen.
- Clarify text-only file selection, improve oversized TXT feedback, and guard malformed HTTP URLs.
- Add a UI-state regression test.
