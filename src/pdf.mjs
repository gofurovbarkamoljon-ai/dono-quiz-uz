/** Adapter for PDF.js 4.x: extracts only embedded text, locally. */
export function pdfText(items) {
  const rows = [];
  let line = '', previous = null;
  for (const item of items) {
    if (typeof item?.str !== 'string') continue;
    const pos = Array.isArray(item.transform) || ArrayBuffer.isView(item.transform) ? item.transform : null;
    if (previous?.pos && pos && Math.abs(pos[5] - previous.pos[5]) > Math.max(2, (item.height || 0) * 0.55) && line) {
      rows.push(line); line = '';
    }
    if (line && !line.endsWith(' ') && !/^[\s,.;:!?]/.test(item.str) && previous?.pos && pos && pos[4] > previous.pos[4] + (previous.width || 0) + 1) line += ' ';
    line += item.str;
    if (item.hasEOL) { rows.push(line); line = ''; }
    previous = { pos, width: item.width };
  }
  if (line) rows.push(line);
  return rows.map(s => s.trim()).filter(s => s && !/^\d{1,4}$/.test(s)).join('\n').replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2').replace(/\s+/g, ' ').trim();
}

/**
 * Inject a PDF.js module and PDF bytes. Browser callers can supply the
 * locally installed library and worker. Encrypted PDFs are not bypassed.
 */
export async function extractPdfPages(pdfjs, bytes, { maxPages = 400, maxChars = 150_000, onProgress = () => {} } = {}) {
  if (!pdfjs || typeof pdfjs.getDocument !== 'function') throw new TypeError('PDF.js module required');
  if (!(bytes instanceof Uint8Array)) throw new TypeError('PDF bytes must be a Uint8Array');
  if (bytes.byteLength > 60 * 1024 * 1024) throw new RangeError('PDF exceeds 60 MiB');
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 400 || !Number.isInteger(maxChars) || maxChars < 1 || maxChars > 150_000) throw new RangeError('Invalid extraction limits');
  const job = pdfjs.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: true });
  const pages = [];
  let total = 0, skippedTextless = 0, truncated = false;
  try {
    const doc = await job.promise;
    for (let i = 1; i <= doc.numPages; i++) {
      if (i > maxPages || total >= maxChars) { truncated = true; break; }
      onProgress({ page: i, total: doc.numPages });
      const page = await doc.getPage(i);
      try {
        let text = pdfText((await page.getTextContent()).items);
        if (!text.trim()) { skippedTextless++; continue; }
        if (total + text.length > maxChars) { text = text.slice(0, maxChars - total); truncated = true; }
        pages.push({ page: i, text });
        total += text.length;
      } finally { page.cleanup?.(); }
    }
    return { pages, skippedTextless, truncated, totalChars: total };
  } finally { await job.destroy(); }
}

/** Node convenience API. Install optional pdfjs-dist before using PDF import. */
export async function readPdf(bytes, options) {
  let pdfjs;
  try { pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs'); }
  catch { throw new Error('PDF support requires pdfjs-dist. Run npm install (or npm install pdfjs-dist@4.10.38).'); }
  return extractPdfPages(pdfjs, bytes, options);
}

/** Locate local document tools on either Pages root or demo route. */
function conversionBaseUrl(appUrl) {
  const url = new URL(appUrl);
  const inDemo = /\/demo\/(?:app\.mjs|index\.html|standalone\.html)?$/.test(url.pathname);
  return new URL('tools/conversion/', new URL(inDemo ? '../' : './', url));
}
export function conversionCoreUrl(appUrl) {
  return new URL('core.mjs', conversionBaseUrl(appUrl)).href;
}
export function pdfModuleUrls(appUrl) {
  const base = conversionBaseUrl(appUrl);
  return {
    module: new URL('vendor/pdf.min.mjs', base).href,
    worker: new URL('vendor/pdf.worker.min.mjs', base).href
  };
}

/** A tiny original two-page PDF example with a real embedded text layer.
 * ASCII-only source ensures that byte offsets remain exact.
 */
export function examplePdfBytes() {
  const page1 = [
    'Temirbeton konstruksiya beton va armaturadan tashkil topadi.',
    'Beton siqilish kuchlarini yaxshi qabul qiladi.',
    "Armatura cho'zilish kuchlarini qabul qiladi.",
    'Poydevor inshoot yuklarini gruntga uzatadi.'
  ];
  const page2 = [
    "Ko'prik tayanchlari oraliq konstruksiyasidan yuklarni qabul qiladi.",
    "Suv o'tkazgich inshooti yo'l ko'tarmasi ostidan suv o'tkazadi.",
    'Aralashma tarkibidagi sement suv bilan qotadi.',
    'Muhandis beton mustahkamligini sinov orqali tekshiradi.'
  ];
  const stream = lines => {
    const s = 'BT /F1 12 Tf 50 760 Td 24 TL ' + lines.map(x => '('+x+') Tj T*').join(' ') + ' ET';
    return '<< /Length '+s.length+' >>\nstream\n'+s+'\nendstream';
  };
  const page = n => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+n+' 0 R >>';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [4 0 R 5 0 R] /Count 2 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    page(6),page(7),stream(page1),stream(page2)
  ];
  let out='%PDF-1.4\n', offsets=[];
  objects.forEach((obj,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});
  const xref=out.length;
  out+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Root 1 0 R /Size '+(objects.length+1)+' >>\nstartxref\n'+xref+'\n%%EOF';
  return new TextEncoder().encode(out);
}
