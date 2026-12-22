import { describe,it,expect } from 'vitest'
import { readMappedCsv, parseMappedCsv, suggestedCsvMapping, validateCsvMapping } from './vital-csv-map.js'
import { mergeImport } from './import-csv.js'
const rows=readMappedCsv('day,lift,lb,count,second,dist,block,comment\n05/06/2026,Barbell Bench Press,110,10,,,AM,good\n05/06/2026,Plank,,,45,,PM,hold\n05/06/2026,Barbell Bench Press,invalid,5,,,AM,bad\n')
const map={date:0,exercise:1,weight:2,reps:3,seconds:4,distance:5,session:6,note:7}
const prefs={dateOrder:'dmy',weightUnit:'lb',distanceUnit:'m'}
describe('explicit mapped workout CSV',()=>{
  it('preserves same-day sessions, selects date order, converts lbs and skips invalid numeric rows',()=>{
    const p=parseMappedCsv(rows,map,prefs,{unit:'kg'})
    expect(p.workouts).toHaveLength(2)
    expect(p.workouts[0].d).toBe('2026-06-05')
    expect(p.workouts[0].entries[0].sets[0].w).toBeCloseTo(49.9,1)
    expect(p.workouts[1].entries[0].sets[0].sec).toBe(45)
    expect(p.skipped).toBe(1)
    expect(parseMappedCsv(rows,map,{...prefs,dateOrder:'mdy'}).workouts[0].d).toBe('2026-05-06')
  })
  it('requires explicit units and date format, unique fields and at least one metric',()=>{
    expect(validateCsvMapping(rows,map,{...prefs,weightUnit:''})).toBe(false)
    expect(validateCsvMapping(rows,map,{...prefs,dateOrder:''})).toBe(false)
    expect(validateCsvMapping(rows,{...map,reps:2},prefs)).toBe(false)
    expect(validateCsvMapping(rows,{date:0,exercise:1,weight:2},prefs)).toBe(false)
  })
  it('imports only after merge; reimport never duplicates or overwrites history',()=>{
    const st={workouts:[],customEx:[],exWeights:{},unit:'kg'}
    const p=parseMappedCsv(rows,map,prefs,st)
    expect(st.workouts).toHaveLength(0)
    expect(mergeImport(st,p).added).toBe(2)
    expect(mergeImport(st,p).added).toBe(0)
    expect(st.workouts).toHaveLength(2)
  })
  it('refuses XML/JSON and malformed sizes; only exact familiar headings suggested',()=>{
    expect(readMappedCsv('{"workouts":[]}')).toBeNull()
    expect(readMappedCsv('<xml>test</xml>')).toBeNull()
    expect(readMappedCsv('one\ntwo')).toBeNull()
    expect(suggestedCsvMapping(['Date','Exercise','Reps','Mystery'])).toMatchObject({date:0,exercise:1,reps:2,weight:-1})
    expect(parseMappedCsv(rows,map,{...prefs,dateOrder:'iso'}).workouts).toHaveLength(0)
  })
})
