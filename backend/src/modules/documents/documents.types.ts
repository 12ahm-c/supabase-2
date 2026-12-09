import type { z } from 'zod';

export type SourceRef={kind:'page'|'slide'|'excerpt'|'text_location'|'url'|'user_added';page:number|null;slide:number|null;excerptId:string|null;excerpt:string|null;textOffset:number|null;url:string|null;note:string|null};
export type TextUnit={text:string;sourceRef:SourceRef};
export type ExtractionResult={units:TextUnit[];extractedPages:number;readablePages:number;unreadablePages:number;unreadableNote:string|null};
export type ExtractRequest={bytes:Buffer;maxPages:number};
export interface DocumentExtractor { readonly fileType:'pdf'|'pptx'|'txt'; extract(request:ExtractRequest):Promise<ExtractionResult>; }
export type AnalysisOutput=z.infer<typeof import('./schemas.js').AnalysisOutputSchema>;

export class ExtractionError extends Error { constructor(message='The file could not be read.') { super(message); this.name='ExtractionError'; } }
