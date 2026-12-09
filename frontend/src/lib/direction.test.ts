import {describe,expect,it} from 'vitest';
import {directionFor} from './direction';
describe('locale direction',()=>{
  it('uses RTL for Arabic and LTR for French and English',()=>{
    expect(directionFor('ar')).toBe('rtl');expect(directionFor('fr')).toBe('ltr');expect(directionFor('en')).toBe('ltr');
  });
});
