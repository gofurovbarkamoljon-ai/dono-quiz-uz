import {MAX_FILE,MAX_TEXT,extractPdfText,extractDocxText,createDocx,renderTextPdf} from './core.mjs';
const $=id=>document.getElementById(id);
let kind='',name='',busy=false,warning='';
function status(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error);}
function controls(){
  $('file').disabled=busy;
  $('clear').disabled=busy||(!$('file').value&&!kind);
  const invalid=!$('preview').value.trim()||$('preview').value.length>MAX_TEXT;
  $('download').disabled=busy||invalid;
  $('print').disabled=busy||invalid;
  $('preview').readOnly=busy;
}
function reset({clearFile=true}={}){
  kind='';name='';warning='';
  $('preview').value='';$('result').hidden=true;
  $('limitNote').hidden=true;$('limitNote').textContent='';
  $('printDoc').textContent='';
  $('source').textContent='';$('outputNote').textContent='';
  if(clearFile)$('file').value='';
  controls();
}
function recount(){$('count').textContent=$('preview').value.length.toLocaleString('uz-UZ')+' / 150 000 belgi';controls();}
function baseName(s){
  const raw=String(s).replace(/\.[^.]*$/,'').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g,'_').trim();
  return raw.slice(0,90)||'dono-hujjat';
}
function safeError(error){
  if(error?.name==='PasswordException')return 'Parol bilan himoyalangan PDF qo‘llanmaydi.';
  if(error?.name==='InvalidPDFException')return 'PDF fayl shikastlangan yoki noto‘g‘ri.';
  // Error text can contain document or library data. Display only known local
  // validation messages; use generic wording for unexpected browser exceptions.
  const m=String(error?.message||'');
  if(/^(DOCX |PDF |Matn |Bu brauzer |Bu oddiy |Murakkab |Shifrlangan, |ZIP |XML |Skanerlangan |Brauzer )/.test(m))return m.slice(0,220);
  return 'Faylni konvertatsiya qilib bo‘lmadi. Hujjat formatini yoki brauzer qo‘llab-quvvatlashini tekshiring.';
}
let pdfModule;
async function localPdf(){
  if(!pdfModule){
    pdfModule=await import('./vendor/pdf.min.mjs');
    pdfModule.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
  }
  return pdfModule;
}
$('file').addEventListener('change',async ()=>{
  const file=$('file').files[0];if(!file||busy)return;
  reset({clearFile:false});busy=true;controls();status('Fayl brauzerda o‘qilmoqda…');
  try{
    if(file.size>MAX_FILE||!file.size)throw new Error('Matn fayli bo‘sh yoki 30 MiB dan katta.');
    const lower=file.name.toLowerCase(),bytes=new Uint8Array(await file.arrayBuffer());
    let extracted;
    if(lower.endsWith('.pdf')){
      const result=await extractPdfText(await localPdf(),bytes,{onProgress:({page,total})=>status('PDF: '+page+' / '+total+' sahifa o‘qildi…')});
      extracted=result.text;kind='pdf';warning=result.textless?'Diqqat: '+result.textless+' / '+result.total+' sahifada matn ajratilmadi. Ular natijaga kirmaydi; OCR kerak bo‘lishi mumkin.':'';
    }else if(lower.endsWith('.docx')){
      extracted=await extractDocxText(bytes);kind='docx';
    }else throw new Error('Bu oddiy PDF yoki DOCX fayli emas. Formatni tekshiring.');
    name=baseName(file.name);
    $('preview').value=extracted;$('source').textContent=file.name+' — '+(kind==='pdf'?'PDF → DOCX':'DOCX → PDF');
    $('download').textContent=kind==='pdf'?'Word (.docx) yuklab olish':'PDF yuklab olish (rasmli)';
    $('print').hidden=kind!=='docx';
    $('outputNote').textContent=kind==='pdf'?'Word natijasida ajratilgan matn oddiy paragraflar bo‘lib saqlanadi.':'Rasmli PDF matni qidirilmaydi. Matnli PDF uchun chop etish oynasida “Save as PDF / Сохранить как PDF”ni tanlang, agar brauzer qo‘llasa.';
    $('limitNote').hidden=!warning;$('limitNote').textContent=warning;
    $('result').hidden=false;status('Matn tayyor. Natijani tekshirib, yangi faylni yuklab oling.');
  }catch(e){reset({clearFile:false});status(safeError(e),true);}
  finally{busy=false;recount();}
});
$('preview').addEventListener('input',recount);
$('clear').addEventListener('click',()=>{if(busy)return;reset();status('Fayl tanlanmagan.');});
function saveFile(bytes,mime,filename){
  const url=URL.createObjectURL(new Blob([bytes],{type:mime}));
  const a=document.createElement('a');a.href=url;a.download=filename;a.hidden=true;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function canvasJpeg(canvas){return new Promise((resolve,reject)=>canvas.toBlob(async blob=>{
  try{if(!blob)throw new Error('PDF rasmini yaratib bo‘lmadi.');resolve(new Uint8Array(await blob.arrayBuffer()));}catch(e){reject(e);}
},'image/jpeg',0.84));}
$('download').addEventListener('click',async ()=>{
  if(busy||!kind)return;busy=true;controls();
  try{
    const text=$('preview').value;
    if(kind==='pdf'){
      saveFile(createDocx(text),'application/vnd.openxmlformats-officedocument.wordprocessingml.document',name+'-matn.docx');
    }else{
      const canvas=document.createElement('canvas');
      const pdf=await renderTextPdf(text,{canvas,encodeJpeg:canvasJpeg,onProgress:({page,total})=>status('PDF: '+page+' / '+total+' sahifa yaratilmoqda…')});
      saveFile(pdf,'application/pdf',name+'-matn.pdf');
    }
    status('Yangi faylni yuklab olish boshlandi. Asl hujjat o‘zgartirilmadi.');
  }catch(e){status(safeError(e),true);}
  finally{busy=false;controls();}
});
$('print').addEventListener('click',()=>{
  if(busy||kind!=='docx'||!$('preview').value.trim())return;
  $('printDoc').textContent=$('preview').value;
  status('Chop etish oynasida PDF sifatida saqlashni tanlang (mavjud bo‘lsa).');
  try{window.print();}catch(e){status('Brauzer chop etishni qo‘llamaydi. Rasmli PDF yuklab olishni sinab ko‘ring.',true);}
});
window.addEventListener('afterprint',()=>{$('printDoc').textContent='';});
reset();
