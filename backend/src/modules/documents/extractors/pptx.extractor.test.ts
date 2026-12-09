import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {PptxExtractor} from './pptx.extractor.js';

function twoSlideDeck(){return Buffer.from(zipSync({
  'ppt/presentation.xml':strToU8('<p:presentation xmlns:p="p" xmlns:r="r"><p:sldIdLst><p:sldId id="257" r:id="rId2"/><p:sldId id="256" r:id="rId1"/></p:sldIdLst></p:presentation>'),
  'ppt/_rels/presentation.xml.rels':strToU8('<Relationships><Relationship Id="rId1" Target="slides/slide1.xml"/><Relationship Id="rId2" Target="slides/slide2.xml"/></Relationships>'),
  'ppt/slides/slide1.xml':strToU8('<p:sld xmlns:p="p" xmlns:a="a"><p:spTree><a:t>Slide one</a:t></p:spTree></p:sld>'),
  'ppt/slides/slide2.xml':strToU8('<p:sld xmlns:p="p" xmlns:a="a"><p:spTree><a:t>Slide two</a:t></p:spTree></p:sld>')
}));}

test('PPTX extraction follows presentation relationships and preserves slide refs',async()=>{
  const result=await new PptxExtractor().extract({bytes:twoSlideDeck(),maxPages:10});
  assert.deepEqual(result.units.map(unit=>unit.text),['Slide two','Slide one']);assert.deepEqual(result.units.map(unit=>unit.sourceRef.slide),[1,2]);assert.equal(result.readablePages,2);
});

test('corrupt PPTX fails with a safe extraction error',async()=>{
  await assert.rejects(()=>new PptxExtractor().extract({bytes:Buffer.from('not a zip'),maxPages:10}),/file could not be read/i);
});
