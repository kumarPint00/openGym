import { expect, it } from 'vitest'
import { buildExploreProgramme, exploreProgrammeOptions } from './vital-programme-explore.js'
import { EXIDX } from './exercises.ts'

it('new no-table floor, dumbbell split and machine blocks have intact days and matching gear',()=>{
  for(const [id,dayCount,weekCount,gear] of [
    ['vital-floor-4',2,4,['body weight']],
    ['vital-db-split-5',4,5,['body weight','dumbbell']],
    ['vital-machine-4',3,4,['body weight','cable','leverage machine','sled machine']],
  ]) {
    expect(exploreProgrammeOptions().find(o=>o.id===id)).toMatchObject({days:dayCount,weeks:weekCount})
    const built=buildExploreProgramme(id,'Synthetic plan')
    expect(Object.keys(built.programme.days)).toHaveLength(dayCount)
    expect(built.programme.weeks).toHaveLength(weekCount)
    expect(Object.values(built.programme.days).flat().every(id=>built.routines.some(r=>r.id===id))).toBe(true)
    for(const ex of built.routines.flatMap(r=>r.ex)) {
      expect(gear).toContain(EXIDX[ex.id]?.eq)
      expect(ex.sec||ex.reps).toBeGreaterThan(0)
      expect(ex.weight).toBe(0)
    }
  }
})

it('adds preview-gated specialist programmes with exact exercise IDs and no prescribed load',()=>{
 for(const [id,days,weeks] of [['vital-powerlifting-6',3,6],['vital-weightlifting-technique-4',2,4],['vital-functional-4',2,4]]){
   const option=exploreProgrammeOptions().find(o=>o.id===id)
   expect(option).toMatchObject({days,weeks,requiresPreview:true})
   const plan=buildExploreProgramme(id,'Specialist')
   expect(plan.programme.weeks).toHaveLength(weeks)
   expect(Object.keys(plan.programme.days)).toHaveLength(days)
   expect(plan.routines.flatMap(r=>r.ex).every(ex=>EXIDX[ex.id] && ex.weight===0 && (ex.reps||ex.sec)>0)).toBe(true)
 }
 expect(exploreProgrammeOptions({goal:'weightlifting',level:'advanced'}).map(o=>o.id)).toContain('vital-weightlifting-technique-4')
 expect(exploreProgrammeOptions({goal:'conditioning',equipment:'bodyweight'}).map(o=>o.id)).toContain('vital-functional-4')
})

it('expands all specialist tracks with canonical zero-load movements and scheduled lighter weeks',()=>{
 const opts=exploreProgrammeOptions();expect(opts.length).toBeGreaterThanOrEqual(24)
 for(const goal of ['muscle','powerlifting','weightlifting','conditioning','strength'])expect(opts.filter(x=>x.goal===goal).length).toBeGreaterThanOrEqual(3)
 for(const option of opts){const result=buildExploreProgramme(option.id,'Synthetic check');expect(result.programme.weeks.length).toBe(option.weeks);expect(result.routines.every(r=>r.ex.every(x=>EXIDX[x.id]&&x.weight===0))).toBe(true)}
})
