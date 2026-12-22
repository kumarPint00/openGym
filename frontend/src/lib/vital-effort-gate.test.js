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
  it('covers advanced weighted policies but excludes unsupported configurations',()=>{
    expect(effortGateAllowed({...base,lastToFailure:true},'linear')).toBe(false)
    for(const p of ['wendler','accumulation','greyskull','triple','density','undulating']) expect(effortGateAllowed(base,p)).toBe(true)
    expect(effortGateAllowed({...base,mode:'time'},'linear')).toBe(false)
  })
})
describe('advanced weighted rules',()=>{
  it('triple and density hold exact set and rest targets if effort is inadequate',()=>{
    const c={...base,prog:'triple',reps:12,repsMin:8,setsMax:5}
    const S=state([{rir:1},{rir:3},{rir:3}])
    S.workouts[0].entries[0].target={...c,sets:3,reps:8,rowReps:[8,8,8]}
    expect(nextPrescription(S,c)).toMatchObject({kind:'hold',sets:3,rowReps:[8,8,8]})
    const d={...base,prog:'density',restSec:60}
    S.workouts[0].entries[0].target=d
    expect(nextPrescription(S,d)).toMatchObject({kind:'hold',rest:60})
  })
  it('Greyskull intentional last AMRAP does not block ordinary rated successful sets',()=>{
    const c={...base,prog:'greyskull',lastToFailure:true}
    const S=state([{rir:3},{rir:2},{rir:0,failure:true}])
    S.workouts[0].entries[0].target=c
    expect(nextPrescription(S,c)).toMatchObject({kind:'up',weight:52.5})
    S.workouts[0].entries[0].sets[0].rir=1
    expect(nextPrescription(S,c)).toMatchObject({kind:'hold',weight:50})
  })
  it('accumulation stays at same rep target on low reserve',()=>{
    const c={...base,prog:'accumulation',tm:75,tmU:'kg',reps:12,repsMin:8}
    const S=state([{rir:2},{rir:1},{rir:2}])
    S.workouts[0].entries[0].target={...c,ph:'acc',reps:8,weight:50,rowWeights:[50,50,50],rowReps:[8,8,8]}
    S.workouts[0].entries[0].planned={tm:75}
    expect(nextPrescription(S,c)).toMatchObject({kind:'hold',reps:8,tm:75})
  })
})
describe('training max cycle reserve gate',()=>{
  it('checks the whole 5/3/1 cycle rather than blindly increasing after the deload',()=>{
    const c={...base,prog:'wendler',tm:60,tmU:'kg'}
    const S={unit:'kg',workouts:[0,1,2,3].map((wk,i)=>({id:'wk'+i,d:'2026-12-0'+(i+1),entries:[{id:base.id,planned:{tm:60},target:{...c,wk,reps:5,rowReps:[5,5,5],rowWeights:[30,35,40]},sets:[30,35,40].map((w,j)=>({done:true,w,r:5,rir:wk===1&&j===0?1:3}))}]}))}
    expect(nextPrescription(S,c)).toMatchObject({kind:'hold',tm:60,wk:0})
    S.workouts[1].entries[0].sets[0].rir=3
    expect(nextPrescription(S,c)).toMatchObject({kind:'up',wk:0})
    expect(nextPrescription(S,c).tm).toBeGreaterThan(60)
  })
})
