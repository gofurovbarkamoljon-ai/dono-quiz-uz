// DONO Quiz Uz — local document conversion, MIT (except vendor/).
// These routines intentionally convert text, not the original page layout.
export const MAX_TEXT = 150_000;
export const MAX_FILE = 30 * 1024 * 1024;
export const MAX_PDF_PAGES = 200;
const MAX_XML = 8 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 4096;
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const te = s => enc.encode(s);
const bytesOf = b => b instanceof Uint8Array ? b : new Uint8Array(b);
const viewOf = b => new DataView(b.buffer, b.byteOffset, b.byteLength);
const sameBytes = (a,b) => a.length === b.length && a.every((x,i) => x === b[i]);
function bytesJoin(parts) {
  const length = parts.reduce((n,p)=>n+p.length,0), out = new Uint8Array(length);
  let at=0; for(const p of parts){out.set(p,at);at+=p.length;}
  return out;
}
const crcTable = Uint32Array.from({length:256},(_,i)=>{
  let c=i;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;
});
export function crc32(bytes) {
  let c=0xffffffff; for(const b of bytes) c=crcTable[(c^b)&255]^(c>>>8);
  return (c^0xffffffff)>>>0;
}
function checkRange(bytes,start,len){
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(len)||start<0||len<0||start+len>bytes.length) throw new Error('ZIP fayl shikastlangan.');
}
function zipRecord(len, setup){const b=new Uint8Array(len);setup(viewOf(b));return b;}
const put16=(v,p,n)=>v.setUint16(p,n,true),put32=(v,p,n)=>v.setUint32(p,n,true);
const get16=(v,p)=>v.getUint16(p,true),get32=(v,p)=>v.getUint32(p,true);

