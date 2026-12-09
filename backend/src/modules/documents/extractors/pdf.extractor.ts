import type {DocumentExtractor,ExtractRequest,ExtractionResult,TextUnit} from '../documents.types.js';
import {ExtractionError} from '../documents.types.js';

export class PdfExtractor implements DocumentExtractor {
  readonly fileType='pdf' as const;
  async extract({bytes,maxPages}:ExtractRequest):Promise<ExtractionResult>{
    let task:any;
    try{
      const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
      task=pdfjs.getDocument({data:new Uint8Array(bytes),useSystemFonts:true,stopAtErrors:false});
      const document=await task.promise;const total=document.numPages as number;const units:TextUnit[]=[];let readablePages=0;
      for(let pageNumber=1;pageNumber<=Math.min(total,maxPages);pageNumber++){
        try{const page=await document.getPage(pageNumber);const content=await page.getTextContent();const text=content.items.filter((item:any)=>typeof item.str==='string').map((item:any)=>item.str).join(' ').trim();await page.cleanup();if(text){readablePages++;units.push({text,sourceRef:{kind:'page',page:pageNumber,slide:null,excerptId:null,excerpt:null,textOffset:null,url:null,note:null}});}}
        catch{/* A single broken or scanned page does not hide text from readable pages. */}
      }
      if(!units.length)throw new ExtractionError();
      const unreadablePages=Math.max(0,total-readablePages);let unreadableNote:string|null=null;
      if(total>maxPages)unreadableNote=`Only the first ${maxPages} of ${total} PDF pages were processed; remaining pages are outside the configured limit.`;
      else if(unreadablePages)unreadableNote='Some PDF pages yielded no readable text or could not be extracted. Scanned pages are not processed with OCR.';
      return {units,extractedPages:total,readablePages,unreadablePages,unreadableNote};
    }catch(error){if(error instanceof ExtractionError)throw error;throw new ExtractionError();}
    finally{try{await task?.destroy();}catch{/* Ignore cleanup failures after extraction. */}}
  }
}
