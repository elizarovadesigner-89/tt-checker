"use strict";
const $=id=>document.getElementById(id);
const fm=$("rules"), nodes=Object.keys(TT.defaults).filter(x=>x!=="notes");
const defaultHint="";
const states={ok:"Проходит",fail:"Исправить",review:"Не проверено автоматически",info:"Сведения"};
let selection=[],result=[],running=false,generation=0,lastScope="",lastEvidence=[];
function invalidate(){
 generation++;
 document.dispatchEvent(new CustomEvent("tt:invalidate"));
 $("reports").hidden=true;$("save").hidden=true;result=[];
}
function useRules(r){
 for(const k of nodes)fm.elements.namedItem(k).value=r[k]??"";
 $("notes").value=r.notes??"";invalidate();
}
function readRules(){
 const r={};for(const k of nodes)r[k]=fm.elements.namedItem(k).value.trim();r.notes=$("notes").value.trim();return r;
}
function setFiles(files, received=true){
 selection=Array.from(files);invalidate();$("list").replaceChildren();
 selection.forEach((f,index)=>{
  const li=document.createElement("li"),text=document.createElement("span"),remove=document.createElement("button");
  text.className="selectedFileName";text.textContent=f.name+" · "+new Intl.NumberFormat("ru").format(f.size)+" байт"+(f.size>50e6?" · превысил лимит 50 МБ":"");
  remove.type="button";remove.className="removeFile";remove.setAttribute("aria-label","Удалить "+f.name);remove.title="Удалить файл";
  remove.innerHTML='<svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 5.5 14.5 14.5M14.5 5.5 5.5 14.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  remove.addEventListener("click",()=>{setFiles(selection.filter((_,i)=>i!==index),false);const next=$("list").querySelectorAll(".removeFile");(next[Math.min(index,next.length-1)]||$("uploadIcon")).focus();});
  li.append(text,remove);$("list").append(li);
 });
 $("files").value="";
 $("check").disabled=!selection.length||running;
 $("msg").textContent=selection.length?"Файлов выбрано: "+selection.length+"."+(selection.length>20?" Лимит 20: "+(selection.length-20)+" не попадут в отчёт.":""):"";
 if(received&&selection.length)document.dispatchEvent(new CustomEvent("tt:received"));
}
$("preset").addEventListener("change",e=>{const preset=TT.presets[e.target.value];
 fm.elements.dimensions.value=preset?.dimensions??"";
 $("presetHint").textContent=$("brief").value.trim()?defaultHint:(preset?.hint??defaultHint);hideEvidence();invalidate();});
