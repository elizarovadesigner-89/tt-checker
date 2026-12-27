const assert=require('node:assert/strict'),TT=require('../checker.js'),PDF=require('../vendor/pdf-lib.min.js');
(async()=>{
 const doc=await PDF.PDFDocument.create();const p=doc.addPage([200,100]);const font=await doc.embedFont(PDF.StandardFonts.Helvetica);p.drawText('Example',{font,x:12,y:30});const bytes=await doc.save();
 const data=await TT.inspect({name:'example.pdf',size:bytes.length,arrayBuffer:async()=>bytes.buffer},PDF);
 assert(data.fontAudit.names.includes('Helvetica'));assert(data.fontAudit.unembedded.includes('Helvetica'));
 assert(TT.validate(data,TT.defaults).some(r=>r.title==='Шрифты в PDF'&&r.status==='review'));
 const image={format:'PNG',name:'image.png',expectedExt:'PNG',w:1200,h:600,weight:40000,color:'RGB'};
 const rows=TT.validate(image,{...TT.defaults,dimensions:'101.6 × 50.8',unit:'mm'});
 assert(rows.find(r=>r.title==='Разрешение растра при размере из ТТ').detail.includes('300 × 300 ppi'));
 assert(rows.some(r=>r.title==='Цветовая модель'&&r.status==='info'));
 console.log('Additional PDF font-resource and raster-resolution checks passed');
})()
