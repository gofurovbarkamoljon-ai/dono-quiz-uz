import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPdfPages, pdfText } from '../src/pdf.mjs';
function item(str, y, x = 0, hasEOL = false) { return { str, transform: [1,0,0,1,x,y], width: str.length, height: 10, hasEOL }; }
test('PDF lines, spacing, page numbers and hyphenation', () => {
  assert.equal(pdfText([item('Beton', 100), item('armatura', 100, 20, true), item('23', 90, 0, true)]), 'Beton armatura');
  assert.equal(pdfText([item('kon-', 100, 0, true), item('struksiya', 90, 0, true)]), 'konstruksiya');
});
test('extractor preserves page numbers and cleans up, skips scanned pages', async () => {
  let destroyed = false, clean = 0;
  const pages = [[item('Beton va armatura', 100)], [], [item('Poydevor va grunt', 100)]];
  const pdfjs = { getDocument() { return {
    promise: Promise.resolve({ numPages: pages.length, async getPage(i) { return { async getTextContent() { return { items: pages[i-1] }; }, cleanup() { clean++; } }; } }),
    async destroy() { destroyed = true; }
  }; } };
  const res = await extractPdfPages(pdfjs, new Uint8Array([1]));
  assert.deepEqual(res.pages.map(p => p.page), [1, 3]);
  assert.equal(res.skippedTextless, 1); assert.equal(clean, 3); assert.equal(destroyed, true);
});
test('maximum character bound and cleanup after failure', async () => {
  let destroyed = false;
  const pdfjs = { getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => ({ getTextContent: async () => ({ items: [item('Uzun matn', 10)] }), cleanup() {} }) }), destroy: async () => { destroyed = true; } }) };
  const result = await extractPdfPages(pdfjs, new Uint8Array(), { maxChars: 4 });
  assert.equal(result.pages[0].text, 'Uzun'); assert.equal(result.truncated, true); assert.equal(destroyed, true);
  await assert.rejects(() => extractPdfPages(pdfjs, new Uint8Array(), { maxPages: 401 }), RangeError);
});