fm.addEventListener("submit",e=>{e.preventDefault();run();});
fm.addEventListener("input",invalidate); $("notes").addEventListener("input",invalidate);
let briefSheets=[],briefGeneration=0;
const evidenceLabels={formats:"Форматы",dimensions:"Размер",color:"Цвет",bleed:"Вылеты",safe:"Безопасная зона",pages:"Страницы",max:"Лимит веса"};
function hideEvidence(){$("evidenceWrap").hidden=true;$("evidence").replaceChildren();}
$("brief").addEventListener("input",()=>{hideEvidence();invalidate();$("parseMsg").textContent="";$("manualMode").checked=false;});
$("manualMode").addEventListener("change",()=>{invalidate();if($("manualMode").checked&&$("brief").value.trim())inspectBrief();});
function setBriefText(s){$("brief").value=s;$("manualMode").checked=false;hideEvidence();invalidate();}
$("briefSheet").addEventListener("change",e=>{
 setBriefText(briefSheets[Number(e.target.value)]?.text??"");
 $("parseMsg").textContent="Лист выбран. Можно проверять макет.";
});
$("txtfile").addEventListener("change",async e=>{
 const f=e.target.files[0];if(!f)return;const g=++briefGeneration;
 $("parseMsg").textContent="Читаю документ локально…";$("sheetPicker").hidden=true;
 try{
  const sheets=await readBrief(f);if(g!==briefGeneration)return;
  if(!sheets.some(x=>x.text.trim()))throw Error("Текст не найден. Скопируй нужные пункты вручную.");
  hideEvidence();briefSheets=sheets; $("briefSheet").replaceChildren();
  sheets.forEach((s,i)=>$("briefSheet").add(new Option(s.name,String(i))));
  setBriefText(sheets[0].text);$("sheetPicker").hidden=sheets.length<2;
  $("parseMsg").textContent=sheets.length>1?"Листы загружены. Выбери лист с требованиями.":"Документ загружен. Можно проверять макет.";
 }catch(err){if(g===briefGeneration)$("parseMsg").textContent=err instanceof Error?err.message:"Не получилось открыть документ.";}
});
function inspectBrief(){
 const input=$("brief").value.trim();
 if(!input){$("parseMsg").textContent="Сначала вставь ТТ или загрузи документ.";return null;}
 const p=TT.propose(input,$("preset").value);
 const r={...p.rules};
 const preset=TT.presets[$("preset").value];
 if(!r.dimensions&&!p.sizeUnresolved&&preset?.dimensions){
  r.dimensions=preset.dimensions;
  p.evidence.push({key:"dimensions",value:r.dimensions,lines:["Номинальный размер из выбранного формата. В тексте отдельный размер не найден."]});
 }
 useRules(r);
 $("parseMsg").textContent=[p.evidence.length?"Правила извлечены автоматически. Ничего заполнять не нужно.":"Автоматические правила из текста не извлечены.",...p.alerts].join(" ");
 return {rules:r,alerts:p.alerts,evidence:p.evidence};
}
$("files").addEventListener("change",e=>setFiles(e.target.files));
for(const n of ["dragover","dragenter","dragleave","drop"])$("drop").addEventListener(n,e=>{
 e.preventDefault();$("drop").classList.toggle("drag",n==="dragover"||n==="dragenter");if(n==="drop")setFiles(e.dataTransfer.files);
});
function node(tag,txt,cls){const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;}
const checklistItems=[
 ["format","Формат и вылеты","Убедись, что размер верный, фон и элементы выходят за линию реза. Вылеты — по ТТ, не по привычке."],
 ["safe","Безопасная зона","Важный текст, логотипы, номера и QR-коды внутри безопасного поля. Часто 3–5 мм; точное значение зависит от реза и сгиба."],
 ["color","Цвет","Сверь нужную модель CMYK / RGB / Pantone и профиль с типографией. Цвет на экране не гарантирует совпадения с отпечатком."],
 ["dpi","Разрешение графики","Проверь эффективное разрешение в конечном размере печати. Для листовой продукции часто 300 ppi; для широкого формата нормы другие."],
 ["fonts","Шрифты и черный текст","Внутри PDF шрифты внедрены или текст переведен в кривые по ТТ. Для мелкого черного текста уточни правило 100% K."],
 ["finish","Отделка и вырубка","Если нужна отделка, сверь CutContour, плашки лака, биговку, слои, отсутствие лишних заливок и замкнутость контуров."],
 ["copy","Текст и данные","Проверь орфографию, даты, QR-коды, ссылки и телефоны. Автоматическая предпечатная проверка не оценивает их смысл."]
];
function makeChecklist(file){
 const box=node("details",null,"manualChecklist"),summary=node("summary","Ручной чек-лист перед печатью · 0 из 7");
 box.append(summary,node("p","Отметь пункты после самостоятельной проверки. Для неприменимых пунктов выбери «Не нужно». Эти отметки не меняют автоматический отчет.","checkIntro"));
 const rows=node("div",null,"checkItems");
 file.manualChecks=Object.fromEntries(checklistItems.map(([key])=>[key,"pending"]));
 const update=()=>{const done=Object.values(file.manualChecks).filter(x=>x!=="pending").length;summary.textContent="Ручной чек-лист перед печатью · "+done+" из "+checklistItems.length};
 checklistItems.forEach(([key,title,detail])=>{
  const row=node("div",null,"manualCheckRow"),copy=node("div");copy.append(node("strong",title),node("p",detail));
  const select=node("select",null,"manualChoice");select.setAttribute("aria-label",title+": ручная проверка");
  select.append(new Option("Не проверено","pending"),new Option("Проверено","done"),new Option("Не нужно","na"));
  select.addEventListener("change",()=>{file.manualChecks[key]=select.value;row.dataset.manualState=select.value;update()});
  row.append(copy,select);rows.append(row);
 });box.append(rows);return box;
}
function render(res,scope,evidence){
 $("result").replaceChildren();
 $("reportScope").textContent=scope;
 $("evidence").replaceChildren();
 for(const {key,lines,value} of evidence)$("evidence").append(node("li",(evidenceLabels[key]??key)+" · "+value+" ← "+lines.join(" / ")));
 $("evidenceWrap").hidden=!evidence.length;
 for(const f of res){
  const s=node("article",null,"resultFile");s.append(node("h3",f.name));const fail=f.rows.filter(x=>x.status==="fail").length, review=f.rows.filter(x=>x.status==="review").length, ok=f.rows.filter(x=>x.status==="ok").length;
  s.append(node("p",fail?"Есть расхождения с ТТ":review?"Есть пункты, не проверенные автоматически":ok?"По проверенным параметрам расхождений нет":"Недостаточно правил для проверки","verdict"));
  s.append(node("p","Исправить: "+fail+" · Не проверено автоматически: "+review+" · Пройдено: "+ok,"sub"));
  for(const a of [...f.rows].sort((a,b)=>["fail","review","ok","info"].indexOf(a.status)-["fail","review","ok","info"].indexOf(b.status))){const row=node("div",null,"statusRow");row.append(node("strong",states[a.status],a.status),node("div",a.title+": "+a.detail));s.append(row);}
  if(f.notes){const d=node("details");d.append(node("summary","Исходные требования / ручная проверка"),node("p",f.notes,"brieflines"));s.append(d);}
  s.append(makeChecklist(f));
  $("result").append(s);
 }
 $("reports").hidden=false;$("save").hidden=false;$("reportTitle").focus();
}
async function run(){
 if(!selection.length||running)return;
 const manual=$("manualMode").checked;
 const auto=!manual&&$("brief").value.trim()?inspectBrief():null;
 const r=auto?.rules??(manual?readRules():{...TT.defaults,...TT.presets[$("preset").value]});
 const excluded=Math.max(0,selection.length-20);
 const scope=(auto?"Проверены только поддерживаемые требования, распознанные из ТТ.":manual?"Использованы параметры из ручного режима.":"ТТ не добавлены. Сверка ограничена свойствами файла"+(r.dimensions?" и номинальным размером выбранного формата.":"."))+(excluded?" Выбрано "+selection.length+" файлов: "+excluded+" не обработано из-за лимита 20.":"");
 const gen=++generation,out=[];running=true;
 $("check").disabled=true;$("reports").hidden=true;$("msg").textContent="Проверяю локально…";
 for(const f of selection.slice(0,20)){
  try{
   if(f.size>50e6)throw Error("Лимит этого инструмента — 50 МБ на файл. Его можно уменьшить или проверить отдельно.");
   const found=await TT.inspect(f,window.PDFLib);
   const rows=TT.validate(found,r);
   for(const note of auto?.alerts??[])rows.unshift({status:"review",title:"Уточнить по ТТ",detail:note});
   out.push({name:f.name,rows,notes:r.notes});
  }catch(e){
   out.push({name:f.name,rows:[{status:"review",title:"Не удалось прочитать файл",detail:f.size>50e6?e.message:"Файл может быть повреждён, защищён паролем или не поддерживаться."}],notes:r.notes});
  }
 }
 running=false;$("check").disabled=!selection.length;
 if(gen===generation){result=out;lastScope=scope;lastEvidence=auto?.evidence??[];render(out,lastScope,lastEvidence);document.dispatchEvent(new CustomEvent("tt:result",{detail:{success:!excluded&&out.length>0&&out.every(f=>f.rows.some(row=>row.status==="ok")&&f.rows.every(row=>row.status!=="fail"&&(row.status!=="review"||row.title==="Исходный текст ТТ")))}}));$("msg").textContent="Проверено файлов: "+out.length+"."+(selection.length>20?" За один раз читаются первые 20.":"");}
 else $("msg").textContent="Параметры изменились. Запусти проверку снова.";
}
$("check").addEventListener("click",run);
$("save").addEventListener("click",()=>{
 const report=result.map(f=>f.name+"\n"+f.rows.map(x=>states[x.status]+" | "+x.title+": "+x.detail).join("\n")+(f.notes?"\nТТ/вручную:\n"+f.notes:"")+"\n\nРучной чек-лист:\n"+checklistItems.map(([key,title])=>title+" — "+({done:"Проверено дизайнером",na:"Не применимо",pending:"Не проверено"}[f.manualChecks?.[key]||"pending"])).join("\n")).join("\n\n");
 const url=URL.createObjectURL(new Blob(["\uFEFF","Отчёт ТТ-чекера\n",lastScope,"\n\n",lastEvidence.map(x=>(evidenceLabels[x.key]??x.key)+": "+x.value+" ← "+x.lines.join(" / ")).join("\n"),"\n\n",report],{type:"text/plain;charset=utf-8"}));const a=node("a");a.href=url;a.download="tt-report.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$("reset").addEventListener("click",()=>{
 const input=$("files");
 input.value="";
 input.click();
});
