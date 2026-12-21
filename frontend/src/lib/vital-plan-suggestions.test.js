import { describe, expect, it } from 'vitest'
import { vitalPlanSuggestion } from './vital-plan-suggestions.js'

const today='2026-12-21'
const routine = {id:'a',ex:[{id:'0025'}]}
const base = {routines:[routine],week:{1:['a'],3:['a'],5:['a']},workouts:[{d:'2026-12-17'},{d:'2026-12-17'}]}

describe('local adaptive schedule suggestion',()=>{
  it('never infers past misses from the current recurring template or from future dates',()=>{
    expect(vitalPlanSuggestion({...base,dayPlan:{'2026-12-21':'a','2026-12-22':'a','2026-12-14':'rest'}},today))
      .toMatchObject({kind:'insufficient',completedDays:1,unlogged:0})
  })
  it('suggests reducing a fixed week by one when multiple explicitly dated sessions have no log',()=>{
    const S={...base,dayPlan:{'2026-12-14':'a','2026-12-16':'a','2026-12-17':'a'}}
    const original = structuredClone(S)
    expect(vitalPlanSuggestion(S,today)).toMatchObject({kind:'lighter',completedDays:1,explicitDays:3,unlogged:2,targetDays:3,suggestedDays:2})
    expect(S).toEqual(original)
  })
  it('does not second-guess a programme or rotation, or count an active date as unlogged',()=>{
    const S={...base,dayPlan:{'2026-12-16':'a','2026-12-17':'a'},active:{d:'2026-12-16'},queue:{ids:['a']}}
    expect(vitalPlanSuggestion(S,today)).toMatchObject({kind:'managed',unlogged:0})
    expect(vitalPlanSuggestion({...S,queue:null,programme:{id:'p'}},today).kind).toBe('managed')
  })
  it('suggests a conservative baseline only with multiple workout days and no weekly template',()=>{
    expect(vitalPlanSuggestion({...base,week:{},workouts:[{d:'2026-12-14'},{d:'2026-12-15'},{d:'2026-12-17'},{d:'2026-12-20'}]},today))
      .toMatchObject({kind:'start',suggestedDays:2})
  })
})

it('offers a specific free date only for actual missed plans, rechecks before applying and supports checked undo',async()=>{
  const { vitalPlanMove, applyVitalPlanMove }=await import('./vital-plan-suggestions.js')
  const { undoPicks }=await import('./vital-week-preview.js')
  const S={...base,dayPlan:{'2026-12-14':'a','2026-12-16':'a','2026-12-22':'rest'}}
  const original=structuredClone(S)
  const move=vitalPlanMove(S,today)
  expect(move).toMatchObject({from:'2026-12-16',to:'2026-12-24',ids:['a']})
  expect(S).toEqual(original)
  expect(applyVitalPlanMove({...S,workouts:[...S.workouts,{d:move.to}]},move,today)).toBeNull()
  const action=applyVitalPlanMove(S,move,today)
  expect(action).not.toBeNull()
  expect(S.dayPlan[move.from]).toBe('rest')
  expect(S.week).toEqual(original.week)
  expect(undoPicks(S,action.before,action.after)).toBe(true)
  expect(S.dayPlan).toEqual(original.dayPlan)
})
