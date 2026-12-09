import {AppError} from '../../../lib/errors.js';
import type {DocumentExtractor} from '../documents.types.js';
import {TxtExtractor} from './txt.extractor.js';
import {PdfExtractor} from './pdf.extractor.js';
import {PptxExtractor} from './pptx.extractor.js';

export class ExtractorRegistry {
  private readonly extractors=new Map<string,DocumentExtractor>();
  constructor(){this.register('text/plain',new TxtExtractor());this.register('application/pdf',new PdfExtractor());this.register('application/vnd.openxmlformats-officedocument.presentationml.presentation',new PptxExtractor());}
  register(mime:string,extractor:DocumentExtractor){this.extractors.set(mime,extractor);}
  has(mime:string){return this.extractors.has(mime);}
  get(mime:string){const extractor=this.extractors.get(mime);if(!extractor)throw new AppError(503,'PROVIDER_UNAVAILABLE','Document extraction is not available for this file type yet.');return extractor;}
}
export const extractorRegistry=new ExtractorRegistry();
