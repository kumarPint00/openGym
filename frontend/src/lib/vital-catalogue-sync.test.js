import { expect,it } from 'vitest'
import { mergeStates,stampChange } from './sync-merge.ts'
import { saveClassification,classificationOf,sourceClassification } from './vital-catalogue-filters.js'
import { EXIDX } from './exercises.ts'
const initial={_ts:1,workouts:[],routines:[],catalogueClassifications:{}}
const annotate=(S,id,pattern,mechanics,now)=>{const out=structuredClone(S);expect(saveClassification(out,id,{patterns:[pattern],mechanics})).toBe(true);out._ts=stampChange(S,out,now);return out}
it('keeps simultaneous classification edits by ID and later reset with existing profile sync stamps',()=>{
 const a=annotate(initial,'0025','Yoga','not-applicable',10),b=annotate(initial,'0032','Hip hinge','compound',20)
 const m=mergeStates(a,b);expect(m.catalogueClassifications).toEqual({...a.catalogueClassifications,...b.catalogueClassifications})
 const conflicting=annotate(m,'0025','Horizontal press','compound',30)
 const latest=structuredClone(conflicting);saveClassification(latest,'0025',null);latest._ts=stampChange(conflicting,latest,40)
 for(const result of [mergeStates(latest,a),mergeStates(a,latest)]){
  expect(result.catalogueClassifications['0025']).toBeUndefined();expect(result.catalogueClassifications['0032']).toEqual(b.catalogueClassifications['0032']);expect(classificationOf(EXIDX['0025'],result.catalogueClassifications)).toEqual(sourceClassification(EXIDX['0025']))
 }
 expect(classificationOf(EXIDX['0025'],{'0025':{patterns:['__proto__'],mechanics:'bad'}})).toEqual(sourceClassification(EXIDX['0025']))
})
