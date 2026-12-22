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
import { mesocyclePreview,saveMuscleFeedback,muscleFeedbackOf } from './vital-mesocycle.js'
import { startProgramme } from './programmes.js'
import { musclesOf } from './muscles.ts'
import { EXIDX } from './exercises.ts'
const row={...cfg,id:'0027'}
const squat={...cfg,id:'0043'}
const mkMulti=(groups,ratings={})=>{
 const S=mk()
 S.routines=[{id:'r',name:'Whole body',ex:[cfg,row,squat]}]
 S.workouts.forEach(w=>{w.entries=[cfg,row,squat].map(c=>({id:c.id,rid:'r',target:c,sets:Array.from({length:3},()=>({w:50,r:8,done:true}))}))})
 configureMesocycle(S,{enabled:true,groups,weeks:4},start,1)
 for(const d of days)for(const m of Object.keys(groups))S.dayForm['mesocycle-feedback:'+d+':'+m]={volumeFeedback:ratings[m]||{pump:1,sore:1,jointPain:1}}
 return S
}
describe('multi-muscle regulation',()=>{
 it('applies independently rated disjoint groups in one batch and one guarded undo',()=>{
  const S=mkMulti({chest:{min:12,max:16},quadriceps:{min:12,max:16}})
  const p=mesocycleProposal(S,today)
  expect(p.changes).toHaveLength(2)
  expect(new Set(p.changes.map(c=>c.exercise))).toEqual(new Set(['0025','0043']))
  applyMesocycle(S,p,today,2)
  const change=latestMesocycleChange(S)
  for(const d of new Set(p.changes.map(c=>c.d))){
    const entries=buildSessionEntries({...S,active:{d}},S.routines[0])
    for(const c of p.changes.filter(c=>c.d===d))expect(entries[c.slot].sets.filter(s=>!isWarmupRow(s))).toHaveLength(c.to)
  }
  expect(undoMesocycle(S,change,3)).toBe(true)
  expect(Object.values(S.sessionTargets).every(x=>x.off)).toBe(true)
 })
 it('does not infer muscle-specific comfort from another muscle rating',()=>{
  const S=mkMulti({chest:{min:12,max:16},quadriceps:{min:12,max:16}})
  delete S.dayForm['mesocycle-feedback:'+days[3]+':quadriceps']
  expect(mesocycleReview(S,today).groups.quadriceps.kind).toBe('insufficient')
  expect(mesocycleProposal(S,today).changes.map(x=>x.exercise)).toEqual(['0025'])
  expect(saveMuscleFeedback(S,days[3],'quadriceps',{pump:1,sore:2,jointPain:1},today)).toBe(true)
  expect(muscleFeedbackOf(S,days[3],'quadriceps').sore).toBe(2)
 })
 it('prioritizes a shared muscle asking for reduction and blocks conflicting increases',()=>{
  const S=mkMulti({chest:{min:12,max:16},triceps:{min:1,max:16}},{triceps:{pump:3,sore:4,jointPain:2}})
  expect(musclesOf(EXIDX['0025']).triceps).toBeGreaterThan(0)
  const review=mesocyclePreview(S,today)
  expect(review.groups.chest.kind).toBe('increase')
  expect(review.groups.triceps.kind).toBe('reduce')
  expect(review.changes.every(c=>c.delta<0)).toBe(true)
  expect(review.blockers.length).toBeGreaterThan(0)
 })
 it('rejects overlapping additions when another group reports pain, even if low volume',()=>{
  const S=mkMulti({chest:{min:12,max:16},triceps:{min:1,max:16}},{triceps:{pump:3,sore:4,jointPain:5}})
  expect(mesocycleProposal(S,today)).toBeNull()
 })
 it('preserves managed regular-week program weights and stamps, protects programmed deload',()=>{
  const S=mkMulti({chest:{min:12,max:16}})
  S.programmes={P:{id:'P',name:'Managed',at:1,days:{3:['r'],5:['r']},weeks:[{t:{'0025':{pct:75}},rpe:7},{deload:true},{rpe:8}]}}
  expect(startProgramme(S,'P','2026-12-14')).toBe(true)
  const p=mesocycleProposal(S,today)
  expect(p.changes).toHaveLength(1)
  expect(p.d).toBe('2026-12-16')
  const before=buildSessionEntries({...S,active:{d:p.d}},S.routines[0])[0]
  expect(before.plan.kind).toBe('programme')
  applyMesocycle(S,p,today,2)
  const after=buildSessionEntries({...S,active:{d:p.d}},S.routines[0])[0]
  expect(after.plan).toEqual(before.plan)
  expect(after.sets.filter(s=>!isWarmupRow(s))).toHaveLength(p.to)
  expect(after.sets[0].w).toBe(before.sets[0].w)
  expect(S.programmes.P.weeks[1].deload).toBe(true)
 })
 it('exposes specialized policy blockers without mutating their rows',()=>{
  const S=mkMulti({chest:{min:12,max:16}})
  S.routines[0].ex[0]={...cfg,prog:'wendler',tm:60,tmU:'kg'}
  const p=mesocyclePreview(S,today)
  expect(p.changes).toHaveLength(0)
  expect(p.blockers.some(b=>b.exercise==='0025'&&/policy|Specialized|Nonordinary/.test(b.reason))).toBe(true)
 })
})
