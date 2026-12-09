import test from 'node:test';
import assert from 'node:assert/strict';
import {chunkDocument} from './chunking.js';
test('chunks text without losing the source or anchor offsets',()=>{
  const source='First complete passage with known content. Second passage remains in order.';
  const chunks=chunkDocument([{text:source,sourceRef:{kind:'page',page:4,slide:null,excerptId:null,excerpt:null,textOffset:null,url:null,note:null}}],18);
  assert.ok(chunks.length>1);
  assert.equal(chunks.map(x=>x.text).join('').replace(/\s+/g,''),source.replace(/\s+/g,''));
  assert.ok(chunks.every(x=>x.sourceRefs.every(r=>r.kind==='page'&&r.page===4&&r.textOffset!==null)));
  const offsets=chunks.map(x=>x.sourceRefs[0].textOffset as number);assert.equal(offsets[0],0);assert.ok(offsets.every((n,i)=>i===0||n>offsets[i-1]));
});
test('rejects invalid chunk limits',()=>assert.throws(()=>chunkDocument([],0),RangeError));
