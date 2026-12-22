import { describe,it,expect } from 'vitest'
import { CATALOGUE, EXIDX } from './exercises.ts'
import { catalogueMatch, catalogueRoleMatch, patternOf, mechanicsOf, UNKNOWN, sourceClassification,saveClassification } from './vital-catalogue-filters.js'

describe('reviewed catalogue tags, no guessed classification',()=>{
  it('keeps the entire catalogue with no filter and passes only reviewed exact ID matches',()=>{
    expect(CATALOGUE.filter(e=>catalogueMatch(e))).toHaveLength(5632)
    expect(patternOf(EXIDX['0025'])).toContain('Horizontal press')
    expect(mechanicsOf(EXIDX['0025'])).toBe('compound')
    expect(mechanicsOf(EXIDX['0294'])).toBe('isolation')
    expect(catalogueMatch(EXIDX['0025'],{pattern:'Horizontal press',mechanics:'compound',muscle:'chest',role:'primary'})).toBe(true)
    expect(catalogueMatch(EXIDX['0025'],{muscle:'triceps',role:'secondary'})).toBe(true)
    expect(catalogueMatch(EXIDX['0025'],{muscle:'triceps',role:'primary'})).toBe(false)
    expect(catalogueMatch(EXIDX['0025'],{muscle:'biceps',role:'secondary'})).toBe(false)
  })
  it('does not infer mechanics from an arbitrary name or a copied id',()=>{
    const fake={id:'custom',n:'barbell bench press',bp:'chest',custom:true}
    expect(patternOf(fake)).toEqual([])
    expect(mechanicsOf(fake)).toBe(UNKNOWN)
    expect(catalogueMatch(fake,{pattern:UNKNOWN,mechanics:UNKNOWN})).toBe(true)
    expect(catalogueMatch(fake,{muscle:'chest',role:'primary'})).toBe(false)
    expect(patternOf({...EXIDX['0025'],custom:true})).toEqual([])
    expect(CATALOGUE.filter(e=>catalogueMatch(e,{pattern:UNKNOWN}))).toHaveLength(0)
    expect(CATALOGUE.filter(e=>catalogueMatch(e,{mechanics:UNKNOWN})).length).toBeGreaterThan(0)
  })
  it('matches selected muscle roles with AND and OR group semantics',()=>{
    const ex=EXIDX['0025']
    expect(catalogueRoleMatch(ex,['chest','triceps'],'all','primary')).toBe(false)
    expect(catalogueRoleMatch(ex,['chest','triceps'],'any','primary')).toBe(true)
    expect(catalogueRoleMatch(ex,['group:arms'],'all','secondary')).toBe(true)
  })
})

it('classifies all original records transparently, supports overrides and restores the source',()=>{
 const all=CATALOGUE.map(sourceClassification);expect(all.length).toBe(5632);expect(all.every(x=>x.evidence&&x.kind&&Array.isArray(x.patterns))).toBe(true)
 expect(all.filter(x=>x.patterns.length).length).toBeGreaterThan(2000)
 const ex=EXIDX['0025'];const original=sourceClassification(ex);const S={};expect(saveClassification(S,ex.id,{patterns:['Yoga'],mechanics:'not-applicable'})).toBe(true)
 expect(catalogueMatch(ex,{pattern:'Yoga',mechanics:'not-applicable',classifications:S.catalogueClassifications})).toBe(true)
 expect(saveClassification(S,ex.id,{patterns:['unrecognized'],mechanics:'compound'})).toBe(false)
 expect(catalogueMatch(EXIDX['10196'],{mechanics:'mixed'})).toBe(true)
 expect(catalogueMatch(EXIDX['0232'],{mechanics:'mixed'})).toBe(false)
 expect(saveClassification(S,ex.id,{patterns:['Yoga'],mechanics:'mixed'})).toBe(true)
 expect(catalogueMatch(ex,{mechanics:'mixed',classifications:S.catalogueClassifications})).toBe(true)
 saveClassification(S,ex.id,null);expect(patternOf(ex,S.catalogueClassifications)).toEqual(original.patterns)
})
