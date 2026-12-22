import { it,expect } from 'vitest'
import { readFileSync,writeFileSync } from 'node:fs'
import { CATALOGUE } from './exercises.ts'
import { sourceClassification,UNKNOWN } from './vital-catalogue-filters.js'
import { movementEvidence } from './vital-movement-rules.js'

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
 console.log('Catalogue classification audit:',JSON.stringify(counts))
 if(process.env.VITAL_WRITE_CATALOGUE_AUDIT==='1')writeFileSync(new URL('../../../docs/VITAL_CATALOGUE_REVIEW_QUEUE.json',import.meta.url),JSON.stringify({counts,review},null,2)+'\n')
 expect(movementEvidence({n:'dumbbell bench press stretch',cat:'stretching'})).toMatchObject({patterns:['Stretching'],mechanics:'not-applicable'})
 expect(movementEvidence({n:'barbell deadlift and overhead press',cat:'strength'}).mechanics).toBe(UNKNOWN)
 expect(movementEvidence({n:'cable wrist extension',cat:'strength'})).toMatchObject({patterns:['Wrist / forearm'],mechanics:'isolation'})
},30000)
