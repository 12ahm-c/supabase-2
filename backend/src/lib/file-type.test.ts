import test from 'node:test';
import assert from 'node:assert/strict';
import { sniffMime } from './file-type.ts';
test('sniffs the supported file signatures and rejects mismatches',()=>{
  assert.equal(sniffMime(Buffer.from('%PDF-1.7')), 'application/pdf');
  assert.equal(sniffMime(Buffer.concat([Buffer.from([0x50,0x4b,0x03,0x04]),Buffer.from('ppt/presentation.xml')])), 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
  assert.equal(sniffMime(Buffer.from([0x50,0x4b,0x03,0x04])), null);
  assert.equal(sniffMime(Buffer.from('A plain text file')), 'text/plain');
  assert.equal(sniffMime(Buffer.from([0,1,2,3])), null);
  assert.equal(sniffMime(Buffer.from('%PDF-1.7')), 'application/pdf');
});

