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
