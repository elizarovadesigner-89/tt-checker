"use strict";
window.readBrief=async function(file){
 const ext=file.name.split(".").pop().toLowerCase();
 if(ext==="txt"){
  if(file.size>500000)throw new Error("TXT слишком большой. Вставь только нужные пункты.");
  return [{name:"Текстовый файл",text:(await file.text()).slice(0,75000)}];
 }
 if(ext==="doc")throw new Error("Старый формат DOC: сохрани как DOCX или вставь нужный текст.");
 if(!["docx","xlsx"].includes(ext))throw new Error("Поддерживаются TXT, DOCX и XLSX.");
 if(file.size>10e6)throw new Error("Лимит для документа — 10 МБ. Вставь нужный текст вручную.");
 if(!window.fflate)throw new Error("Не загрузился модуль чтения документов.");
 const input=new Uint8Array(await file.arrayBuffer());let budget=20e6,tooLarge=false;
 const files=fflate.unzipSync(input,{filter(entry){
  const nm=entry.name;const match=ext==="docx"?nm==="word/document.xml":/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(nm);
  if(!match)return false;
  if(!Number.isFinite(entry.originalSize)||entry.originalSize>6e6||entry.originalSize>budget){tooLarge=true;return false;}
  budget-=entry.originalSize;return true;
 }});
 if(tooLarge)throw new Error("В документе слишком много данных. Вставь нужные пункты текстом.");
 function xmlAt(path,optional=false){
  if(!files[path]){if(optional)return null;throw new Error("Не найден раздел документа: "+path);}
  const s=new TextDecoder().decode(files[path]);
  if(/<!DOCTYPE/i.test(s))throw new Error("Документ содержит неподдерживаемый XML.");
  const d=new DOMParser().parseFromString(s,"application/xml");
  if(d.querySelector("parsererror"))throw new Error("Не читается содержимое документа.");
  return d;
 }
 const all=(p,k)=>p?[...p.getElementsByTagNameNS("*",k)]:[];
 const join=(p,x="t")=>all(p,x).map(t=>t.textContent).join("");
 if(ext==="docx"){
  const skip=all(xmlAt("word/document.xml"),"p").slice(0,500);
  return [{name:"Текст DOCX",text:skip.map(p=>join(p)).filter(Boolean).join("\n").slice(0,75000)}];
 }
 const w=xmlAt("xl/workbook.xml"),rels=xmlAt("xl/_rels/workbook.xml.rels"),shared=all(xmlAt("xl/sharedStrings.xml",true),"si").map(n=>join(n));
 const rs=new Map(all(rels,"Relationship").filter(x=>x.getAttribute("TargetMode")!=="External").map(x=>[x.getAttribute("Id"),x.getAttribute("Target")]));
 return all(w,"sheet").slice(0,40).map(s=>{
  const id=s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id")||s.getAttribute("r:id");const target=rs.get(id)||"";
  const path=target.startsWith("/")?target.slice(1):"xl/"+target;
  if(!/^xl\/worksheets\/[^/]+\.xml$/.test(path))return null;
  const x=xmlAt(path,true);if(!x)return null;
  const text=all(x,"row").slice(0,450).map(row=>all(row,"c").slice(0,80).map(cell=>{
   const type=cell.getAttribute("t"),v=all(cell,"v")[0]?.textContent??"";
   return type==="s"?shared[Number(v)]??"":type==="inlineStr"?join(cell):type==="e"?"":v;
  }).filter(Boolean).join(" | ")).filter(Boolean).join("\n").slice(0,75000);
  return {name:s.getAttribute("name")||"Лист",text};
 }).filter(s=>s?.text);
};
