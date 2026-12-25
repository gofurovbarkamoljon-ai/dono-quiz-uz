/* DONO Quiz Uz — local learning document templates. MIT, no dependencies. */
(() => {
  'use strict';
  const LIMIT = 150000;
  const MAX_SLIDES = 12;
  const clean = (value, limit) => {
    if (typeof value !== 'string') throw new TypeError('Matn kutilmoqda.');
    if (value.length > limit) throw new RangeError('Matn uzunligi chegaradan oshdi.');
    return value.trim();
  };
  const esc = value => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/gu, '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const html = value => esc(value).replace(/\r?\n/g, '<br>');
  const modes = {
    slides:'Taqdimot', referat:'Referat', independent:'Mustaqil ish', lesson:'Dars rejasi'
  };
  const line = value => clean(value ?? '', 4000);
  const section = (heading, body, quote='', quotePages=[]) => ({heading, body, quote, quotePages});
  const pageTag = pages => pages?.length ? ' ('+pages.join(', ')+'-sahifa)' : '';
  function sourcePagesFor(source, sourcePages) {
    if(!Array.isArray(sourcePages)||sourcePages.length>400||sourcePages.some(p=>!p||!Number.isInteger(p.page)||p.page<1||p.page>400||typeof p.text!=='string'))return [];
    if(sourcePages.map(p=>p.text).join('\n\n').trim()!==source.trim())return [];
    return sourcePages;
  }
  function snippets(source, count) {
    const text = clean(source, LIMIT);
    if (!Number.isInteger(count) || count < 1 || count > MAX_SLIDES) throw new RangeError('1–12 ta parcha tanlanadi.');
    if (!text) return [];
    const parts = text.split(/(?<=[.!?])\s+|\r?\n+/u).map(s=>s.trim()).filter(s=>s.length>=12 && /\p{L}/u.test(s));
    const seen=new Set(), unique=[];
    for(const part of parts){
      // Long paragraphs are clipped at a word boundary; the result is always an exact contiguous excerpt.
      let excerpt=part;
      if(excerpt.length>320){
        const limit=excerpt.lastIndexOf(' ',320);
        excerpt=excerpt.slice(0,limit>160?limit:320).trimEnd();
        // Avoid ending on a lone high surrogate when cutting a Unicode string.
        excerpt=excerpt.replace(/[\uD800-\uDBFF]$/u,'');
      }
      if(!seen.has(excerpt)){seen.add(excerpt);unique.push(excerpt);}
    }
    if(unique.length<=count)return unique;
    if(count===1)return [unique[0]];
    return Array.from({length:count},(_,i)=>unique[Math.round(i*(unique.length-1)/(count-1))]);
  }
  function createDraft({mode, title, author='', source='', sourceLabel='', count=5, sourcePages=[]}={}) {
    if(!Object.hasOwn(modes,mode)) throw new TypeError('Hujjat turini tanlang.');
    title=clean(title,150); author=clean(author,120); sourceLabel=clean(sourceLabel,300);
    if(!title) throw new Error('Mavzuni kiriting.');
    const quotes=snippets(source,count);
    const verifiedPages=sourcePagesFor(source,sourcePages);
    const pagesFor=qs=>[...new Set(qs.map(q=>verifiedPages.find(p=>p.text.includes(q))?.page).filter(Boolean))].sort((a,b)=>a-b);
    const reference=sourceLabel || 'Foydalanuvchi kiritgan matn (bibliografiya to‘ldirilmagan)';
    let sections;
    if(mode==='slides'){
      if(!quotes.length) throw new Error('Slayd uchun kamida bitta to‘liq mazmunli gap kiriting.');
      sections=quotes.map((q,i)=>section('Asosiy fikr '+(i+1),q,q,pagesFor([q])));
    } else if(mode==='lesson'){
      sections=[
        section('Dars maqsadi','O‘quv natijasini aniq, o‘lchanadigan shaklda yozing.'),
        section('Kirish — 5 daqiqa','Avvalgi bilimlarni faollashtiruvchi savol bering.'),
        section('Yangi mavzu — 15 daqiqa','Manba asosida tushuntirish va misol tayyorlang.',quotes.slice(0,2).join('\n'),pagesFor(quotes.slice(0,2))),
        section('Amaliy mashq — 15 daqiqa','Topshiriq, guruh yoki yakka ish va baholash mezonini kiriting.',quotes.slice(2,4).join('\n'),pagesFor(quotes.slice(2,4))),
        section('Mustahkamlash — 7 daqiqa','Savol-javob va o‘quvchi tushunganini tekshirish.'),
        section('Uyga vazifa — 3 daqiqa','Vazifa va topshirish muddatini yozing.')
      ];
    } else {
      sections=[
        section('Kirish','Mavzuning dolzarbligi, ish maqsadi va vazifalarini o‘z so‘zingiz bilan yozing.'),
        ...(quotes.length?quotes.map((q,i)=>section('Asosiy qism — '+(i+1)+'-fikr','Manba parchasini tahlil qiling va fikringizni dalillang.',q,pagesFor([q]))):
          [section('Asosiy qism','Ishonchli manbalarni o‘qing, asosiy tushunchalar va dalillarni yozing.')]),
        ...(mode==='independent'?[section('Amaliy topshiriq','Masala, yechim bosqichlari va olingan natijani yozing.')]:[]),
        section('Xulosa','Ish davomida aniqlangan natijalar va xulosalarni o‘z so‘zingiz bilan yozing.'),
        section('Foydalanilgan manbalar',source?reference:'Muallif, asar nomi, yil va sahifa yoki URL manzilini yozing.')
      ];
    }
    return {mode,title,author,sourceLabel:reference,sections};
  }
  function validateDraft(d) {
    if(!d || !Object.hasOwn(modes,d.mode)) throw new TypeError('Hujjat turi noto‘g‘ri.');
    const title=clean(d.title,150); if(!title)throw new Error('Mavzuni kiriting.');
    const author=clean(d.author??'',120);
    const sourceLabel=clean(d.sourceLabel??'',300);
    if(!Array.isArray(d.sections)||d.sections.length<1||d.sections.length>20)throw new RangeError('1–20 ta bo‘lim kerak.');
    if(d.mode==='slides'&&d.sections.length>MAX_SLIDES)throw new RangeError('Taqdimotda 1–12 ta mazmun slaydi bo‘lishi mumkin.');
    const sections=d.sections.map(s=>{
      const heading=clean(s.heading,d.mode==='slides'?100:200), body=clean(s.body,d.mode==='slides'?650:4000), quote=clean(s.quote??'',d.mode==='slides'?350:800);
      if(!heading)throw new Error('Bo‘lim sarlavhasini kiriting.');
      const quotePages=Array.isArray(s.quotePages)&&s.quotePages.length<=400&&s.quotePages.every(n=>Number.isInteger(n)&&n>=1&&n<=400)?[...new Set(s.quotePages)].sort((a,b)=>a-b):[];
      return {heading,body,quote,quotePages};
    });
    return {mode:d.mode,title,author,sourceLabel,sections};
  }
  function toText(input) {
    const d=validateDraft(input);
    return [modes[d.mode]+': '+d.title,d.author?'Tayyorladi: '+d.author:'','Qoralama: matn va manbalarni tekshiring.',
      ...d.sections.flatMap((s,i)=>['\n'+(i+1)+'. '+s.heading,s.body,s.quote?'Manba parchasi'+pageTag(s.quotePages)+': "'+s.quote+'"':'']),
      '\nManba: '+(d.sourceLabel||'Ko‘rsatilmagan')].filter(Boolean).join('\n')+'\n';
  }
  function toHtml(input) {
    const d=validateDraft(input), isSlides=d.mode==='slides';
    // User strings are escaped before embedding. No executable content, tracking, or remote assets.
    const title=esc(d.title), source=html(d.sourceLabel||'Ko‘rsatilmagan');
    const cover=`<section id="s0" class="cover"><p class="eyebrow">Dono Quiz Uz • ${esc(modes[d.mode])}</p><h1>${title}</h1>${d.author?`<p>Tayyorladi: ${html(d.author)}</p>`:''}<p class="note">Qoralama: matn va manbalarni tekshiring.</p>${isSlides?'<a href="#s1">Boshlash →</a>':''}</section>`;
    const sections=d.sections.map((s,i)=>`<section id="s${i+1}"><p class="eyebrow">${i+1} / ${d.sections.length}</p><h2>${html(s.heading)}</h2><p class="body">${html(s.body)}</p>${s.quote?`<blockquote><strong>Manba parchasi${esc(pageTag(s.quotePages))}</strong><br>${html(s.quote)}<footer>${source}</footer></blockquote>`:''}${isSlides?`<nav><a href="#s${i}">← Oldingi</a> ${i+1<d.sections.length?`<a href="#s${i+2}">Keyingi →</a>`:'<a href="#s0">Boshiga</a>'}</nav>`:''}</section>`).join('');
    const css=`*{box-sizing:border-box}html{scroll-behavior:smooth}body{font:17px/1.6 system-ui,sans-serif;background:#f0f4fa;color:#17243a;margin:0}main{max-width:${isSlides?'1030':'800'}px;margin:auto;padding:20px}section{background:white;padding:clamp(24px,5vw,64px);margin:0 0 22px;border:1px solid #c7d4e4;border-radius:16px;overflow-wrap:anywhere;${isSlides?'min-height:65vh;scroll-margin-top:16px;display:flex;flex-direction:column;justify-content:center':''}}.cover{background:#17243a;color:white}.cover a{color:#bcddff}.eyebrow{font-size:.85rem;font-weight:750;color:#297a76;letter-spacing:.05em}.cover .eyebrow{color:#a3e0d7}h1{font-size:clamp(2rem,5vw,3.5rem);line-height:1.2}h2{font-size:clamp(1.4rem,3vw,2.1rem);line-height:1.25}.body{white-space:normal;${isSlides?'font-size:clamp(1.15rem,2.5vw,1.7rem)':''}}blockquote{border-left:4px solid #297a76;margin:12px 0;padding:12px 16px;background:#f3f8fb;font-size:.95rem}footer,.note{font-size:.9rem}.note{opacity:.85}a{color:#18599c;font-weight:700}nav{display:flex;gap:18px;margin-top:20px}@media print{@page{size:${isSlides?'A4 landscape':'A4'};margin:14mm}body{background:white}main{max-width:none;padding:0}section{min-height:0;margin:0;border:0;border-radius:0;padding:8mm;break-inside:avoid;${isSlides?'break-after:page;page-break-after:always;min-height:160mm':''}}section:last-child{break-after:auto;page-break-after:auto}.cover{background:white;color:#17243a}.cover .eyebrow{color:#297a76}nav,section>a{display:none}}`;
    return '<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>'+title+'</title><style>'+css+'</style></head><body><main>'+cover+sections+'</main></body></html>';
  }

  // ZIP (stored, no compression). Small OOXML documents can be generated without any extra dependency.
  const tx=new TextEncoder();
  const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=(c&1)?0xEDB88320^(c>>>1):c>>>1;return c>>>0;});
  function crc32(bytes){let c=0xFFFFFFFF;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
  function zipStore(parts){
    if(!Array.isArray(parts)||parts.length<1||parts.length>100)throw new RangeError('ZIP bo‘limlari noto‘g‘ri.');
    const local=[],central=[];let offset=0,centralSize=0;const seen=new Set();
    for(const [name,value] of parts){
      if(!/^[A-Za-z0-9_./\[\]-]+$/.test(name)||name.startsWith('/')||name.split('/').includes('..')||seen.has(name))throw new Error('Noto‘g‘ri ZIP nomi.');
      seen.add(name);
      const n=tx.encode(name),data=typeof value==='string'?tx.encode(value):value,crc=crc32(data);
      const lh=new Uint8Array(30+n.length),a=new DataView(lh.buffer);
      a.setUint32(0,0x04034b50,true);a.setUint16(4,20,true);a.setUint16(6,0x0800,true);
      a.setUint16(12,33,true);a.setUint32(14,crc,true);a.setUint32(18,data.length,true);a.setUint32(22,data.length,true);a.setUint16(26,n.length,true);lh.set(n,30);
      const ch=new Uint8Array(46+n.length),b=new DataView(ch.buffer);
      b.setUint32(0,0x02014b50,true);b.setUint16(4,20,true);b.setUint16(6,20,true);b.setUint16(8,0x0800,true);
      b.setUint16(14,33,true);b.setUint32(16,crc,true);b.setUint32(20,data.length,true);b.setUint32(24,data.length,true);b.setUint16(28,n.length,true);b.setUint32(42,offset,true);ch.set(n,46);
      local.push(lh,data);central.push(ch);offset+=lh.length+data.length;centralSize+=ch.length;
      if(offset+centralSize>16*1024*1024)throw new RangeError('Eksport 16 MiB dan oshdi.');
    }
    const end=new Uint8Array(22),v=new DataView(end.buffer);
    v.setUint32(0,0x06054b50,true);v.setUint16(8,parts.length,true);v.setUint16(10,parts.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
    const result=new Uint8Array(offset+centralSize+end.length);let pos=0;
    for(const part of [...local,...central,end]) { result.set(part,pos);pos+=part.length; }
    return result;
  }
  const X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const P='http://schemas.openxmlformats.org/presentationml/2006/main',A='http://schemas.openxmlformats.org/drawingml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const rels=entries=>X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+entries.map(([id,type,target])=>`<Relationship Id="${id}" Type="${R}/${type}" Target="${target}"/>`).join('')+'</Relationships>';
  const contentTypes=entries=>X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+entries.map(([path,type])=>`<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`).join('')+'</Types>';
  function wp(value,style={}){
    return String(value??'').split(/\r?\n/).map(s=>'<w:p><w:pPr><w:spacing w:after="140" w:line="276" w:lineRule="auto"/>'+(style.keep?'<w:keepNext/>':'')+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>'+(style.bold?'<w:b/>':'')+(style.color?`<w:color w:val="${style.color}"/>`:'')+`<w:sz w:val="${style.size??24}"/></w:rPr><w:t xml:space="preserve">${esc(s)}</w:t></w:r></w:p>`).join('');
  }
  function toDocx(input){
    const d=validateDraft(input);
    if(d.mode==='slides')throw new Error('Taqdimot uchun PPTX yoki HTML ishlating.');
    let body=wp(modes[d.mode],{bold:true,color:'297A76',size:24,keep:true})+wp(d.title,{bold:true,size:40,keep:true})+(d.author?wp('Tayyorladi: '+d.author):'')+wp('Qoralama: matn va manbalarni tekshiring.',{color:'666666',size:20});
    for(const [i,s] of d.sections.entries()) body+=wp((i+1)+'. '+s.heading,{bold:true,size:30,keep:true})+wp(s.body)+(s.quote?wp('Manba parchasi'+pageTag(s.quotePages)+': '+s.quote,{color:'344D5E',size:22})+wp('Manba: '+d.sourceLabel,{size:20,color:'666666'}):'');
    body+=wp('Manba: '+d.sourceLabel,{size:20,color:'666666'});
    return zipStore([
      ['[Content_Types].xml',contentTypes([['word/document.xml','wordprocessingml.document.main']])],
      ['_rels/.rels',rels([['rId1','officeDocument','word/document.xml']])],
      ['word/document.xml',X+`<w:document xmlns:w="${W}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720"/></w:sectPr></w:body></w:document>`]
    ]);
  }
  const ns=`xmlns:p="${P}" xmlns:a="${A}" xmlns:r="${R}"`;
  const group='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  function pp(value,size,color,bold=false){
    return String(value).split(/\r?\n/).map(t=>`<a:p><a:r><a:rPr lang="uz-Latn-UZ" sz="${size}" b="${bold?1:0}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${esc(t)}</a:t></a:r><a:endParaRPr lang="uz-Latn-UZ" sz="${size}"/></a:p>`).join('');
  }
  function box(id,name,x,y,w,h,value,size,color,bold=false){
    return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="90000" tIns="45000" rIns="90000" bIns="45000"><a:normAutofit/></a:bodyPr><a:lstStyle/>${pp(value,size,color,bold)}</p:txBody></p:sp>`;
  }
  const cmap='bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"';
  function theme(){
    const colors={dk1:'17243A',lt1:'FFFFFF',dk2:'344D5E',lt2:'EDF4FA',accent1:'297A76',accent2:'18599C',accent3:'B07723',accent4:'6477A6',accent5:'9565A5',accent6:'53A083',hlink:'18599C',folHlink:'9565A5'};
    const scheme=Object.entries(colors).map(([k,v])=>`<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join('');
    const fill='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', ln='<a:ln w="12700" cap="flat" cmpd="sng" algn="ctr">'+fill+'<a:prstDash val="solid"/><a:miter lim="800000"/></a:ln>';
    const font='<a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/>';
    return X+`<a:theme xmlns:a="${A}" name="DONO"><a:themeElements><a:clrScheme name="DONO">${scheme}</a:clrScheme><a:fontScheme name="Calibri"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme><a:fmtScheme name="DONO"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${ln.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
  }
  function slideXml(d,s,i){
    const cover=i===0,bg=cover?'17243A':'FFFFFF';
    const shapes=cover?[
      box(2,'Title',750000,1450000,10600000,1950000,d.title,4200,'FFFFFF',true),
      box(3,'Subtitle',750000,3800000,10600000,1100000,d.author?'Tayyorladi: '+d.author:'DONO Quiz Uz • Taqdimot',2500,'A3E0D7'),
      box(4,'Draft',750000,5620000,10600000,600000,'Qoralama: matn va manbalarni tekshiring.',1800,'EDF4FA')
    ]:[
      box(2,'Heading',500000,350000,11100000,1250000,s.heading,3200,'17243A',true),
      box(3,'Body',500000,1750000,11100000,3400000,s.body,2400,'17243A'),
      box(4,'Source',500000,5250000,11100000,1250000,(s.quote?'Manba parchasi'+pageTag(s.quotePages)+': '+s.quote+'\n':'')+'Manba: '+d.sourceLabel,1500,'344D5E')
    ];
    return X+`<p:sld ${ns}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${bg}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${group}${shapes.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  }
  function toPptx(input){
    const d=validateDraft(input); if(d.mode!=='slides')throw new Error('PPTX faqat taqdimot uchun.');
    const slides=[null,...d.sections], path='ppt/', presentation='presentationml.';
    const master=X+`<p:sldMaster ${ns}><p:cSld><p:spTree>${group}</p:spTree></p:cSld><p:clrMap ${cmap}/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`;
    const layout=X+`<p:sldLayout ${ns} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${group}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
    const pkg=[
      ['[Content_Types].xml',contentTypes([['ppt/presentation.xml',presentation+'presentation.main'],['ppt/slideMasters/slideMaster1.xml',presentation+'slideMaster'],['ppt/slideLayouts/slideLayout1.xml',presentation+'slideLayout'],['ppt/theme/theme1.xml','theme'],...slides.map((_,i)=>['ppt/slides/slide'+(i+1)+'.xml',presentation+'slide'])])],
      ['_rels/.rels',rels([['rId1','officeDocument','ppt/presentation.xml']])],
      [path+'presentation.xml',X+`<p:presentation ${ns}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_,i)=>`<p:sldId id="${256+i}" r:id="rId${i+2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
      [path+'_rels/presentation.xml.rels',rels([['rId1','slideMaster','slideMasters/slideMaster1.xml'],...slides.map((_,i)=>['rId'+(i+2),'slide','slides/slide'+(i+1)+'.xml'])])],
      [path+'slideMasters/slideMaster1.xml',master],
      [path+'slideMasters/_rels/slideMaster1.xml.rels',rels([['rId1','slideLayout','../slideLayouts/slideLayout1.xml'],['rId2','theme','../theme/theme1.xml']])],
      [path+'slideLayouts/slideLayout1.xml',layout],
      [path+'slideLayouts/_rels/slideLayout1.xml.rels',rels([['rId1','slideMaster','../slideMasters/slideMaster1.xml']])],
      [path+'theme/theme1.xml',theme()]
    ];
    slides.forEach((s,i)=>{
      pkg.push([path+'slides/slide'+(i+1)+'.xml',slideXml(d,s,i)]);
      pkg.push([path+'slides/_rels/slide'+(i+1)+'.xml.rels',rels([['rId1','slideLayout','../slideLayouts/slideLayout1.xml']])]);
    });
    return zipStore(pkg);
  }
  globalThis.DonoStudy=Object.freeze({modes:Object.freeze(modes),snippets,createDraft,validateDraft,toText,toHtml,toDocx,toPptx});
})();
