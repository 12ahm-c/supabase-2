import type {DocumentExtractor,ExtractRequest,ExtractionResult} from '../documents.types.js';
import {ExtractionError} from '../documents.types.js';
export class TxtExtractor implements DocumentExtractor {
  readonly fileType='txt' as const;
  async extract({bytes}:ExtractRequest):Promise<ExtractionResult>{
    let text:string;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw new ExtractionError();}
    if(!text.trim())throw new ExtractionError();
    return {units:[{text,sourceRef:{kind:'text_location',page:null,slide:null,excerptId:null,excerpt:null,textOffset:0,url:null,note:null}}],extractedPages:0,readablePages:0,unreadablePages:0,unreadableNote:null};
  }
}
