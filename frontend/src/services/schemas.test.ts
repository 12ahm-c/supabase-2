import {describe,expect,it} from 'vitest';
import {projectPatchSchema} from './schemas';
describe('project correction request schema',()=>{
  it('requires the fixed user correction source',()=>{
    expect(projectPatchSchema.safeParse({extractedTextCorrection:{correctedText:'Revised text',changeSource:'user_correction'}}).success).toBe(true);
    expect(projectPatchSchema.safeParse({extractedTextCorrection:{correctedText:'Revised text',changeSource:'ai'}}).success).toBe(false);
    expect(projectPatchSchema.safeParse({unknownField:true}).success).toBe(false);
  });
});
