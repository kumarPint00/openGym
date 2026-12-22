import { describe, expect, it } from 'vitest'
import { loadedExposures, wellnessTrainingDays, publicOneRm, publicStrengthLevel } from './vital-analytics.js'
import { sessionVolume } from './history.ts'
import { LB_PER_KG } from './calculators.js'
const today='2026-12-21'
const workout = entries => ({d:today,entries})
const rows = (...sets)=>({id:'0025',target:{mode:'distance'},sets})
describe('dimensional loaded exposure',()=>{
  it('keeps kg-metres and kg-seconds separate, counts sets actually done, not warmups or reps',()=>{
    const S={unit:'kg',workouts:[workout([rows({done:true,w:20,m:30},{done:true,w:10,sec:40},{done:true,w:50,r:5},{done:false,w:100,m:500},{done:true,w:100,m:500,warmup:true},{done:true,w:0,sec:60},{done:true,w:null,sec:60},{done:true,w:100,min:10,km:5})]),{d:'2026-12-11',entries:[rows({done:true,w:100,m:99})]}]}
    expect(loadedExposures(S,today,today)).toEqual({distance:{total:600,sets:1},time:{total:400,sets:1}})
  })
  it('converts pounds, respects saved per-bell load convention, and never adds mixed units to base volume',()=>{
    const S={unit:'lb',workouts:[workout([{id:'0289',target:{mode:'time',dbLoad:'each'},sets:[{done:true,w:10*LB_PER_KG,sec:30}]}])]}
    const res=loadedExposures(S,today,today)
    expect(res.time.total).toBeCloseTo(600)
    expect(sessionVolume(S.workouts[0],S)).toBe(0)
    expect(res.distance.sets).toBe(0)
  })
  it('counts only the completed side with that side’s value',()=>{
    const S={unit:'kg',workouts:[workout([rows({mode:'distance',sides:{L:{done:true,w:15,m:20},R:{done:false,w:100,m:300}}})])]}
    expect(loadedExposures(S,today,today).distance).toEqual({total:300,sets:1})
  })
})
describe('wellness overlay',()=>{
  it('keeps explicit zero distinct from missing and partial food, no duplicate sleep or no-log data',()=>{
    const S={unit:'kg',workouts:[{d:today,vol:200},{d:today,vol:100},{d:today}]}
    const journal={[today]:{sleep_minutes:0,foods:[{kcal:0,protein:2},{kcal:null,protein:''}]},'2026-12-20':{foods:[]}}
    const device={days:{[today]:{sleepMin:400},'2026-12-20':{sleepMin:360}}}
    const [first,second]=wellnessTrainingDays(S,journal,'2026-12-20',today,device)
    expect(first).toMatchObject({kcal:null,protein:null,sleep:{minutes:360,source:'device'},workouts:0,volume:null})
    expect(second).toMatchObject({kcal:{value:0,partial:true},protein:{value:2,partial:true},sleep:{minutes:0,source:'journal'},workouts:3,volume:300,volumeCoverage:2})
    expect(wellnessTrainingDays(S,journal,'2026-12-20',today)[0].sleep).toBeNull()
  })
})
describe('standalone calculators',()=>{
  it('uses real formulas, validates inputs and provides model spread',()=>{
    expect(publicOneRm(100,5,'epley')?.mid).toBeCloseTo(116.7)
    expect(publicOneRm(100,1,'epley')).toEqual({mid:100,low:100,high:100})
    expect(publicOneRm(100,15,'epley')).toBeNull()
    expect(publicOneRm('',5,'epley')).toBeNull()
    expect(publicOneRm(100,3.5,'epley')).toBeNull()
  })
  it('requires a reference table, represents below-first-level, and uses unit-independent ratio',()=>{
    const base={lift:'bench',weight:25,bodyweight:80,reps:1,age:32,sex:'male'}
    expect(publicStrengthLevel({...base,sex:''})).toBeNull()
    expect(publicStrengthLevel({...base,age:17})).toBeNull()
    expect(publicStrengthLevel(base).level).toBeNull()
    expect(publicStrengthLevel(base).next).toBe(40)
    const metric=publicStrengthLevel({...base,weight:100})
    const imperial=publicStrengthLevel({...base,weight:100*LB_PER_KG,bodyweight:80*LB_PER_KG})
    expect(metric.level).toBe(imperial.level)
    expect(metric.ratio).toBeCloseTo(imperial.ratio,3)
  })
})
