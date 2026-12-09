import test from 'node:test';
import assert from 'node:assert/strict';
import {TxtExtractor} from './txt.extractor.js';
import {ExtractionError} from '../documents.types.js';
test('extracts UTF-8 text with a source-location reference',async()=>{
  const result=await new TxtExtractor().extract({bytes:Buffer.from('A neutral text sample.','utf8'),maxPages:200});
  assert.equal(result.units[0].text,'A neutral text sample.');assert.equal(result.units[0].sourceRef.kind,'text_location');
  assert.equal(result.extractedPages,0);assert.equal(result.unreadablePages,0);
});
test('rejects empty and invalid UTF-8 input',async()=>{
  const extractor=new TxtExtractor();await assert.rejects(()=>extractor.extract({bytes:Buffer.alloc(0),maxPages:200}),ExtractionError);
  await assert.rejects(()=>extractor.extract({bytes:Buffer.from([0xff,0xfe]),maxPages:200}),ExtractionError);
});