// Minimal standards-compliant stored ZIP. Only used to write our fixed OOXML entries.
export function makeZip(entries) {
  const local=[],central=[];let offset=0;
  for(const [name,data] of entries){
    const n=te(name),d=typeof data==='string'?te(data):bytesOf(data),crc=crc32(d);
    const localHeader=zipRecord(30,v=>{
      put32(v,0,0x04034b50);put16(v,4,20);put16(v,6,0x800);put16(v,12,33);
      put32(v,14,crc);put32(v,18,d.length);put32(v,22,d.length);put16(v,26,n.length);
    });
    const centralHeader=zipRecord(46,v=>{
      put32(v,0,0x02014b50);put16(v,4,20);put16(v,6,20);put16(v,8,0x800);put16(v,14,33);
      put32(v,16,crc);put32(v,20,d.length);put32(v,24,d.length);put16(v,28,n.length);put32(v,42,offset);
    });
    local.push(localHeader,n,d);central.push(centralHeader,n);offset+=localHeader.length+n.length+d.length;
  }
  const centralSize=central.reduce((n,b)=>n+b.length,0);
  const end=zipRecord(22,v=>{
    put32(v,0,0x06054b50);put16(v,8,entries.length);put16(v,10,entries.length);
    put32(v,12,centralSize);put32(v,16,offset);
  });
  return bytesJoin([...local,...central,end]);
}
async function inflateBounded(data, expected) {
  if(typeof DecompressionStream!=='function') throw new Error('Bu brauzer siqilgan DOCX faylini o‘qiy olmaydi. Zamonaviy Chrome/Edge/Firefox ishlating.');
  let reader;
  try { reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); }
  catch { throw new Error('Bu brauzer DOCX siqmasini ochishni qo‘llamaydi.'); }
  const chunks=[]; let total=0;
  try {
    while(true){
      const {done,value}=await reader.read();if(done)break;
      total+=value.length;
      if(total>expected||total>MAX_XML){await reader.cancel().catch(()=>{});throw new Error('DOCX ichki matni belgilangan hajmdan katta.');}
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  if(total!==expected)throw new Error('DOCX ochilgan hajmi ZIP ma’lumotiga mos emas.');
  return bytesJoin(chunks);
}

/** Read ONE central-directory ZIP entry, never writing any input to disk.
 * ZIP64, encryption and multi-disk archives intentionally unsupported.
 */
export async function readZipDocumentXml(input) {
  const bytes=bytesOf(input),v=viewOf(bytes);
  if(bytes.length>MAX_FILE||bytes.length<22)throw new Error('DOCX hajmi noto‘g‘ri (maksimal 30 MiB).');
  let end=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){
    if(get32(v,i)===0x06054b50 && i+22+get16(v,i+20)===bytes.length){end=i;break;}
  }
  if(end<0)throw new Error('Bu oddiy DOCX ZIP fayli emas (ZIP yakuni topilmadi).');
  const total=get16(v,end+10),cdSize=get32(v,end+12),cdStart=get32(v,end+16);
  if(get16(v,end+4)||get16(v,end+6)||get16(v,end+8)!==total||total>MAX_ZIP_ENTRIES||!total||cdSize===0xffffffff||cdStart===0xffffffff||cdStart+cdSize!==end)throw new Error('Murakkab yoki shikastlangan ZIP formati qo‘llanmaydi.');
  checkRange(bytes,cdStart,cdSize);
  let p=cdStart,found=null;
  const target=te('word/document.xml');
  for(let i=0;i<total;i++){
    checkRange(bytes,p,46);
    if(get32(v,p)!==0x02014b50)throw new Error('ZIP katalogi shikastlangan.');
    const nameLen=get16(v,p+28),extraLen=get16(v,p+30),commentLen=get16(v,p+32),endP=p+46+nameLen+extraLen+commentLen;
    if(endP>end)throw new Error('ZIP katalog uzunligi noto‘g‘ri.');
    const name=bytes.subarray(p+46,p+46+nameLen);
    if(sameBytes(name,target)){
      if(found)throw new Error('DOCX ichida bir nechta asosiy hujjat topildi.');
      found={flags:get16(v,p+8),method:get16(v,p+10),crc:get32(v,p+16),compressed:get32(v,p+20),size:get32(v,p+24),at:get32(v,p+42),disk:get16(v,p+34)};
    }
    p=endP;
  }
  if(p!==end||!found)throw new Error('DOCX asosiy matni topilmadi.');
  const f=found;
  if(f.disk||f.flags&0x2041||![0,8].includes(f.method)||f.size>MAX_XML||f.compressed>MAX_FILE||f.at>=cdStart)throw new Error('Shifrlangan, murakkab yoki katta DOCX qo‘llanmaydi.');
  checkRange(bytes,f.at,30);
  if(get32(v,f.at)!==0x04034b50||get16(v,f.at+6)!==f.flags||get16(v,f.at+8)!==f.method)throw new Error('DOCX ZIP ichki sarlavhasi noto‘g‘ri.');
  const localN=get16(v,f.at+26),localX=get16(v,f.at+28),start=f.at+30+localN+localX;
  if(start+f.compressed>cdStart||!sameBytes(bytes.subarray(f.at+30,f.at+30+localN),target))throw new Error('DOCX ZIP ichki nomi yoki uzunligi noto‘g‘ri.');
  if(!(f.flags&8)&&(get32(v,f.at+14)!==f.crc||get32(v,f.at+18)!==f.compressed||get32(v,f.at+22)!==f.size))throw new Error('DOCX ZIP ichki o‘lchami mos emas.');
  const compressed=bytes.subarray(start,start+f.compressed);
  const xml=f.method===0?compressed:await inflateBounded(compressed,f.size);
  if(xml.length!==f.size||crc32(xml)!==f.crc)throw new Error('DOCX ichki matn nazorat summasi mos emas.');
  return dec.decode(xml);
}

