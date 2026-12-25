# PDF ↔ Word — local text converter

Open `tools/conversion/index.html` on the public GitHub Pages site
or a local static HTTP server. No installation, account, document upload,
API keys or paid service required. Once the required page/modules are loaded,
all document operations are performed in-browser. The PDF.js worker is served
from the same origin. No third-party CDN is requested.

- **PDF → Word:** extract embedded text with PDF.js, edit the preview,
  download a real Office Open XML `.docx` ZIP containing plain paragraphs.
  Missing-text pages are reported; an entirely scanned/textless PDF is
  rejected and OCR is required.
- **Word → PDF:** read only the main `word/document.xml` part of a DOCX
  package, extract paragraph text including text in table cells, edit the
  preview, then download a real A4 PDF with the text rasterized on each page.
  Unicode is displayed via supported local fonts; these image-based PDF pages
  are not searchable or selectable. Alternatively use the browser print dialog
  to save a selectable-text PDF where supported. No original layout is promised.
- The source document is never modified, and no uploaded bytes are sent to a
  server or persisted in local storage. Export uses a new Blob download.
- Ordinary text-bearing PDFs and standard transitional OOXML DOCX only. No old
  .doc, .docm, OCR, password-protected files, ZIP64/multi-disk archives, faithful
  image/table/layout preservation, header/footer/footnotes/complex formatting.
  Standard-font and optional CMap coverage are limited in the text-only PDF build.

Limits: file 30 MiB, PDF 200 pages, extracted text 150,000 UTF-16 code units,
DOCX main XML 8 MiB, 4,096 ZIP entries, raster PDF 60 pages / 30 MiB.
DOCX ZIP central and local names/sizes, CRC32 and bounded decompression are
checked; DTD/entity XML declarations are rejected. PDF.js eval is disabled.
Only regular local text is rendered; no HTML injection.
Recommended recent Chrome, Edge or Firefox. Browser print mode depends on
browser/device. Physical mobile tests and faithful layout recreation are not
claimed.

## Tests

From repository root: `node --test tools/conversion/conversion.test.mjs`.
This covers actual PDF.js text extraction from a constructed PDF, actual
DEFLATE ZIP entry reading/CRC, generated OOXML, malicious or malformed ZIP/XML
guards, bounded layout and PDF cross-reference integrity.

Additional manual integration verification (2026-12-25):
- python-docx generated an actual compressed DOCX with Uzbek Latin, Cyrillic,
  escaped XML characters, tabs, line breaks and table cells. Extraction using a
  test-only XML DOM parser preserved its plain text. Re-exported DOCX passed
  ZipFile.testzip and reopened in python-docx.
- ReportLab generated an actual Unicode three-page PDF, including one page
  with no embedded text. Vendored PDF.js extracted exact Uzbek/Cyrillic text,
  reported one textless page, and rejected an entirely textless PDF.
  The generated DOCX passed ZIP integrity, reopened in python-docx, and
  LibreOffice Writer independently opened and exported it back to a text PDF.
  pdftotext recovered its original Uzbek/Cyrillic text.
- Native canvas exercised the same raster layout/PDF writer on extracted DOCX
  text. pdfinfo identified A4 PDF 1.4; pdftoppm rendered the generated file
  and its text was visually inspected.
- Real public-site browser upload/download smoke testing is a separate release
  verification step (not performed with these local integration checks).

See vendor/README.md for pinned PDF.js provenance and license.
