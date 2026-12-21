import { describe, expect, it } from 'vitest'
import { matchedWeekSummary, workoutFeedback } from './vital-training-hub.js'
const w = (d, vol, min) => ({ d, name:d, vol, ...(min ? {start: 1,end:1+min*60000} : {}) })
describe('weekly training comparison', () => {
  it('matches weekdays and skips future and previous-late-week sessions', () => {
    const S = { weekStart: 1, workouts:[w('2026-12-14',100,20),w('2026-12-16',900,60),
      w('2026-12-21',200,30),w('2026-12-22',100),w('2026-12-23',500,60)] }
    expect(matchedWeekSummary(S,'2026-12-22')).toEqual({
      from:'2026-12-21',to:'2026-12-22',pastFrom:'2026-12-14',pastTo:'2026-12-15',
      current:{count:2,ms:1800000,timed:1,volume:300},
      previous:{count:1,ms:1200000,timed:1,volume:100},
    })
  })
  it('handles a Sunday-start week and empty history', () => {
    expect(matchedWeekSummary({weekStart:0},'2026-12-22')).toMatchObject({from:'2026-12-20',current:{count:0,timed:0,volume:0}})
  })
})
describe('session feedback', () => {
  const plan = { id:'0025', planned:{sets:2,reps:8}, sets:[{r:8,w:20,done:true},{r:7,w:20,done:true}] }
  it('reports completed ordinary targets without mutating the session', () => {
    const w = {entries:[plan]}; const clone = structuredClone(w)
    expect(workoutFeedback(w)).toEqual([{id:'0025',n:2,goal:8,reached:1,holding:true}])
    expect(w).toEqual(clone)
  })
  it('does not give target credit for unchecked sets', () => {
    const second = {r:9,done:false}
    expect(workoutFeedback({entries:[{...plan,sets:[plan.sets[0],second]}]})[0]).toMatchObject({reached:1,holding:true})
    expect(workoutFeedback({entries:[{...plan,sets:[plan.sets[0],{...second,done:true}]}]})[0]).toMatchObject({reached:2,holding:false})
  })
  it('does not interpret absent, swapped, or excluded plans', () => {
    expect(workoutFeedback({entries:[{...plan,noProg:true},{...plan,swapFrom:['1234']},{...plan,planned:null}]})).toEqual([])
  })
})
