import {randomUUID} from 'node:crypto';
import {AppError} from '../../lib/errors.js';
import {adminClient} from '../../lib/supabase.js';
import {env} from '../../config.js';
import {AnalysisOutputSchema} from './schemas.js';
import {ExtractionError} from './documents.types.js';
import type {TextUnit} from './documents.types.js';
import {extractorRegistry} from './extractors/registry.js';

export async function processAnalysis(projectId:string,userId:string){
  const {data:project,error}=await adminClient.from('projects').select('*').eq('id',projectId).maybeSingle();
  if(error||!project||project.user_id!==userId)throw new AppError(404,'NOT_FOUND','Project not found.');
  let units:TextUnit[];let stats={extractedPages:0,readablePages:0,unreadablePages:0,unreadableNote:null as string|null};let persistedText=project.extracted_text as string|null;
  if(project.original_file_path){
    const {data:file,error:fileError}=await adminClient.storage.from('project-documents').download(project.original_file_path);
    if(fileError||!file)throw new AppError(422,'EXTRACTION_FAILED','The file could not be read. Upload a readable PDF, PPTX, or TXT file.');
    const bytes=Buffer.from(await file.arrayBuffer());const extractor=extractorRegistry.get(project.file_type);
    let extracted;
    try { extracted=await extractor.extract({bytes,maxPages:env.MAX_DOCUMENT_PAGES}); }
    catch(error) { if(error instanceof ExtractionError) throw new AppError(422,'EXTRACTION_FAILED','The file could not be read. Upload a readable PDF, PPTX, or TXT file.'); throw error; }
    units=extracted.units;stats={extractedPages:extracted.extractedPages,readablePages:extracted.readablePages,unreadablePages:extracted.unreadablePages,unreadableNote:extracted.unreadableNote};persistedText=units.map(x=>x.text).join('\n\n');
  } else {
    if(!persistedText?.trim())throw new AppError(422,'EXTRACTION_FAILED','The file could not be read because this project has no text to analyze.');
    units=[{text:persistedText,sourceRef:{kind:'text_location',page:null,slide:null,excerptId:null,excerpt:null,textOffset:0,url:null,note:null}}];
  }
  const readableUnits=units.filter(unit=>unit.text.trim());if(!readableUnits.length)throw new AppError(422,'EXTRACTION_FAILED','The file could not be read.');
  const excerpts=readableUnits.slice(0,50).map(unit=>{const leading=unit.text.search(/\S/u);const start=Math.max(0,leading);let end=Math.min(unit.text.length,start+1200);if(end<unit.text.length){const boundary=unit.text.lastIndexOf(' ',end);if(boundary>start+200)end=boundary;}const text=unit.text.slice(start,end).trimEnd();const sourceRef={...unit.sourceRef,textOffset:unit.sourceRef.textOffset===null?null:unit.sourceRef.textOffset+start,excerptId:randomUUID(),excerpt:text};return{excerptId:sourceRef.excerptId,text,sourceRef};});
  const analysis=AnalysisOutputSchema.parse({summary:`Text extracted locally and ready for review. ${stats.readablePages} readable page(s) found.`,excerptCount:excerpts.length,excerpts,...stats});
  const {error:updateError}=await adminClient.from('projects').update({extracted_text:persistedText,analysis_json:analysis,processing_status:'analyzed',processing_error:null,updated_at:new Date().toISOString()}).eq('id',projectId).eq('user_id',userId).eq('processing_status','extracting');
  if(updateError)throw new Error('Analysis could not be saved.');
  return analysis;
}

export function assertDocumentExtractionReady(fileType:string|null){
  if(fileType&&fileType!=='text/plain'&&!extractorRegistry.has(fileType))throw new AppError(503,'PROVIDER_UNAVAILABLE','Document extraction is not enabled for this file type.');
}
export function assertAnalysisReady(fileType:string|null){
  if(!env.GROQ_MODEL||!env.GROQ_BASE_URL)throw new AppError(503,'PROVIDER_UNAVAILABLE','Document analysis is not configured. Configure the Groq model and API URL.');
  assertDocumentExtractionReady(fileType);
}
