import { describe,it,expect } from 'vitest'
import { CATALOGUE, EXIDX } from './exercises.ts'
import { catalogueMatch, catalogueRoleMatch, patternOf, mechanicsOf, UNKNOWN } from './vital-catalogue-filters.js'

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
    expect(CATALOGUE.filter(e=>catalogueMatch(e,{pattern:UNKNOWN})).length).toBeGreaterThan(5000)
  })
  it('matches selected muscle roles with AND and OR group semantics',()=>{
    const ex=EXIDX['0025']
    expect(catalogueRoleMatch(ex,['chest','triceps'],'all','primary')).toBe(false)
    expect(catalogueRoleMatch(ex,['chest','triceps'],'any','primary')).toBe(true)
    expect(catalogueRoleMatch(ex,['group:arms'],'all','secondary')).toBe(true)
  })
})
