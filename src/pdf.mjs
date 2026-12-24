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
