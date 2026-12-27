(function(root){
"use strict";
const ptmm=25.4/72, defaults={formats:"",unit:"mm",dimensions:"",max:"",weightUnit:"MB",pages:"",bleed:"",safe:"",color:"",notes:""};
const preset=(dimensions="",hint="")=>({...defaults,dimensions,hint});
const sheet=(w,h)=>preset(w+" × "+h+"; "+h+" × "+w);
const fold="Введи обрезной размер развёртки из ТТ. Размер сложенного буклета и тип сгиба его не заменяют.";
const roll="Введи размер самого файла по ТТ, с учётом припуска под кассету, если он нужен. Припуск не равен вылетам.";
const pop="Это обозначение конструкции, а не размер файла в миллиметрах. Возьми развёртку или размеры отдельных панелей из ТТ поставщика.";
const presets={
 card:sheet(90,50),a6:sheet(105,148),a5:sheet(148,210),a4:sheet(210,297),a3:sheet(297,420),a2:sheet(420,594),a1:sheet(594,841),a0:sheet(841,1189),
 bookletA5:preset("",fold),bookletA4:preset("",fold),euro:preset("",fold),
 roll85:preset("",roll),roll100:preset("",roll),
 pop23:preset("",pop),pop33:preset("",pop),pop43:preset("",pop)
};
const ext=n=>String(n??"").split(".").pop().toUpperCase().replace(/^JPEG$/,"JPG").replace(/^TIF$/,"TIFF");
const num=s=>Number(String(s??"").replace(/\s/g,"").replace(",","."));
const str=n=>new Intl.NumberFormat("ru",{maximumFractionDigits:2}).format(n);
const pairRE=/(\d+(?:[.,]\d+)?)\s*[×хx*]\s*(\d+(?:[.,]\d+)?)/gi;
const dim=s=>[...String(s).matchAll(pairRE)].map(m=>[num(m[1]),num(m[2])]);
const interval=s=>{const m=String(s).trim().match(/^(\d+(?:[.,]\d+)?)(?:\s*[-–—]\s*(\d+(?:[.,]\d+)?))?$/);return m?[num(m[1]),m[2]?num(m[2]):null]:null};
function propose(text,selected=""){
 const o={...defaults};const lines=text.trim().split(/\r?\n/).filter(x=>x.trim());const alerts=[];
 const formats=new Set(), evidence={};const conditions=[];
 const normalize=line=>line.replace(/&#(?:x[aA]0|160);|&nbsp;/gi," ").replace(/\*\*|__/g,"").replace(/^\s*(?:[-•–]\s*|#{1,6}\s*)/,"").trim();
 const allowedPattern=/\b(pdf|jpe?g|png|eps|ai|cdr|tiff?)\b/gi;
 const remember=(key,original)=>{const list=evidence[key]??=[];if(!list.includes(original.trim()))list.push(original.trim());};
 let section="";
 const aFormat=/^[|\s]*[aа]([0-7])(?=\s|[|.:,–—-]|$)/iu;
 const lengthUnit=/(?:мм|mm|см|cm)(?![а-яa-z])/iu;
 const cleanLines=lines.map(normalize),sizeRows=[];
 const trimHeading=line=>/размер|габарит/iu.test(line)&&/мм|mm/iu.test(line)&&!/до обрез|сложенн|с вылет/iu.test(line);
 let tableMM=false;
 for(let i=0;i<cleanLines.length;i++){
  const line=cleanLines[i], match=line.match(aFormat);
  if(trimHeading(line)&&!dim(line).length){tableMM=true;continue;}
  if(!match){
   if(!/^(?:[|:\s-]+|после обрез[а-я]*|ориентация|формат.*)$/iu.test(line))tableMM=false;
   continue;
  }
  if(/до обрез|сложенн|с вылет|кассет|рекоменд/iu.test(line))continue;
  const pair=dim(line), unit=line.match(lengthUnit)?.[0];
  if(pair.length!==1||!tableMM&&!unit)continue;
  const scalar=unit&&/см|cm/iu.test(unit)?10:1;
  sizeRows.push({key:"a"+match[1],pair:pair[0].map(n=>n*scalar),line:lines[i],index:i});
 }
 const rowIndexes=new Set(sizeRows.map(x=>x.index));

 const selectedRows=sizeRows.length?(selected?sizeRows.filter(x=>x.key===selected):new Set(sizeRows.map(x=>x.key)).size===1?sizeRows:[]):[];
 let dims=[], bleed=[],safes=[],ws=[],cs=new Set(),pages=[];
 let bleedMention=false,noBleed=false,safeMention=false,weightMention=false;
 const mmValue=/(\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?)\s*(?:мм|mm)(?![а-яa-z])/u;
 const labelParts=/(вылет[а-яё]*|выпуск(?:и)? под обрез|вл[её]т[а-яё]*|безопасн[а-яё]* (?:пол[ея]|зон[а-яё]*)|предельн[а-яё]* вес(?: файла)?|максимальн[а-яё]* вес(?: файла)?|вес(?: файла)?|размер файла|объ[её]м(?: файла)?)(?=[^а-яё]|$)/giu;
 const weightUnits={кб:"KB",мб:"MB",килобайт:"KB",мегабайт:"MB",kib:"KiB",mib:"MiB",kb:"KB",mb:"MB"};
 function numbers(clean,original){
  const norm=clean.toLowerCase();
  const parts=[...norm.matchAll(labelParts)];
  if(!parts.some(p=>/вл[её]т|безопасн|вылет/u.test(p[0]))&&/текст|важн|значим|логотип|элемент/u.test(norm)){
   const near=norm.match(/(\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?)\s*мм\s+от линии реза/u);
   if(near){safeMention=true;safes.push(near[1].replace(/\s/g,""));remember("safe",original);}
  }
  for(let i=0;i<parts.length;i++){
   const p=parts[i], label=p[0], tail=norm.slice(p.index+label.length,parts[i+1]?.index??norm.length);
   const clause=tail.split(/;|\.(?=\s|$)|,\s+(?=рекоменд|желательн|лучше)/u)[0];
   if(/вылет|выпуск/u.test(label)){
    if(/кассет|не менее.{0,25}от линии реза/u.test(clause)||/(?:расстояние|под обрезом)\s*$/u.test(norm.slice(0,p.index)))continue;
    if(/^\s*(?:[:–—-]\s*)?(?:не нуж|не треб|не предусмотр|без вылет)/u.test(clause)){noBleed=true;continue;}
    if(/^\s*(?:[:–—-]\s*)?(?:рекоменд|желательн|лучше)/u.test(clause)||/рекоменд[а-яё]*\s*$/u.test(norm.slice(0,p.index)))continue;
    bleedMention=true;
    const m=clause.match(mmValue);
    if(m&&!/не более|максимум|до\s+\d/u.test(clause)){bleed.push(m[1].replace(/\s/g,""));remember("bleed",original);}
   }else if(/вл[её]т|безопасн/u.test(label)){
    safeMention=true;const m=clause.match(mmValue);
    if(m){safes.push(m[1].replace(/\s/g,""));remember("safe",original);}
   }else{
    weightMention=true;
    // Only accept an explicit upper limit, or a weight field with a colon/equal sign.
    const m=clause.match(/(?:до|не более|макс\.?|≤)\s*(\d+(?:[.,]\d+)?)\s*(кб|мб|kib|mib|kb|mb|килобайт|мегабайт)(?![а-яa-z])/u)
      ??clause.match(/^\s*[:=]\s*(\d+(?:[.,]\d+)?)\s*(кб|мб|kib|mib|kb|mb|килобайт|мегабайт)(?![а-яa-z])/u);
    if(m){ws.push([m[1],weightUnits[m[2]]]);remember("max",original);}
   }
  }
 }
 lines.forEach((line,i)=>{
  if(rowIndexes.has(i)){
   if(selectedRows.some(x=>x.index===i)){
    const clean=cleanLines[i], pair=[...clean.matchAll(pairRE)][0];
    numbers(clean.slice(pair.index+pair[0].length),line);
   }
   return;
  }
  const clean=normalize(line),l=clean.toLowerCase();
  const formatHead=clean.match(/^формат(?:ы)?(?: (?:файлов|файла|макет(?:а|ов)))?\s*(?:[:=]\s*(.*))?$/iu);
  const colorHead=clean.match(/^цвет(?:овая модель|овое пространство|а)?\s*(?:[:=]\s*(.*))?$/iu);
  if(formatHead)section="formats";else if(colorHead)section="color";
  else if(section==="formats"&&!/^(?:[.\s]*(?:pdf|eps|cdr|tiff?|jpe?g|png|ai))\b/iu.test(clean))section="";
  else if(section==="color"&&!/^(cmyk|rgb|grayscale|gray)\s*\.?$/iu.test(clean))section="";
  if(section==="formats"){
   const tail=formatHead?formatHead[1]??"":clean;
   const negation=/не принима|запрещ|не поддерж|кроме|исключ|нельзя|не допуска/iu.test(tail);
   const found=negation?[]:[...tail.matchAll(allowedPattern)];
   if(negation)conditions.push("Есть исключения по форматам: сверь их вручную с оригиналом ТТ.");
   if(found.length){
    found.forEach(m=>formats.add(ext(m[1])));remember("formats",line);
    if(/\(|верси|сжати/iu.test(tail))conditions.push("У форматов есть дополнительные условия (например, версия или сжатие). Список проверяет только тип файла.");
   }
  }
  if(section==="color"){
   const tail=colorHead?colorHead[1]??"":clean;
   for(const m of tail.matchAll(/\b(cmyk|rgb|grayscale)\b/gi)){cs.add(m[1].toUpperCase());remember("color",line);}
  }
  if(!/(сложенн|до обрез|с вылет|кассет|ориентир|рекоменд|минимал|максимал|не менее|не более|диапазон)/u.test(l)){
   for(const m of l.matchAll(/(\d+(?:[.,]\d+)?)\s*[×хx*]\s*(\d+(?:[.,]\d+)?)\s*(мм|mm|см|cm)(?![а-яa-z])/giu)){
    const scale=/^(см|cm)$/iu.test(m[3])?10:1; dims.push([num(m[1])*scale,num(m[2])*scale]);remember("dimensions",line);
   }
  }
  numbers(clean,line);
  const p=l.match(/^(?:страниц[ыа]?|количество страниц)\s*[:=]\s*(\d+)\s*$/u);if(p){pages.push(p[1]);remember("pages",line);}
  if(/(?:рекомендуем|не менее|не более|min\b)/u.test(l)&&dim(l).length)alerts.push("Размеры с минимумом, максимумом или рекомендацией не подставлены автоматически.");
 });
 if(formats.size)o.formats=[...formats].join(", ");
 if(sizeRows.length){
  delete evidence.dimensions;
  const unique=new Set(selectedRows.map(x=>x.pair.join(" × ")));
  const label=/^a[0-7]$/u.test(selected)?selected.toUpperCase():"выбранного изделия";
  if(!selectedRows.length)alerts.push(selected?"В таблице не нашёл строку для "+label+". Размер не проверен.":"В таблице несколько форматов. Выбери нужный сверху, если хочешь проверить размер.");
  else if(unique.size!==1)alerts.push("Для "+label+" в ТТ несколько разных размеров. Размер не проверен: уточни нужную строку.");
  else {o.dimensions=[...unique][0];selectedRows.forEach(x=>remember("dimensions",x.line));}
 }else if(new Set(dims.map(x=>x.join(" × "))).size===1)o.dimensions=dims[0].join(" × ");
 else if(dims.length)alerts.push("В ТТ несколько размеров. Укажи нужный размер макета вручную.");
 if(new Set(bleed).size===1&&!noBleed)o.bleed=bleed[0];
 else if(bleed.length)alerts.push("В ТТ противоречат друг другу условия по вылетам. Вылеты не проверены.");
 else if(bleedMention)alerts.push("В ТТ упомянуты вылеты, но однозначное значение не распознано. Вылеты не проверены.");
 if(new Set(safes).size===1)o.safe=safes[0];
 else if(safeMention)alerts.push("Не удалось однозначно определить безопасную зону. Отступ не проверен.");
 if(new Set(ws.map(x=>x.join(" "))).size===1&&ws.length)[o.max,o.weightUnit]=ws[0];
 else if(weightMention)alerts.push(ws.length?"В ТТ несколько лимитов веса. Вес по лимиту не проверен.":"Не удалось распознать лимит веса. Вес по лимиту не проверен.");
 if(cs.size===1)o.color=[...cs][0];else if(cs.size>1)alerts.push("Указаны разные модели цвета. Уточните, какая нужна этому файлу.");
 if(new Set(pages).size===1)o.pages=pages[0];
 o.notes=text.trim();
 const unsupported=[...formats].filter(f=>["CDR","TIFF"].includes(f));
 if(unsupported.length)alerts.push("В ТТ разрешены "+unsupported.join(", ")+", но чекер их не анализирует. Для онлайн-проверки выбери PDF, если он разрешён.");
 return {rules:o,alerts:[...new Set([...alerts,...conditions])],sizeUnresolved:sizeRows.length>0&&!o.dimensions||!o.dimensions&&dims.length>1,evidence:Object.entries(evidence).filter(([key])=>o[key]).map(([key,lines])=>({key,lines,value:o[key]}))};
}
function raster(u){
 const dv=new DataView(u.buffer,u.byteOffset,u.byteLength);
 if(u.length>=33&&[137,80,78,71,13,10,26,10].every((v,i)=>v===u[i])){
  if(dv.getUint32(8)!==13||dv.getUint32(12)!==0x49484452)throw Error("Повреждён заголовок PNG.");
  const w=dv.getUint32(16),h=dv.getUint32(20), t=u[25]; let valid=false;
  for(let off=8;off+12<=u.length;){const len=dv.getUint32(off),k=dv.getUint32(off+4);if(len>u.length-off-12)break;if(k===0x49454e44){valid=len===0;break}off+=len+12;}
  if(!w||!h||![0,2,3,4,6].includes(t)||!valid)throw Error("PNG неполный или повреждён.");
  return {format:"PNG",w,h,color:[0,4].includes(t)?"GRAYSCALE":"RGB"};
 }
 if(u[0]===255&&u[1]===216){
  let p=2,w,h,c;
  while(p<u.length-3){if(u[p++]!==255)break;while(u[p]===255)p++;
   const m=u[p++];if(m===0xda||m===0xd9)break;if(m===1||(m>=0xd0&&m<=0xd7))continue;if(p+2>u.length)break;const l=dv.getUint16(p);
   if(l<2||p+l>u.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)&&l>=8){h=dv.getUint16(p+3);w=dv.getUint16(p+5);c=u[p+7];}
   p+=l;
  }
  let end=false;for(let i=u.length-2;i>=2;i--)if(u[i]===255&&u[i+1]===217){end=true;break;}
  if(!w||!h||!end)throw Error("JPG неполный или повреждён.");
  return {format:"JPG",w,h,color:c===1?"GRAYSCALE":null,channels:c};
 }
}
async function inspect(file,lib){
 const u=new Uint8Array(await file.arrayBuffer()), ex=ext(file.name); const head=String.fromCharCode(...u.slice(0,12));
 if(head.startsWith("%PDF-")){
  if(!lib)throw Error("Модуль чтения PDF не загрузился.");
  const pdf=await lib.PDFDocument.load(u,{updateMetadata:false});const key=k=>lib.PDFName.of(k);
  function box(n,k){const arr=n.lookupMaybe(key(k),lib.PDFArray);if(!arr||arr.size()!==4)return null;const v=[0,1,2,3].map(i=>arr.lookup(i,lib.PDFNumber).asNumber());return v.every(Number.isFinite)&&v[2]>v[0]&&v[3]>v[1]?v:null;}
  // Inspect declared PDF font resources, including nested form XObjects.
  // A resource can be unused, so this never certifies the rendered page.
  const fontNames=new Set(),unembedded=new Set(),seen=new Set();let resourcesVisited=0,fontScanComplete=true;
  function fontsIn(resources,depth=0){
   if(!resources||seen.has(resources))return;
   if(depth>12||++resourcesVisited>1500){fontScanComplete=false;return;}
   seen.add(resources);
   const dict=(d,k)=>{try{return d.lookupMaybe(key(k),lib.PDFDict)}catch{return null}};
   const value=(d,k)=>{try{return d.lookupMaybe(key(k),lib.PDFName)?.decodeText()??""}catch{return ""}};
   try{
    const fonts=dict(resources,"Font");
    for(const id of fonts?.keys()??[]){
     const font=fonts.lookupMaybe(id,lib.PDFDict);if(!font)continue;
     const name=value(font,"BaseFont")||id.decodeText();
     const subtype=value(font,"Subtype");fontNames.add(name);
     if(subtype==="Type3")continue;
     let actual=font;
     if(subtype==="Type0"){
      const descendants=font.lookupMaybe(key("DescendantFonts"),lib.PDFArray);
      actual=descendants?.lookupMaybe(0,lib.PDFDict);if(!actual){fontScanComplete=false;continue;}
     }
     const descriptor=dict(actual,"FontDescriptor");
     if(!descriptor||!["FontFile","FontFile2","FontFile3"].some(k=>descriptor.has(key(k))))unembedded.add(name);
    }
    const xobjects=dict(resources,"XObject");
    for(const id of xobjects?.keys()??[]){
     const stream=xobjects.lookup(id);const sd=stream?.dict;
     if(sd&&value(sd,"Subtype")==="Form")fontsIn(dict(sd,"Resources"),depth+1);
    }
   }catch{fontScanComplete=false;}
  }
  for(const page of pdf.getPages())try{fontsIn(page.node.Resources());}catch{fontScanComplete=false;}
  return {format:ex==="AI"?"AI":"PDF",name:file.name,weight:file.size,expectedExt:ex,pdfCompatible:ex==="AI",fontAudit:{names:[...fontNames],unembedded:[...unembedded],complete:fontScanComplete},sheets:pdf.getPages().map(p=>{
    const n=p.node,trim=box(n,"TrimBox"),bleed=box(n,"BleedBox");const flag=n.lookupMaybe(key("UserUnit"),lib.PDFNumber);const scale=ptmm*(flag?.asNumber()||1);const a=((p.getRotation().angle%360)+360)%360;
    const media=p.getMediaBox(), bounds=[media.x,media.y,media.x+media.width,media.y+media.height];
    const encloses=(outer,inner)=>outer[0]<=inner[0]+.001&&outer[1]<=inner[1]+.001&&outer[2]>=inner[2]-.001&&outer[3]>=inner[3]-.001;
    const trimOutside=!!trim&&!encloses(bounds,trim),bleedOutside=!!bleed&&!encloses(bounds,bleed);
    const bleedMissesTrim=!!trim&&!!bleed&&!encloses(bleed,trim);
    const width=trim?(trim[2]-trim[0])*scale:null,height=trim?(trim[3]-trim[1])*scale:null;
    const edges=trim&&bleed?[(trim[0]-bleed[0])*scale,(bleed[2]-trim[2])*scale,(bleed[3]-trim[3])*scale,(trim[1]-bleed[1])*scale]:null;
    return {w:[90,270].includes(a)?height:width,h:[90,270].includes(a)?width:height,angle:a,edges,trimOutside,bleedOutside,bleedMissesTrim};})};
 }
 const r=raster(u);
 if(r)return {...r,name:file.name,weight:file.size,expectedExt:ex};
 const preview=String.fromCharCode(...u.slice(0,120));
 const magic=(/^%!PS-Adobe-[^\r\n]*EPSF/.test(preview)||[0xc5,0xd0,0xd3,0xc6].every((v,i)=>u[i]===v))?"EPS":/^(GIF87a|GIF89a)/.test(head)?"GIF":/^II\*\x00|^MM\x00\*/.test(head)?"TIFF":head.startsWith("8BPS")?"PSD":null;
 return {format:magic,name:file.name,weight:file.size,expectedExt:ex,unsupported:true};
}
function validate(f,r){
 let out=[];const add=(status,title,detail)=>out.push({status,title,detail});
 if(![r.formats,r.dimensions,r.max,r.pages,r.bleed,r.safe,r.color].some(Boolean))add("review","Правила проверки","Добавь параметры из ТТ: без них отчёт показывает только свойства файла.");
 const allowed=r.formats.split(/[,;\s]+/).filter(Boolean).map(ext);
 if(f.pdfCompatible)add("review","Данные Illustrator","Читается только PDF-совместимая часть. Нативные объекты Illustrator не проверены.");
 if(r.formats||f.unsupported||f.format){if(!f.format)add("review","Формат","Не удалось подтвердить по содержимому; расширение: "+f.expectedExt+".");else if(allowed.length&&!allowed.includes(f.format))add("fail","Формат",f.format+", допускается "+allowed.join(", ")+".");else add(allowed.length?"ok":"info","Формат",f.format+".");}
 if(f.format&&f.expectedExt&&f.format!==f.expectedExt)add("fail","Расширение",f.expectedExt+" не соответствует содержимому "+f.format+".");
 if(f.unsupported)add("review","Поддержка формата","Для EPS доступны проверка сигнатуры и веса. Нативный AI требует PDF-совместимой копии. Для проверки обреза и вылетов экспортируй PDF.");
 const mult={KB:1000,MB:1e6,KiB:1024,MiB:1048576};
 if(r.max!==""){const max=num(r.max)*mult[r.weightUnit];if(!Number.isFinite(max)||max<=0)add("review","Лимит веса","Введите корректный лимит.");else add(f.weight<=max?"ok":"fail","Вес файла",str(f.weight)+" байт из "+str(max)+" допустимых.");}
 else add("info","Вес файла",str(f.weight)+" байт. Лимит не указан.");
 const dims=dim(r.dimensions);
 if(r.dimensions){
  if(!dims.length||!r.unit)add("review","Размер","Укажите корректную пару размеров и единицу.");
  else if(r.unit==="px"&&!f.sheets&&f.w>0){
   add(dims.some(([x,y])=>x===f.w&&y===f.h)?"ok":"fail","Размер в пикселях",f.w+" × "+f.h+" px; ожидалось "+r.dimensions+".");
  }else if(r.unit==="mm"&&f.sheets){
   if(!f.sheets.length)add("review","Размер","В PDF нет страниц.");
   f.sheets.forEach((p,i)=>{const t="Обрезной размер / стр. "+(i+1);if(p.trimOutside)add("fail",t,"Обрезная рамка выходит за физическую границу страницы PDF.");else if(p.w===null)add("review",t,"TrimBox не задан явно. Не подставляем размер целого листа.");else add(dims.some(([x,y])=>Math.abs(x-p.w)<=.1&&Math.abs(y-p.h)<=.1)?"ok":"fail",t,str(p.w)+" × "+str(p.h)+" мм; ожидалось "+r.dimensions+" мм.");});
  }else add("review","Размер","Нельзя подтвердить физический обрезной размер. Для проверки нужен PDF с явно заданным TrimBox.");
 }else if(f.w)add("info","Размер в пикселях",f.w+" × "+f.h+" px. Обрезной размер не задан.");
 else if(f.sheets)f.sheets.forEach((p,i)=>{
  if(p.trimOutside)add("fail","Обрезная рамка / стр. "+(i+1),"TrimBox выходит за пределы страницы.");
  else add(p.w===null?"review":"info","Обрезной размер / стр. "+(i+1),p.w===null?"Явная обрезная рамка TrimBox отсутствует.":str(p.w)+" × "+str(p.h)+" мм. Сверь с размером изделия.");
 });
 if(r.pages){const n=num(r.pages);add(!f.sheets||!Number.isInteger(n)||n<=0?"review":f.sheets.length===n?"ok":"fail","Количество страниц",f.sheets?"В файле "+f.sheets.length+"; указано "+r.pages+".":"Применимо к PDF.");}
 if(r.bleed){const limits=interval(r.bleed);if(!f.sheets?.length||!limits||limits[1]!==null&&limits[1]<limits[0])add("review","Вылеты","Нужен PDF с явными границами и корректным числом или диапазоном в мм.");
  else f.sheets.forEach((p,i)=>{const title="Вылеты / стр. "+(i+1);if(p.bleedOutside||p.trimOutside){add("fail",title,"Рамка вылетов или обреза выходит за физическую границу страницы PDF (MediaBox). Проверь настройки экспорта.");return;}
   if(p.bleedMissesTrim){add("fail",title,"Рамка вылетов не охватывает обрезной размер. Проверь настройки экспорта.");return;}
   if(!p.edges){add("review",title,"Нет явных TrimBox и/или BleedBox.");return;}
   const valid=p.edges.every(x=>x>=limits[0]-.005&&(limits[1]===null||x<=limits[1]+.005));
   const n=p.angle?" (оси PDF до поворота)":"";
   const names=["слева","справа","сверху","снизу"];
   const wrong=p.edges.flatMap((x,i)=>x<limits[0]-.005||limits[1]!==null&&x>limits[1]+.005?[names[i]+" "+str(x)+" мм"]:[]);
   const expected=limits[1]===null?"от "+str(limits[0]):str(limits[0])+"–"+str(limits[1]);
   add(valid?"ok":"fail",title,(valid?"Слева / справа / сверху / снизу"+n+": "+p.edges.map(str).join(" / ")+" мм. ":"Не по ТТ"+n+": "+wrong.join(", ")+". ")+"Требуется "+expected+" мм. Проверены рамки, не заполнение фоном.");
  });
 }
 if(!r.bleed&&f.sheets)f.sheets.forEach((p,i)=>{
  const title="Вылеты / стр. "+(i+1);
  if(p.bleedOutside||p.trimOutside||p.bleedMissesTrim)add("fail",title,"Рамки обреза или вылетов выходят за допустимые границы PDF.");
  else if(p.edges)add("info",title,"По рамкам PDF: "+p.edges.map(str).join(" / ")+" мм (слева / справа / сверху / снизу). Норму уточни в ТТ; заполнение фоном не измерено.");
  else add("review",title,"Не заданы отдельные рамки обреза и вылетов либо в ТТ нет нормы.");
 });
 if(!f.sheets&&f.w&&f.h&&dims.length===1&&r.unit==="mm"){
  const [w,h]=dims[0];
  if(w>0&&h>0&&Math.abs((f.w/f.h)/(w/h)-1)<.03){
   const dx=f.w*25.4/w,dy=f.h*25.4/h;
   add("info","Разрешение растра при размере из ТТ","Около "+str(dx)+" × "+str(dy)+" ppi при размере "+w+" × "+h+" мм, если изображение занимает весь указанный формат без дополнительного масштабирования. Это расчёт, а не гарантия качества.");
  } else add("review","Разрешение растра","Пропорции или масштаб печати не совпадают с указанным размером; эффективное разрешение нельзя определить однозначно.");
 }
 if(f.fontAudit){
  const q=f.fontAudit;
  if(q.unembedded.length)add("review","Шрифты в PDF","В ресурсах PDF найдены шрифты без встроенного файла: "+q.unembedded.slice(0,12).join(", ")+(q.unembedded.length>12?" и другие":"")+". Некоторые ресурсы могут не использоваться. Проверь шрифты в исходнике и Acrobat.");
  else if(q.names.length)add("info","Шрифты в PDF","В "+q.names.length+" объявленных ресурсах явных невстроенных шрифтов не найдено. Это не доказывает, что весь текст готов к печати; проверь требования типографии.");
  if(!q.complete)add("review","Ресурсы шрифтов","Анализ ресурсов неполный. Проверь внедрение шрифтов вручную.");
 }
 if(r.safe)add("review","Безопасная зона","Отступ "+r.safe+" мм. Вручную сверьте положение текста, знаков и других важных элементов.");
 if(r.color)add(!f.color?"review":f.color===r.color?"ok":"fail","Цветовая модель",f.color?f.color+"; по ТТ: "+r.color+".":"Ожидается "+r.color+". Полная проверка цвета объектов, ICC и красок не выполняется.");
 if(!r.color&&f.color)add("info","Цветовая модель",f.color+". Требуемую модель уточни в типографии.");
 if(r.notes){
  const manual=[
   ["Разрешение изображений",/\b(?:dpi|ppi)\b|разрешени[ея]/iu,"Проверь эффективное разрешение изображений в масштабе печати."],
   ["Текст и шрифты",/в кривые|в кривых|шрифт/iu,"Проверь живой текст и требования к шрифтам."],
   ["Прозрачность и эффекты",/прозрачност|растрирован|тени?\b/iu,"Проверь эффекты и прозрачность отдельно."],
   ["Цвет отдельных объектов",/grayscale|составным цветом|цветовой профиль|icc/iu,"Открой оригинальные ТТ: правила цвета могут различаться для фото, плашек и текста."],
   ["Лицо и оборот",/лицо и оборот|лиц[ео]в[а-я]* и оборот/iu,"Сверь обе стороны. ТТ могут допускать отдельные файлы, поэтому число страниц не предполагалось."],
   ["Шаблон и линии реза",/фальц|кассет|рамку|отображать|штамп|биговк/iu,"Сверь развёртку и служебные линии с шаблоном типографии."],
   ["Версии и сжатие",/без сжатия|более ранние версии|cd[rд]\s*\(|pdf\/x/iu,"Список допустимых форматов не проверяет их версию, сжатие и стандарт PDF/X."]
  ];
  for(const [title,re,detail] of manual)if(re.test(r.notes))add("review",title,detail);
  add("review","Исходный текст ТТ","Сверь оставшиеся требования: не все пункты распознаются и проверяются автоматически.");
 }
 return out;
}
root.TT={defaults,presets,propose,inspect,validate};if(typeof module!=="undefined")module.exports=root.TT;
})(typeof globalThis!=="undefined"?globalThis:window);
