import path from 'node:path';
import {XMLParser} from 'fast-xml-parser';
import {unzipSync} from 'fflate';
import type {DocumentExtractor,ExtractRequest,ExtractionResult,TextUnit} from '../documents.types.js';
import {ExtractionError} from '../documents.types.js';

const maxArchiveEntries=5000,maxXmlBytes=8*1024*1024,maxSelectedXmlBytes=32*1024*1024;
const xmlParser=new XMLParser({ignoreAttributes:false,removeNSPrefix:false,processEntities:false,parseTagValue:false,parseAttributeValue:false});
const child=(value:any,name:string)=>value&&typeof value==='object'?Object.entries(value).find(([key])=>key.split(':').at(-1)===name)?.[1]:undefined;
const array=(value:any)=>value===undefined||value===null?[]:Array.isArray(value)?value:[value];
const attribute=(value:any,name:string)=>{const entry=value&&typeof value==='object'?Object.entries(value).find(([key])=>key.replace(/^@_/,'').split(':').at(-1)?.toLowerCase()===name.toLowerCase()):undefined;return typeof entry?.[1]==='string'?entry[1]:null;};
const xmlEntities:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
function decodeXml(value:string){return value.replace(/&(amp|lt|gt|quot|apos);/g,(_,name:string)=>xmlEntities[name]??name);}
function parseXml(bytes:Uint8Array){if(bytes.byteLength>maxXmlBytes)throw new ExtractionError('PPTX XML part is too large.');const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(/<!\s*(?:DOCTYPE|ENTITY)/i.test(xml))throw new ExtractionError('PPTX XML declarations are not supported.');return xmlParser.parse(xml);}
function collectText(value:any,out:string[]){if(Array.isArray(value)){for(const part of value)collectText(part,out);return;}if(!value||typeof value!=='object')return;for(const [key,part] of Object.entries(value)){if(key.split(':').at(-1)==='t'){for(const text of array(part))if(typeof text==='string'&&text.trim())out.push(decodeXml(text));}else collectText(part,out);}}

export class PptxExtractor implements DocumentExtractor {
  readonly fileType='pptx' as const;
  async extract({bytes,maxPages}:ExtractRequest):Promise<ExtractionResult>{
    try{
      let entries=0,selectedBytes=0;
      const files=unzipSync(bytes,{filter:(info)=>{
        if(++entries>maxArchiveEntries)throw new ExtractionError('PPTX contains too many archive entries.');
        const selected=info.name==='ppt/presentation.xml'||info.name==='ppt/_rels/presentation.xml.rels'||/^ppt\/slides\/slide\d+\.xml$/.test(info.name);
        if(selected){if(info.originalSize>maxXmlBytes||selectedBytes+info.originalSize>maxSelectedXmlBytes)throw new ExtractionError('PPTX slide XML exceeds the extraction limit.');selectedBytes+=info.originalSize;}
        return selected;
      }});
      const presentationBytes=files['ppt/presentation.xml'],relationshipsBytes=files['ppt/_rels/presentation.xml.rels'];if(!presentationBytes||!relationshipsBytes)throw new ExtractionError();
      const presentation=parseXml(presentationBytes),relationships=parseXml(relationshipsBytes);
      const presentationNode=child(presentation,'presentation'),slideList=child(presentationNode,'sldIdLst'),slideIds=array(child(slideList,'sldId'));
      const relationshipNode=child(relationships,'Relationships'),relationRows=array(child(relationshipNode,'Relationship'));
      const targets=new Map<string,string>();for(const relation of relationRows){const id=attribute(relation,'Id'),target=attribute(relation,'Target');if(id&&target)targets.set(id,target);}
      const slidePaths=slideIds.map((slide:any)=>{const relKey=slide&&typeof slide==='object'?Object.keys(slide).find(key=>key.toLowerCase().includes(':id')):undefined;const id=relKey?String(slide[relKey]):null;const target=id?targets.get(id):null;if(!target)return null;const normalized=target.startsWith('/')?path.posix.normalize(target.slice(1)):path.posix.normalize(path.posix.join('ppt',target));return /^ppt\/slides\/slide\d+\.xml$/.test(normalized)?normalized:null;});
      if(!slidePaths.length)throw new ExtractionError();const units:TextUnit[]=[];let readablePages=0;
      for(let index=0;index<Math.min(slidePaths.length,maxPages);index++){
        const slidePath=slidePaths[index];if(!slidePath)continue;const slideBytes=files[slidePath];if(!slideBytes)continue;
        try{const slide=parseXml(slideBytes),textParts:string[]=[];collectText(slide,textParts);const text=textParts.join(' ').trim();if(text){readablePages++;units.push({text,sourceRef:{kind:'slide',page:null,slide:index+1,excerptId:null,excerpt:null,textOffset:null,url:null,note:null}});}}catch{/* Preserve readable slides when an individual slide is malformed. */}
      }
      if(!units.length)throw new ExtractionError();const unreadablePages=Math.max(0,slidePaths.length-readablePages);let unreadableNote:string|null=null;
      if(slidePaths.length>maxPages)unreadableNote=`Only the first ${maxPages} of ${slidePaths.length} presentation slides were processed; remaining slides are outside the configured limit.`;
      else if(unreadablePages)unreadableNote='Some presentation slides had no readable text or could not be extracted.';
      return {units,extractedPages:slidePaths.length,readablePages,unreadablePages,unreadableNote};
    }catch(error){if(error instanceof ExtractionError)throw error;throw new ExtractionError();}
  }
}
