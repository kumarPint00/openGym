import { it,expect } from 'vitest'
import { readFileSync,writeFileSync } from 'node:fs'
import { CATALOGUE } from './exercises.ts'
import { sourceClassification,UNKNOWN } from './vital-catalogue-filters.js'
import { movementEvidence } from './vital-movement-rules.js'
import { createHash } from 'node:crypto'
import reviewedCatalogue from './vital-catalogue-reviewed-20073.json'

it('audits every generated catalogue record against the original JSON and conservatively flags uncertainty',()=>{
 const counts={total:0,patternClassified:0,mechanicsClassified:0,kind:{},mechanics:{},ambiguous:0}
 const review=[]
 for(const e of CATALOGUE){
  const original=JSON.parse(readFileSync(new URL(`../../../catalogue/exercises/${e.id}.json`,import.meta.url),'utf8'))
  expect(e.n).toBe(original.name);expect(e.cat).toBe(original.category)
  const result=sourceClassification(e)
  counts.total++;if(result.patterns.length)counts.patternClassified++
  if(result.mechanics!==UNKNOWN)counts.mechanicsClassified++
  counts.kind[result.kind]=(counts.kind[result.kind]||0)+1
  counts.mechanics[result.mechanics]=(counts.mechanics[result.mechanics]||0)+1
  if(!result.patterns.length||result.mechanics===UNKNOWN){counts.ambiguous++;review.push({id:e.id,name:e.n,category:e.cat,patterns:result.patterns,mechanics:result.mechanics,evidence:result.evidence})}
 }
 expect(counts.total).toBe(5632)
 expect(counts.patternClassified).toBe(counts.total)
 expect(counts.mechanicsClassified).toBeGreaterThanOrEqual(5626)
 expect(Object.keys(reviewedCatalogue)).toHaveLength(636)
 console.log('Catalogue classification audit:',JSON.stringify(counts))
 if(process.env.VITAL_WRITE_CATALOGUE_AUDIT==='1')writeFileSync(new URL('../../../docs/VITAL_CATALOGUE_REVIEW_QUEUE.json',import.meta.url),JSON.stringify({counts,review},null,2)+'\n')
 expect(movementEvidence({n:'dumbbell bench press stretch',cat:'stretching'})).toMatchObject({patterns:['Stretching'],mechanics:'not-applicable'})
 expect(movementEvidence({n:'barbell deadlift and overhead press',cat:'strength'}).mechanics).toBe(UNKNOWN)
 expect(movementEvidence({n:'cable wrist extension',cat:'strength'})).toMatchObject({patterns:['Wrist / forearm'],mechanics:'isolation'})
},30000)

it('pins all 636 supplemental reviews to the exact bundled source and guards false labels',()=>{
 for(const [id,row] of Object.entries(reviewedCatalogue)){
   const source=readFileSync(new URL(`../../../catalogue/exercises/${id}.json`,import.meta.url))
   const original=JSON.parse(source)
   expect(row.sourceName).toBe(original.name)
   expect(row.sourceHash).toBe(createHash('sha256').update(source).digest('hex'))
   const exercise=CATALOGUE.find(e=>e.id===id)
   expect(exercise).toBeTruthy()
   expect(sourceClassification(exercise).patterns).toEqual(expect.arrayContaining(row.patterns))
   expect(sourceClassification(exercise).mechanics).toBe(row.mechanics)
 }
 const result=id=>sourceClassification(CATALOGUE.find(e=>e.id===id))
 expect(result('1391')).toMatchObject({patterns:['Calves'],mechanics:'isolation'})
 expect(result('2400')).toMatchObject({patterns:['Knee flexion'],mechanics:'isolation'})
 expect(result('2901')).toMatchObject({patterns:['Elbow flexion'],mechanics:'isolation'})
 expect(result('3291').mechanics).toBe(UNKNOWN)
 expect(result('1396')).toMatchObject({patterns:['Ankle movement'],mechanics:'isolation'})
 expect(result('9509')).toMatchObject({patterns:['Ankle movement'],mechanics:'isolation'})
 expect(result('1396').evidence).toContain('direction/target conflict')
 expect(result('9509').evidence).toContain('direction/target conflict')
 expect(result('0232').mechanics).toBe(UNKNOWN)
 expect(result('10196').mechanics).toBe('mixed')
 expect(movementEvidence({id:'2400',n:'unknown different exercise',cat:'strength'}).patterns).toEqual([])
},30000)
