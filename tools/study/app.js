(() => {
  'use strict';
  const api=globalThis.DonoStudy;
  const $=id=>document.getElementById(id);
  const ids=['office','downloadHtml','downloadText','add'];
  let draft=null, stale=false, revision=0;
  function status(text,error=false,target='status'){
    $(target).textContent=text; $(target).dataset.error=error?'yes':'no';
  }
  const setExportState=()=>{for(const id of ids)$(id).disabled=!draft||stale;};
  function sourceChanged(){
    revision++; if(draft){stale=true;setExportState();status('Manba yoki tur o‘zgardi. Qoralamani yangidan tuzing; avvalgi tahrirlar almashtiriladi.');}
  }
  for(const id of ['source','mode','count'])$(id).addEventListener(id==='source'?'input':'change',sourceChanged);
  $('sample').addEventListener('click',()=>{
    sourceChanged();
    $('title').value='Fotosintez';
    $('sourceLabel').value='DONO Quiz Uz — sintetik namuna matni';
    $('source').value='Fotosintez — o‘simliklar yorug‘lik energiyasidan foydalanib organik modda hosil qiladigan jarayon. Xlorofill yorug‘likni yutishga yordam beradi. O‘simliklar karbonat angidridni havodan oladi. Suv ildizlar orqali o‘simlikka kiradi. Fotosintez jarayonida kislorod ajraladi.';
    $('file').value='';
    $('generate').disabled=false;
    status(draft?'Namuna yuklandi. Qoralamani yangidan tuzing.':'Namuna yuklandi. Qoralama tuzish tugmasini bosing.');
  });
  $('file').addEventListener('change',async()=>{
    const file=$('file').files[0]; if(!file)return;
    const ticket=++revision; $('generate').disabled=true;
    if(draft){stale=true;setExportState();}
    status('TXT fayl o‘qilmoqda…');
    try{
      if(!file.name.toLowerCase().endsWith('.txt')||file.size>600000)throw new Error('600 KB dan kichik TXT fayl tanlang.');
      const value=await file.text();
      if(ticket!==revision)return;
      if(value.length>150000)throw new Error('Matn 150 000 belgidan uzun.');
      $('source').value=value;
      $('sourceLabel').value=file.name.slice(0,300);
      status('TXT yuklandi. Manba nomini tekshiring va qoralama tuzing.');
    }catch(e){if(ticket===revision)status(e.message||'TXT fayl o‘qilmadi.',true);}
    finally {if(ticket===revision){$('generate').disabled=false;$('file').value='';}}
  });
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
      if(s.quote){const label=document.createElement('p'),q=document.createElement('blockquote');label.className='quoteLabel';label.textContent='Asl manba parchasi';q.className='quote';q.textContent=s.quote;item.append(label,q);}
      const buttons=document.createElement('div');buttons.className='actions';
      buttons.append(action('↑ Yuqoriga',()=>{[draft.sections[i-1],draft.sections[i]]=[draft.sections[i],draft.sections[i-1]];render();},i===0));
      buttons.append(action('↓ Pastga',()=>{[draft.sections[i],draft.sections[i+1]]=[draft.sections[i+1],draft.sections[i]];render();},i===draft.sections.length-1));
      buttons.append(action('O‘chirish',()=>{draft.sections.splice(i,1);render();},draft.sections.length===1));item.append(buttons);$('sections').append(item);
    });
    $('add').disabled=stale||draft.sections.length>=(draft.mode==='slides'?12:20);
  }
  $('generate').addEventListener('click',()=>{
    try{
      const next=api.createDraft({mode:$('mode').value,title:$('title').value,author:$('author').value,source:$('source').value,sourceLabel:$('sourceLabel').value,count:Number($('count').value)});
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
