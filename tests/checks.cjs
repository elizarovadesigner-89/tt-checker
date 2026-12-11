const assert=require("node:assert/strict");
const TT=require("../checker.js"),PDF=require("../vendor/pdf-lib.min.js");
function f(name,bytes){return {name,size:bytes.length,arrayBuffer:async()=>Uint8Array.from(bytes).buffer};}
const r={...TT.defaults,formats:"PDF",unit:"mm",dimensions:"210 × 148",pages:"2",bleed:"3–5",color:"CMYK",safe:"5"};
async function doc(both){
 const d=await PDF.PDFDocument.create();const mm=72/25.4;
 for(let i=0;i<2;i++){
  const p=d.addPage([226*mm,164*mm]);
  if(i===0||both){p.setTrimBox(8*mm,8*mm,210*mm,148*mm);
   const left=i===0?3:2;p.setBleedBox((8-left)*mm,5*mm,(210+left+3)*mm,154*mm);}
 }
 return d.save();
}
(async()=>{
 const p=TT.propose("Формат: PNG, JPG\nРазмер: 85 × 200 см\nВес до 150 КБ\nВылеты: 3–5 мм");
 assert.equal(p.rules.weightUnit,"KB");assert.equal(p.rules.dimensions,"850 × 2000");assert.equal(p.rules.bleed,"3–5");assert.equal(p.rules.formats,"PNG, JPG");
 assert.equal(TT.propose("Вес до 16 МБ\nВес до 20 МБ").rules.max,"");
 assert.equal(TT.propose("Ролл-ап: 50 мм под кассету.").rules.bleed,"");
 assert.equal(TT.propose("Размер: 100 × 210 мм в сложенном виде").rules.dimensions,"");
 const rows=TT.validate(await TT.inspect(f("two.pdf",await doc(true)),PDF),r);
 assert.equal(rows.find(x=>x.title==="Вылеты / стр. 1").status,"ok");
 assert.equal(rows.find(x=>x.title==="Вылеты / стр. 2").status,"fail");
 assert.equal(rows.find(x=>x.title==="Цветовая модель").status,"review");
 assert.equal(rows.find(x=>x.title==="Количество страниц").status,"ok");
 const incomplete=TT.validate(await TT.inspect(f("two.pdf",await doc(false)),PDF),r);
 assert.equal(incomplete.find(x=>x.title==="Обрезной размер / стр. 2").status,"review");
 assert.equal(incomplete.find(x=>x.title==="Вылеты / стр. 2").status,"review");
 const ai=await TT.inspect(f("compatible.ai",await doc(true)),PDF);
 assert.equal(ai.pdfCompatible,true);
 assert.equal(TT.validate({format:"PNG",w:320,h:480,weight:150001,expectedExt:"PNG",color:"RGB"},{...TT.defaults,max:"150",weightUnit:"KB"}).find(x=>x.title==="Вес файла").status,"fail");
 assert.match(rows.find(x=>x.title==="Вылеты / стр. 2").detail,/слева 2 мм.*3–5/);
 const lower=TT.validate(await TT.inspect(f("two.pdf",await doc(true)),PDF),{...r,pages:"",bleed:"2"});
 assert.equal(lower.find(x=>x.title==="Вылеты / стр. 2").status,"ok");
 assert(!lower.some(x=>x.title==="Количество страниц"));
 assert.equal(TT.propose("Вылеты: не менее 2 мм\nРекомендуемые вылеты: 3 мм").rules.bleed,"2");
 assert.equal(TT.propose("Обрезной размер: 90 × 50 мм\nРазмер: 100 × 200 мм").rules.dimensions,"");
 assert.equal(TT.presets.card.dimensions,"90 × 50; 50 × 90");
 assert.equal(TT.presets.a0.dimensions,"841 × 1189; 1189 × 841");
 assert.equal(TT.presets.roll85.dimensions,"");
 assert.equal(TT.presets.pop43.dimensions,"");
 const eps=await TT.inspect(f("sample.eps",Buffer.from("%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 100 100")),PDF);
 assert.equal(eps.format,"EPS");
 assert.equal(eps.unsupported,true);
 const q=TT.propose(`**Шаблоны**
[Евробуклет А4](https://example.test/template.pdf)

**Форматы файлов&#xA0;**
PDF, EPS, CDR (2020 или более ранние версии).
TIFF, JPG (без сжатия).

**Цветовая модель**
CMYK
- Черно-белые изображения перевести в режим Grayscale.
- Чёрные плашки лучше делать составным цветом.
- Разрешение растровых изображений не менее 300 dpi в масштабе 1:1.
- Весь текст должен быть переведён в кривые.
- Эффекты и прозрачность должны быть растрированы.
- Вылеты 3-5 мм с каждой стороны.
- Влёты не ближе 3-5 мм к линии реза.
- Лицо и оборот на отдельных страницах или в разных файлах.`);
 assert.equal(q.rules.formats,"PDF, EPS, CDR, TIFF, JPG");
 assert.equal(q.rules.color,"CMYK");
 assert.equal(q.rules.bleed,"3-5");assert.equal(q.rules.safe,"3-5");
 assert.equal(q.rules.pages,"");assert.equal(q.rules.dimensions,"");
 assert(q.evidence.some(x=>x.key==="formats"&&x.lines.length===2));
 assert(q.alerts.some(x=>x.includes("не анализирует")));
 assert.equal(TT.propose("Формат: PDF, JPEG не принимаем").rules.formats,"");
 const qRows=TT.validate(await TT.inspect(f("two.pdf",await doc(true)),PDF),q.rules);
 for(const title of ["Разрешение изображений","Текст и шрифты","Прозрачность и эффекты","Цвет отдельных объектов","Лицо и оборот","Версии и сжатие"])assert(qRows.some(x=>x.title===title&&x.status==="review"),title);
 const table="Формат листовки Ориентация Размер листовки, мм\nпосле обреза\nA5 Гор. 210x148\nА4 Верт. 210x297\nА3 Гор. 420x297";
 const tableBrief="Форматы файлов\nPDF\n"+table+"\nВылеты: 3 мм\nЦветовая модель\nCMYK";
 const a4=TT.propose(tableBrief,"a4");
 assert.equal(a4.rules.dimensions,"210 × 297");
 assert.equal(a4.rules.bleed,"3");
 assert.equal(a4.rules.color,"CMYK");
 assert.deepEqual(a4.evidence.find(x=>x.key==="dimensions").lines,["А4 Верт. 210x297"]);
 assert.equal(TT.propose(tableBrief,"a5").rules.dimensions,"210 × 148");
 assert.equal(TT.propose(tableBrief,"a6").sizeUnresolved,true);
 assert.equal(TT.propose(tableBrief).sizeUnresolved,true);
 const conflicting=TT.propose(table.replace("А3 Гор.","А4 Гор."),"a4");
 assert.equal(conflicting.rules.dimensions,"");
 assert.match(conflicting.alerts.join(" "),/разных размеров/);
 assert.equal(TT.propose("Вылеты по шаблону","a4").alerts.some(x=>x.includes("Вылеты не проверены")),true);
 const mixed=TT.propose("Вылеты 3 мм, безопасное поле 5 мм\nПредельный вес файла: 20 МБ");
 assert.equal(mixed.rules.bleed,"3");assert.equal(mixed.rules.safe,"5");
 assert.equal(mixed.rules.max,"20");assert.equal(mixed.rules.weightUnit,"MB");
 assert.equal(TT.propose("Логотип не ближе 5 мм от линии реза").rules.safe,"5");
 assert.equal(TT.propose("Вылеты не менее 2 мм, рекомендуется 3 мм").rules.bleed,"2");
 assert.equal(TT.propose("Вылеты не нужны.").alerts.length,0);
 const per=TT.propose("А4: 210 × 297 мм, вылеты 3 мм\nА3: 297 × 420 мм, вылеты 5 мм","a4");
 assert.equal(per.rules.dimensions,"210 × 297");
 assert.equal(per.rules.bleed,"3");
 const inconsistent=TT.propose("А4: 210 × 297 мм, вылеты 3 мм\nА3: 297 × 420 мм, вылеты 5 мм\nВылеты: 4 мм","a4");
 assert.equal(inconsistent.rules.bleed,"");
 assert.match(inconsistent.alerts.join(" "),/противоречат/);
 const invalid=await PDF.PDFDocument.create(),k=72/25.4;
 const ip=invalid.addPage([210*k,297*k]);ip.setTrimBox(0,0,210*k,297*k);ip.setBleedBox(-3*k,-3*k,216*k,303*k);
 const inv=TT.validate(await TT.inspect(f("outside.pdf",await invalid.save()),PDF),r);
 assert.equal(inv.find(x=>x.title==="Вылеты / стр. 1").status,"fail");
 assert.match(inv.find(x=>x.title==="Вылеты / стр. 1").detail,/MediaBox/);
 console.log("Print preflight checks passed");
})().catch(e=>{console.error(e);process.exitCode=1;});
