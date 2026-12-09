import {createHash} from 'node:crypto';
import type {MapItem,MapSnapshot} from './schemas.js';

const categories:[RegExp,MapItem['type'],number][]=[
  [/claim|objective|overall assessment/i,'claim',4],
  [/evidence/i,'evidence',3],
  [/assumption/i,'assumption',4],
  [/risk|weakness/i,'risk_constraint',4],
  [/contradiction/i,'contradiction',5],
  [/question|open|missing/i,'unknown',3]
];
const stableId=(value:string)=>{const b=createHash('sha256').update(value).digest().subarray(0,16);b[6]=(b[6]&0x0f)|0x50;b[8]=(b[8]&0x3f)|0x80;const h=b.toString('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;};
const words=(value:string)=>new Set(value.normalize('NFKC').toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[]);
function sourceRefsFor(text:string,excerpts:any[]){const target=words(text);return excerpts.map(x=>{const source=x?.sourceRef;if(!source)return null;const overlap=[...target].filter(word=>words(x.text||'').has(word)).length;return {source,overlap};}).filter((x:any)=>x&&x.overlap>0).sort((a:any,b:any)=>b.overlap-a.overlap).slice(0,3).map((x:any)=>x.source);}
export function projectAnalysisAsMap(projectId:string,analysis:any):MapSnapshot{
  const report=analysis?.projectAnalysis?.text;
  if(typeof report!=='string'||!report.trim())throw new Error('Structured project analysis is not available.');
  const excerpts=Array.isArray(analysis?.excerpts)?analysis.excerpts:[];
  const items:MapItem[]=[];let currentType:MapItem['type']='unknown';let importance=3;
  for(const raw of report.split(/\r?\n/)){
    const line=raw.trim();if(!line)continue;
    const heading=line.replace(/^#{1,3}\s*/,'').replace(/^\*\*(.+)\*\*:?$/,'$1').replace(/:$/,'');
    if(/^#{1,3}\s/.test(line)||(/^\*\*.+\*\*:?$/.test(line)&&line.length<100)||categories.some(([pattern])=>pattern.test(heading)&&heading.length<100)){
      const category=categories.find(([pattern])=>pattern.test(heading));if(category){currentType=category[1];importance=category[2];}continue;
    }
    const bullet=line.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);if(!bullet)continue;
    const text=bullet[1].trim();if(!text||/^(none|no items|nothing identified)\b/i.test(text))continue;
    const sourceRefs=sourceRefsFor(text,excerpts);const id=stableId(`${projectId}|${currentType}|${text}`);const status:MapItem['epistemicStatus']=currentType==='evidence'&&sourceRefs.length?'documented':'inferred';
    items.push({id,projectId,type:currentType,text,epistemicStatus:status,confidence:sourceRefs.length?0.72:0.55,importance,classificationRationale:`Identified in the ${currentType.replace('_',' ')} section of the project analysis.`,sourceRefs,claimType:currentType==='claim'?'outcome':null,evidenceType:currentType==='evidence'?'document text':null,sufficiency:currentType==='evidence'?'unknown':null,relatedItems:[],createdAt:'',updatedAt:''});
  }
  return {counts:items.reduce((counts,item)=>({...counts,[item.type]:(counts[item.type]||0)+1}),{} as Record<string,number>),items,relations:[]};
}
