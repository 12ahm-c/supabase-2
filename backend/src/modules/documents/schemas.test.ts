import test from 'node:test';
import assert from 'node:assert/strict';
import {AnalysisOutputSchema,AnalyzerCandidateSchema} from './schemas.js';
const ref={kind:'page',page:1,slide:null,excerptId:'00000000-0000-4000-8000-000000000001',excerpt:'Known source sentence.',textOffset:null,url:null,note:null};
test('accepts complete analysis output with explicit source references',()=>{
  const value={summary:'A short summary grounded in the provided file.',excerptCount:1,excerpts:[{excerptId:'00000000-0000-4000-8000-000000000001',text:'Known source sentence.',sourceRef:ref}],extractedPages:1,readablePages:1,unreadablePages:0,unreadableNote:null};
  assert.equal(AnalysisOutputSchema.parse(value).excerptCount,1);
});
test('rejects missing references and inconsistent extraction counts',()=>{
  assert.equal(AnalyzerCandidateSchema.safeParse({summary:'Summary',excerpts:[{text:'Unreferenced text'}]}).success,false);
  assert.equal(AnalysisOutputSchema.safeParse({summary:'Summary',excerptCount:1,excerpts:[],extractedPages:1,readablePages:2,unreadablePages:0,unreadableNote:null}).success,false);
});
