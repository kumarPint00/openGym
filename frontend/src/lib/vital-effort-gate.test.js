import { describe, expect, it } from 'vitest'
import { nextPrescription, effortGateAllowed } from './progression.ts'
const base={id:'0025',sets:3,reps:8,weight:50,prog:'linear',inc:2.5,effortGateRir:2}
const state=(ratings,extra={})=>({unit:'kg',workouts:[{id:'a',d:'2026-12-20',entries:[{id:base.id,target:base,sets:ratings.map(r=>({w:50,r:8,done:true,...r})),...extra}]}]})
describe('effort gated progression',()=>{
  it('preserves the existing progression when off',()=>expect(nextPrescription(state([{}, {}, {}]),{...base,effortGateRir:undefined})).toMatchObject({kind:'up',weight:52.5}))
  it('holds a successful session if any rating was missing',()=>expect(nextPrescription(state([{rir:3},{rir:2},{}]),base)).toMatchObject({kind:'hold',weight:50,reps:8}))
  it('holds an RPE 9 despite completing the reps',()=>expect(nextPrescription(state([{rir:3},{rir:2},{rpe:9}]),base)).toMatchObject({kind:'hold',weight:50,reps:8}))
  it('refuses invalid RPE values as evidence',()=>expect(nextPrescription(state([{rir:3},{rir:3},{rpe:1}]),base)).toMatchObject({kind:'hold'}))
  it('increases only after all rated planned sets meet the reserve threshold',()=>expect(nextPrescription(state([{rir:3},{rpe:8},{rir:2}]),base)).toMatchObject({kind:'up',weight:52.5}))
  it('never uses warmups and extra sets as evidence',()=>expect(nextPrescription(state([{rir:0,w:20,warmup:true},{rir:3},{rir:3},{rir:2},{rir:0}]),base)).toMatchObject({kind:'up',weight:52.5}))
  it('does not disable the existing missed-rep deload',()=>{
    const S=state([{r:2},{r:2},{r:2}]);S.workouts=[...S.workouts,...S.workouts,...S.workouts]
    expect(nextPrescription(S,base).kind).toBe('deload')
  })
  it('does not treat failure or drop sets as effort evidence',()=>expect(nextPrescription(state([{rir:3},{rir:3},{rir:3,failure:true}]),base)).toMatchObject({kind:'hold'}))
  it('holds a successful rep-range target rather than jumping to the top',()=>{
    const S=state([{rir:3},{rir:3},{rir:1}]);const c={...base,prog:'steady',reps:12,repsMin:6}
    expect(nextPrescription(S,c)).toMatchObject({kind:'hold',reps:8,weight:50})
  })
  it('does not offer the rule for advanced, assisted or failure configurations',()=>{
    expect(effortGateAllowed({...base,lastToFailure:true},'linear')).toBe(false)
    expect(effortGateAllowed(base,'wendler')).toBe(false)
    expect(effortGateAllowed({...base,mode:'time'},'linear')).toBe(false)
  })
})
