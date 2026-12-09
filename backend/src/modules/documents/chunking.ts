import type {TextUnit} from './documents.types.js';
export type DocumentChunk={text:string;sourceRefs:TextUnit['sourceRef'][];segments:{text:string;sourceRef:TextUnit['sourceRef']}[]};
export function chunkDocument(units:TextUnit[],maxChars=12000):DocumentChunk[]{
  if(!Number.isInteger(maxChars)||maxChars<1)throw new RangeError('maxChars must be a positive integer');
  const chunks:DocumentChunk[]=[];let current='';let refs:TextUnit['sourceRef'][]=[];let segments:DocumentChunk['segments']=[];
  const flush=()=>{if(current){chunks.push({text:current,sourceRefs:refs,segments});current='';refs=[];segments=[];}};
  for(const unit of units){let offset=0;while(offset<unit.text.length){const remaining=maxChars-current.length-(current?1:0);if(remaining<=0)flush();const cap=Math.max(1,maxChars-current.length-(current?1:0));let end=Math.min(unit.text.length,offset+cap);if(end<unit.text.length){const boundary=unit.text.lastIndexOf(' ',end);if(boundary>offset)end=boundary;}
      const piece=unit.text.slice(offset,end);if(!piece){end=Math.min(unit.text.length,offset+cap);}
      const actual=unit.text.slice(offset,end);if(current)current+='\n';current+=actual;const ref={...unit.sourceRef,textOffset:unit.sourceRef.textOffset===null?(unit.sourceRef.kind==='page'||unit.sourceRef.kind==='slide'?offset:null):unit.sourceRef.textOffset+offset,excerpt:actual.slice(0,300)};refs.push(ref);segments.push({text:actual,sourceRef:ref});offset=end;if(current.length>=maxChars)flush();}}
  flush();return chunks;
}
