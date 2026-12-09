import test from 'node:test';
import assert from 'node:assert/strict';
import {PdfExtractor} from './pdf.extractor.js';

function onePagePdf(text:string){
  const stream=`BT /F1 12 Tf 50 700 Td (${text.replace(/[()\\]/g,'\\$&')}) Tj ET`;
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`
  ];let pdf='%PDF-1.4\n';const offsets=[0];for(let index=0;index<objects.length;index++){offsets.push(Buffer.byteLength(pdf));pdf+=`${index+1} 0 obj\n${objects[index]}\nendobj\n`;}const xref=Buffer.byteLength(pdf);pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;for(const offset of offsets.slice(1))pdf+=`${String(offset).padStart(10,'0')} 00000 n \n`;pdf+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;return Buffer.from(pdf);
}

test('PDF extraction preserves readable text and page references',async()=>{
  const result=await new PdfExtractor().extract({bytes:onePagePdf('Traceable PDF text'),maxPages:10});
  assert.equal(result.extractedPages,1);assert.equal(result.readablePages,1);assert.equal(result.unreadablePages,0);assert.match(result.units[0].text,/Traceable PDF text/);assert.equal(result.units[0].sourceRef.kind,'page');assert.equal(result.units[0].sourceRef.page,1);
});

test('corrupt PDF fails with a safe extraction error',async()=>{
  await assert.rejects(()=>new PdfExtractor().extract({bytes:Buffer.from('not a pdf'),maxPages:10}),/file could not be read/i);
});
