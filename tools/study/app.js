(() => {
  'use strict';
  const api=globalThis.DonoStudy;
  const $=id=>document.getElementById(id);
  const ids=['office','downloadHtml','downloadText','add'];
  let draft=null, stale=false, revision=0, sourcePages=[];
  function status(text,error=false,target='status'){
    $(target).textContent=text; $(target).dataset.error=error?'yes':'no';
  }
  const setExportState=()=>{for(const id of ids)$(id).disabled=!draft||stale;};
  function sourceChanged(clearPages=false){
    revision++; if(clearPages)sourcePages=[];
    if(draft){stale=true;setExportState();status('Manba yoki tur o‘zgardi. Qoralamani yangidan tuzing; avvalgi tahrirlar almashtiriladi.');}
  }
  for(const id of ['source','mode','count'])$(id).addEventListener(id==='source'?'input':'change',()=>sourceChanged(id==='source'));
  const sampleText='Fotosintez — o‘simliklar yorug‘lik energiyasidan foydalanib organik modda hosil qiladigan jarayon. Xlorofill yorug‘likni yutishga yordam beradi. O‘simliklar karbonat angidridni havodan oladi. Suv ildizlar orqali o‘simlikka kiradi. Fotosintez jarayonida kislorod ajraladi.';
  $('sample').addEventListener('click',()=>{
    sourceChanged(true);
    $('title').value='Fotosintez';
    $('sourceLabel').value='DONO Quiz Uz — sintetik namuna matni';
    $('source').value=sampleText;
    $('file').value='';
    $('generate').disabled=false;
    status(draft?'Namuna yuklandi. Qoralamani yangidan tuzing.':'Namuna yuklandi. Qoralama tuzish tugmasini bosing.');
  });
  async function readMaterial(name,size,read,exampleTitle=''){
    const ticket=++revision, current=()=>ticket===revision;
    $('generate').disabled=true;
    if(draft){stale=true;setExportState();}
    status('Fayl qurilmada o‘qilmoqda…');
    try{
      const ext=name.toLowerCase().split('.').pop();
      let value='', nextPages=[], note='';
      if(ext==='txt'){
        if(size>600000)throw new Error('600 KB dan kichik TXT fayl tanlang.');
        value=await read();
      } else if(ext==='pdf'||ext==='docx'){
        if(size>30*1024*1024)throw new Error('PDF/DOCX 30 MiB dan kichik bo‘lishi kerak.');
        const bytes=await read();if(!current())return;
        if(ext==='pdf'){
          const [pdfjs,adapter]=await Promise.all([import('../conversion/vendor/pdf.min.mjs'),import('../../src/pdf.mjs')]);
          if(!current())return;
          pdfjs.GlobalWorkerOptions.workerSrc=new URL('../conversion/vendor/pdf.worker.min.mjs',document.baseURI).href;
          const result=await adapter.extractPdfPages(pdfjs,bytes,{maxPages:200,maxChars:149600,onProgress:p=>{
            if(!current())throw new Error('Superseded');
            status('PDF: '+p.page+' / '+p.total+' sahifa');
          }});
          if(!result.pages.length)throw new Error('PDF matni topilmadi. Skanerlangan PDF uchun OCR kerak.');
          nextPages=result.pages;
          value=nextPages.map(p=>p.text).join('\n\n');
          note=nextPages.length+' sahifa o‘qildi. '+(result.skippedTextless?result.skippedTextless+' sahifada matn yo‘q. ':'')+(result.truncated?'Limitgacha o‘qildi. ':'');
        }else{
          const converter=await import('../conversion/core.mjs');if(!current())return;
          value=await converter.extractDocxText(bytes);
          note='DOCX asosiy matni olindi; asl sahifa maketi saqlanmaydi. ';
        }
      }else throw new Error('Faqat TXT, PDF yoki DOCX fayl tanlang.');
      if(!current())return;
      if(value.length>150000)throw new Error('Matn 150 000 belgidan uzun.');
      if(!value.trim())throw new Error('Manba matni bo‘sh.');
      sourcePages=nextPages; $('source').value=value; $('sourceLabel').value=name.slice(0,300);
      if(exampleTitle)$('title').value=exampleTitle;
      status(note+'Manba yuklandi. Manba nomini tekshirib, qoralama tuzing.');
    }catch(e){
      if(current()){
        const m=String(e.message||'');
        const safe=/^(PDF|DOCX|TXT|600 KB|Faqat TXT|Matn |Manba |Bu brauzer|Bu oddiy|Murakkab|Shifrlangan|ZIP|XML)/.test(m);
        status(e.name==='PasswordException'?'PDF parol bilan himoyalangan.':safe?m.slice(0,220):'Fayl o‘qilmadi. Format va brauzerni tekshiring.',true);
      }
    }finally{if(current()){ $('generate').disabled=false;$('file').value=''; }}
  }
  $('file').addEventListener('change',async()=>{
    const file=$('file').files[0]; if(!file)return;
    const ext=file.name.toLowerCase().split('.').pop();
    return readMaterial(file.name,file.size,ext==='txt'?()=>file.text():async()=>new Uint8Array(await file.arrayBuffer()));
  });
  $('samplePdf').addEventListener('click',()=>readMaterial('DONO Quiz — namunaviy PDF.pdf',0,async()=>(await import('../../src/pdf.mjs')).examplePdfBytes(),'Temirbeton'));
  $('sampleDocx').addEventListener('click',()=>readMaterial('DONO Quiz — namunaviy Word.docx',0,async()=>(await import('../conversion/core.mjs')).createDocx(sampleText),'Fotosintez'));
  // Unlock generation if user changes source/options while an async file load is pending.
  for(const id of ['source','mode','count'])$(id).addEventListener(id==='source'?'input':'change',()=>{$('generate').disabled=false;$('file').value='';});
  function field(labelText,value,max,onInput,multiline=false){
    const label=document.createElement('label'), input=document.createElement(multiline?'textarea':'input');
    label.textContent=labelText;input.maxLength=max;input.value=value;
    if(multiline)input.rows=5;
    input.addEventListener('input',()=>onInput(input.value));label.append(input);return label;
  }
  function action(text,handler,disabled=false){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.className='secondary compact';b.disabled=disabled;b.addEventListener('click',handler);return b;
  }
  function render(){
    $('sections').replaceChildren();
    draft.sections.forEach((s,i)=>{
      const item=document.createElement('fieldset'),legend=document.createElement('legend');
      item.className='section'; legend.textContent=(draft.mode==='slides'?'Slayd ':'Bo‘lim ')+(i+1);item.append(legend);
      item.append(field('Sarlavha',s.heading,draft.mode==='slides'?100:200,x=>{s.heading=x;}));
      item.append(field('Asosiy matn',s.body,draft.mode==='slides'?650:4000,x=>{s.body=x;},true));
      if(s.quote){const label=document.createElement('p'),q=document.createElement('blockquote');label.className='quoteLabel';label.textContent='Asl manba parchasi'+(s.quotePages?.length?' ('+s.quotePages.join(', ')+'-sahifa)':'');q.className='quote';q.textContent=s.quote;item.append(label,q);}
      const buttons=document.createElement('div');buttons.className='actions';
      buttons.append(action('↑ Yuqoriga',()=>{[draft.sections[i-1],draft.sections[i]]=[draft.sections[i],draft.sections[i-1]];render();},i===0));
      buttons.append(action('↓ Pastga',()=>{[draft.sections[i],draft.sections[i+1]]=[draft.sections[i+1],draft.sections[i]];render();},i===draft.sections.length-1));
      buttons.append(action('O‘chirish',()=>{draft.sections.splice(i,1);render();},draft.sections.length===1));item.append(buttons);$('sections').append(item);
    });
    $('add').disabled=stale||draft.sections.length>=(draft.mode==='slides'?12:20);
  }
  $('generate').addEventListener('click',()=>{
    try{
      const next=api.createDraft({mode:$('mode').value,title:$('title').value,author:$('author').value,source:$('source').value,sourceLabel:$('sourceLabel').value,count:Number($('count').value),sourcePages});
      draft=next;stale=false; $('editor').hidden=false;$('exports').hidden=false;
      $('generate').textContent='Yangidan tuzish (eski tahrirlar almashtiriladi)';
      $('draftNote').textContent=draft.mode==='slides'?'Muqova alohida qo‘shiladi. Har slaydda ixcham matn yozing; PPTX oddiy tahrirlanadigan maket.':'Har bir bo‘limni to‘ldiring; manbadan olingan parchalar alohida ko‘rsatiladi.';
      $('office').textContent=draft.mode==='slides'?'PPTX yuklash':'DOCX yuklash';
      setExportState();render();status(draft.sections.length+' ta '+(draft.mode==='slides'?'mazmun slaydi':'bo‘lim')+' tayyor.');status('',false,'exportStatus');
    }catch(e){status(e.message,true);}
  });
  $('add').addEventListener('click',()=>{
    if(!draft||stale||draft.sections.length>=(draft.mode==='slides'?12:20))return;
    draft.sections.push({heading:draft.mode==='slides'?'Yangi slayd':'Yangi bo‘lim',body:'',quote:''});render();
  });
  const exportDraft=()=>{
    if(!draft||stale) throw new Error('Yangidan qoralama tuzing.');
    // Bibliographic citation is always explicitly provided by the user or transparently marked missing.
    return {...draft,title:$('title').value,author:$('author').value,sourceLabel:$('sourceLabel').value.trim()||'Foydalanuvchi matni (bibliografiya to‘ldirilmagan)'};
  };
  function save(data,mime,ext){
    const url=URL.createObjectURL(new Blob([data],{type:mime}));
    const a=document.createElement('a');a.href=url;a.download='dono-'+draft.mode+'.'+ext;
    document.body.append(a);a.click();a.remove();
    // Keep object URL valid long enough for browser download to start.
    setTimeout(()=>URL.revokeObjectURL(url),10000);
    status(ext.toUpperCase()+' faylni yuklash boshlandi.',false,'exportStatus');
  }
  function download(kind){
    try{
      const d=exportDraft();
      if(kind==='office'){
        if(d.mode==='slides')save(api.toPptx(d),'application/vnd.openxmlformats-officedocument.presentationml.presentation','pptx');
        else save(api.toDocx(d),'application/vnd.openxmlformats-officedocument.wordprocessingml.document','docx');
      }else if(kind==='html')save(api.toHtml(d),'text/html;charset=utf-8','html');
      else save(api.toText(d),'text/plain;charset=utf-8','txt');
    }catch(e){status(e.message||'Fayl yaratilmadi.',true,'exportStatus');}
  }
  $('office').addEventListener('click',()=>download('office'));
  $('downloadHtml').addEventListener('click',()=>download('html'));
  $('downloadText').addEventListener('click',()=>download('text'));
  setExportState();
})();
