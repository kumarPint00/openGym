import { describe,it,expect } from 'vitest'
import { configureMesocycle,mesocycleReview,mesocycleProposal,applyMesocycle,undoMesocycle,latestMesocycleChange } from './vital-mesocycle.js'
import { buildSessionEntries } from './session-start.js'
import { isWarmupRow } from './workout-model.ts'
const start='2026-12-01', today='2026-12-15'
const cfg={id:'0025',sets:3,reps:8,weight:50,prog:'linear',inc:2.5}
const days=['2026-12-02','2026-12-04','2026-12-09','2026-12-11']
const mk=(v={pump:1,sore:1,jointPain:1})=>{
  const S={unit:'kg',routines:[{id:'r',name:'Press',ex:[cfg]}],week:{3:['r'],5:['r']},dayPlan:{},workouts:days.map((d,i)=>({id:'w'+i,rid:'r',d,entries:[{id:cfg.id,rid:'r',target:cfg,sets:Array.from({length:3},()=>({w:50,r:8,done:true}))}]})),dayForm:Object.fromEntries(days.map(d=>['volume-review:'+d,{volumeFeedback:v}]))}
  configureMesocycle(S,{enabled:true,muscle:'chest',min:12,max:16,weeks:4},start,1)
  return S
}
describe('mesocycle regulation',()=>{
  it('requires two full low-fatigue below-landmark weeks, changes actual logger once and supports persistent undo',()=>{
    const S=mk(), original=structuredClone(S.routines)
    expect(mesocycleReview(S,today)).toMatchObject({completed:2,kind:'increase'})
    const p=mesocycleProposal(S,today)
    expect(p).toMatchObject({from:3,to:4,kind:'increase'})
    expect(applyMesocycle(S,p,today,2)).toBeTruthy()
    expect(mesocycleProposal(S,today)).toBeNull()
    expect(S.routines).toEqual(original)
    expect(buildSessionEntries({...S,active:{d:p.d}},S.routines[0])[0].sets.filter(s=>!isWarmupRow(s))).toHaveLength(4)
    expect(undoMesocycle(S,latestMesocycleChange(S),3)).toBe(true)
    expect(mesocycleProposal(S,today)).toBeNull()
    expect(buildSessionEntries({...S,active:{d:p.d}},S.routines[0])[0].sets.filter(s=>!isWarmupRow(s))).toHaveLength(3)
  })
  it('does not add work when feedback incomplete or pain exists',()=>{
    const S=mk();delete S.dayForm['volume-review:'+days[3]]
    expect(mesocycleReview(S,today).kind).toBe('insufficient')
    expect(mesocycleProposal(S,today)).toBeNull()
    const P=mk({pump:1,sore:5,jointPain:4})
    expect(mesocycleReview(P,today).kind).toBe('pain');expect(mesocycleProposal(P,today)).toBeNull()
  })
  it('fatigue reduces exact dated work only',()=>{
    const S=mk({pump:4,sore:4,jointPain:2}),p=mesocycleProposal(S,today)
    expect(p).toMatchObject({from:3,to:2,kind:'reduce'})
    applyMesocycle(S,p,today,2)
    expect(buildSessionEntries({...S,active:{d:p.d}},S.routines[0])[0].sets.filter(s=>!isWarmupRow(s))).toHaveLength(2)
  })
  it('subsequent discomfort invalidates an extra set at actual session start',()=>{
    const S=mk(),p=mesocycleProposal(S,today);applyMesocycle(S,p,today,2)
    S.dayForm['volume-review:'+today]={volumeFeedback:{pump:2,sore:4,jointPain:3}}
    expect(buildSessionEntries({...S,active:{d:p.d}},S.routines[0])[0].sets.filter(s=>!isWarmupRow(s))).toHaveLength(3)
  })
  it('disabled, stale and occupied proposals are not applied',()=>{
    const S=mk(),p=mesocycleProposal(S,today)
    configureMesocycle(S,{enabled:false,muscle:'chest',min:12,max:16,weeks:4},today,2)
    expect(applyMesocycle(S,p,today)).toBeNull()
    const T=mk();T.sessionTargets={coach:{rid:'r',d:p.d}}
    expect(mesocycleProposal(T,today)).toBeNull()
  })
})