function allowedText(s) {
  s=String(s).replace(/\r\n?/g,'\n');
  if(s.length>MAX_TEXT)throw new Error('Matn 150 000 belgidan oshmasligi kerak.');
  if(!s.trim())throw new Error('Matn bo‘sh.');
  return s;
}
function omitXmlControls(s){return Array.from(s).filter(c=>{
  const n=c.codePointAt(0);return n===9||n===10||n===13||(n>=32&&n<=0xd7ff)||(n>=0xe000&&n<=0xfffd)||(n>=0x10000&&n<=0x10ffff);
}).join('');}
const xmlEscape = s => omitXmlControls(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const wDecl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
export function createDocx(text){
  const lines=allowedText(text).split('\n');
  const body=lines.map(line=>'<w:p><w:r>'+line.split('\t').map((part,i)=>(i?'<w:tab/>':'')+'<w:t xml:space="preserve">'+xmlEscape(part)+'</w:t>').join('')+'</w:r></w:p>').join('');
  const contentTypes=wDecl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const rels=wDecl+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  const doc=wDecl+'<w:document xmlns:w="'+W+'"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>';
  return makeZip([['[Content_Types].xml',contentTypes],['_rels/.rels',rels],['word/document.xml',doc]]);
}

const skippedNodes=new Set(['del','moveFrom','drawing','pict','object','txbxContent','instrText']);
function ignoredAncestor(node,stop){
  for(let n=node.parentNode;n&&n!==stop;n=n.parentNode)if(n.namespaceURI===W&&skippedNodes.has(n.localName))return true;
  return false;
}
export function parseWordXml(xml,Parser=globalThis.DOMParser){
  if(typeof Parser!=='function')throw new Error('XML o‘qish bu brauzerda mavjud emas.');
  if(typeof xml!=='string'||xml.length>MAX_XML||/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error('Murakkab yoki xavfli DOCX XML qo‘llanmaydi.');
  const doc=new Parser().parseFromString(xml,'application/xml');
  if(doc.getElementsByTagName('parsererror').length || doc.documentElement?.namespaceURI!==W||doc.documentElement?.localName!=='document')throw new Error('DOCX XML matni yaroqsiz.');
  const body=doc.getElementsByTagNameNS(W,'body')[0];
  if(!body)throw new Error('DOCX hujjat tanasi topilmadi.');
  const paras=Array.from(body.getElementsByTagNameNS(W,'p'));
  if(paras.length>20000)throw new Error('DOCX bandlari juda ko‘p.');
  const lines=[];let count=0,visited=0;
  for(const p of paras){
    if(ignoredAncestor(p,body))continue;
    let line='';const todo=Array.from(p.childNodes||[]).reverse();
    while(todo.length){
      const n=todo.pop();if(++visited>300000)throw new Error('DOCX tuzilmasi juda murakkab.');
      if(n.nodeType!==1)continue;
      if(n.namespaceURI===W){
        if(skippedNodes.has(n.localName))continue;
        if(n.localName==='t'){line+=n.textContent||'';continue;}
        if(n.localName==='tab'){line+='\t';continue;}
        if(n.localName==='br'||n.localName==='cr'){line+='\n';continue;}
      }
      const kids=Array.from(n.childNodes||[]);for(let j=kids.length-1;j>=0;j--)todo.push(kids[j]);
    }
    count+=line.length+1;if(count>MAX_TEXT)throw new Error('DOCX matni 150 000 belgidan oshdi.');
    lines.push(line);
  }
  const text=lines.join('\n').trim();
  return allowedText(text);
}
export async function extractDocxText(bytes,Parser=globalThis.DOMParser){
  return parseWordXml(await readZipDocumentXml(bytes),Parser);
}

/** Keep PDF result approximate; PDF.js text-bearing content only. */
export function joinPdfItems(items){
  const rows=[];let line='',last=null,size=0;
  if(items.length>500000)throw new Error('PDF matni juda murakkab. Hujjatni bo‘ling.');
  for(const item of items){
    if(typeof item?.str!=='string')continue;
    size+=item.str.length+1;
    if(size>MAX_TEXT)throw new Error('PDF matni 150 000 belgidan oshdi. Hujjatni bo‘ling.');
    const pos=item.transform;
    if(last?.pos&&pos&&Math.abs(pos[5]-last.pos[5])>Math.max(2,(item.height||0)*0.55)&&line){rows.push(line);line='';}
    if(line&&!/\s$/.test(line)&&!/^\s|^[,.;:!?]/.test(item.str)&&last?.pos&&pos&&pos[4]>last.pos[4]+(last.width||0)+1)line+=' ';
    line+=item.str;
    if(item.hasEOL){rows.push(line);line='';} last={pos,width:item.width};
  }
  if(line)rows.push(line);
  return rows.map(s=>s.trim()).filter(Boolean).join('\n').trim();
}
export async function extractPdfText(pdfjs,input,{onProgress=()=>{}}={}){
  const bytes=bytesOf(input);
  if(bytes.length>MAX_FILE||bytes.length<5)throw new Error('PDF hajmi noto‘g‘ri (maksimal 30 MiB).');
  if(!pdfjs||typeof pdfjs.getDocument!=='function')throw new Error('PDF o‘qish moduli mavjud emas.');
  const job=pdfjs.getDocument({data:bytes,isEvalSupported:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true});
  const pages=[];let textless=0,count=0,total=0;
  try{
    const doc=await job.promise;total=doc.numPages;
    if(total>MAX_PDF_PAGES)throw new Error('PDF 200 sahifadan oshmasligi kerak. Hujjatni bo‘ling.');
    for(let n=1;n<=total;n++){
      const page=await doc.getPage(n);
      try{
        const content=joinPdfItems((await page.getTextContent()).items);
        if(content){count+=content.length+(pages.length?2:0);if(count>MAX_TEXT)throw new Error('PDF matni 150 000 belgidan oshdi. Hujjatni bo‘ling.');pages.push(content);}
        else textless++;
      } finally{page.cleanup?.();}
      onProgress({page:n,total});
    }
    if(!pages.length)throw new Error('PDF ichida ajratiladigan matn topilmadi. Skanerlangan PDF uchun OCR kerak.');
    return {text:pages.join('\n\n'),textless,total};
  } finally{await job.destroy();}
}

// Direct PDF option: rasterized text pages, so Unicode displays in local browser
// fonts. Text in this file is an image, not searchable/selectable.
const MAX_RENDER_PAGES=60;
export function layoutText(text,measure,{width=990,linesPerPage=48,maxPages=MAX_RENDER_PAGES}={}){
  text=allowedText(text);const pages=[];let lines=[];
  function add(line){if(lines.length>=linesPerPage){pages.push(lines);lines=[];if(pages.length>=maxPages)throw new Error('PDF 60 sahifadan oshadi. Matnni qisqartiring.');}lines.push(line);}
  function splitLong(word){
    const pieces=[];let part='';
    for(const ch of Array.from(word)){if(part&&measure(part+ch)>width){pieces.push(part);part='';}part+=ch;}
    if(part)pieces.push(part);return pieces;
  }
  for(const raw of text.split('\n')){
    let line='';
    const words=raw.replace(/\t/g,'    ').split(/ +/).filter(Boolean);
    if(!words.length){add('');continue;}
    for(const word of words){
      const pieces=measure(word)>width?splitLong(word):[word];
      for(let i=0;i<pieces.length;i++){
        const piece=pieces[i],candidate=line?line+' '+piece:piece;
        if(line&&measure(candidate)>width){add(line);line=piece;}else line=candidate;
        if(i<pieces.length-1){add(line);line='';}
      }
    }
    add(line);
  }
  if(lines.length)pages.push(lines);
  return pages;
}
export function createJpegPdf(images,{width=1190,height=1684}={}){
  if(!Array.isArray(images)||images.length<1||images.length>MAX_RENDER_PAGES)throw new Error('PDF sahifalar soni noto‘g‘ri.');
  const parts=[],offsets=[0];let at=0;function push(part){const b=typeof part==='string'?te(part):part;parts.push(b);at+=b.length;}
  push(te('%PDF-1.4\n'));push(Uint8Array.from([37,226,227,207,211,10]));
  function obj(id,contents){offsets[id]=at;push(id+' 0 obj\n');for(const c of contents)push(c);push('\nendobj\n');}
  obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
  const kids=images.map((_,i)=>(3+i*3)+' 0 R').join(' ');
  obj(2,['<< /Type /Pages /Count '+images.length+' /Kids ['+kids+'] >>']);
  let total=0;
  for(let i=0;i<images.length;i++){
    const data=bytesOf(images[i]);total+=data.length;
    if(data.length<4||data[0]!==255||data[1]!==216||total>MAX_FILE)throw new Error('PDF rasm ma’lumoti noto‘g‘ri yoki katta.');
    const id=3+i*3,image=id+1,contents=id+2;
    obj(id,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 '+image+' 0 R >> >> /Contents '+contents+' 0 R >>']);
    obj(image,['<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+data.length+' >>\nstream\n',data,'\nendstream']);
    const drawing='q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n';
    obj(contents,['<< /Length '+te(drawing).length+' >>\nstream\n',drawing,'endstream']);
  }
  const xref=at;push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(let id=1;id<offsets.length;id++)push(String(offsets[id]).padStart(10,'0')+' 00000 n \n');
  push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return bytesJoin(parts);
}
export async function renderTextPdf(text,{canvas,encodeJpeg,onProgress=()=>{}}){
  const width=1190,height=1684; canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Brauzer PDF rasmini chiza olmaydi.');
  const font='23px Arial, sans-serif';ctx.font=font;
  const pages=layoutText(text,s=>ctx.measureText(s).width,{width:990,linesPerPage:45});
  const images=[];let totalBytes=0;
  for(let i=0;i<pages.length;i++){
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,width,height);
    ctx.font=font;ctx.fillStyle='#141414';ctx.textBaseline='top';
    pages[i].forEach((line,j)=>ctx.fillText(line,100,95+j*32.5));
    ctx.font='19px Arial, sans-serif';ctx.fillStyle='#555555';ctx.textAlign='center';ctx.fillText(String(i+1)+' / '+pages.length,width/2,height-58);ctx.textAlign='start';
    const encoded=bytesOf(await encodeJpeg(canvas));totalBytes+=encoded.length;
    if(totalBytes>MAX_FILE)throw new Error('PDF rasm ma’lumoti 30 MiB dan oshdi. Matnni qisqartiring.');
    images.push(encoded);onProgress({page:i+1,total:pages.length});
  }
  return createJpegPdf(images,{width,height});
}
