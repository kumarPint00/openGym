import { describe, expect, it } from 'vitest'
import { feedbackDates, feedbackOf, saveVolumeFeedback, weeklyVolumeAdvice, volumeReviewOptions, applyVolumeReview, undoVolumeReview, plateauHints } from './vital-volume-review.js'
import { buildSessionEntries } from './session-start.js'
import { mergeStates } from './sync-merge.ts'
import { withForm } from './daily-form.js'
import { isWarmupRow } from './workout-model.ts'
const today='2026-12-22'
const cfg={id:'0025',sets:3,reps:8,weight:50,prog:'linear',inc:2.5}
const mk=()=>({unit:'kg',routines:[{id:'r',name:'Push',ex:[cfg]}],week:{1:['r'],3:['r'],5:['r']},dayPlan:{},workouts:['2026-12-18','2026-12-21'].map((d,i)=>({id:'w'+i,rid:'r',d,entries:[{id:'0025',rid:'r',target:cfg,sets:Array.from({length:3},()=>({w:50,r:8,done:true}))}]}))})
const rate=S=>{ for(const d of feedbackDates(S,today))saveVolumeFeedback(S,d,{pump:3,sore:4,jointPain:1},today,1);return S }
describe('weekly volume review',()=>{
  it('requires two distinct training days and does not infer unlogged feedback',()=>{
    const S=mk();expect(weeklyVolumeAdvice(S,today)).toMatchObject({kind:'insufficient',ratedDays:0})
    expect(saveVolumeFeedback(S,'2026-12-20',{pump:2,sore:4,jointPain:1},today)).toBe(false)
    expect(saveVolumeFeedback(S,'2026-12-21',{pump:2,sore:7,jointPain:1},today)).toBe(false)
    expect(saveVolumeFeedback(S,'2026-12-21',{pump:2,sore:4,jointPain:1},today)).toBe(true)
    expect(weeklyVolumeAdvice(S,today).kind).toBe('insufficient')
  })
  it('preserves post-workout feedback through a later readiness check-in',()=>{
    const S=rate(mk());S.dayForm=withForm(S.dayForm,'2026-12-21',{sleep:2,energy:3},2)
    expect(feedbackOf(S,'2026-12-21')).toEqual({pump:3,sore:4,jointPain:1})
  })
  it('keeps readiness and feedback separate across concurrent dated sync',()=>{
    const a=rate(mk());const b={...mk(),dayForm:{'2026-12-21':{sleep:2,_ts:3}}}
    const S=mergeStates({...a,_ts:2},{...b,_ts:3})
    expect(S.dayForm['2026-12-21'].sleep).toBe(2)
    expect(feedbackOf(S,'2026-12-21').sore).toBe(4)
  })
  it('reports repeated poor readiness without inferring absent days',()=>{
    const S=mk(); S.dayForm={'2026-12-21':{sleep:1,energy:1},'2026-12-20':{sleep:2,energy:1}}
    expect(weeklyVolumeAdvice(S,today)).toMatchObject({roughDays:2,ratedDays:0,kind:'insufficient'})
    rate(S);expect(weeklyVolumeAdvice(S,today).kind).toBe('reduce')
  })
  it('refuses changes with high joint pain or managed programmes',()=>{
    const S=rate(mk());saveVolumeFeedback(S,'2026-12-21',{pump:2,sore:4,jointPain:4},today)
    expect(weeklyVolumeAdvice(S,today).kind).toBe('pain')
    expect(volumeReviewOptions(S,today)).toEqual([])
    rate(S);S.active={d:today};expect(volumeReviewOptions(S,today)).toEqual([])
  })
  it('low pump cannot automatically increase volume',()=>{
    const S=mk();for(const d of feedbackDates(S,today))saveVolumeFeedback(S,d,{pump:1,sore:1,jointPain:1},today)
    expect(weeklyVolumeAdvice(S,today).kind).toBe('review');expect(volumeReviewOptions(S,today)).toEqual([])
  })
  it('reviews dated reduced sets without editing templates/history, builds real logger rows and supports checked undo',()=>{
    const S=rate(mk()),original=structuredClone(S)
    const [p]=volumeReviewOptions(S,today)
    expect(p).toMatchObject({from:3,to:2,days:['2026-12-23','2026-12-25','2026-12-28']})
    const changes=applyVolumeReview(S,p,today,2)
    expect(Object.keys(changes)).toHaveLength(3)
    expect(S.routines).toEqual(original.routines);expect(S.workouts).toEqual(original.workouts)
    const state={...S,active:{d:p.days[0]}}
    const [entry]=buildSessionEntries(state,S.routines[0])
    expect(entry.sets.filter(s=>!isWarmupRow(s))).toHaveLength(2)
    expect(entry.noProg).toBe(true)
    expect(entry.target.sets).toBe(2)
    expect(buildSessionEntries({...S,active:{d:'2026-12-30'}},S.routines[0])[0].sets.filter(s=>!isWarmupRow(s))).toHaveLength(3)
    expect(undoVolumeReview(state,changes,3)).toBe(true)
    expect(buildSessionEntries(state,S.routines[0])[0].sets.filter(s=>!isWarmupRow(s))).toHaveLength(3)
  })
  it('refuses a stale preview or conflicting date target; refuses undo after a newer change',()=>{
    const S=rate(mk()),[p]=volumeReviewOptions(S,today)
    S.sessionTargets={coach:{rid:'r',d:p.days[0],_ts:2}}
    expect(applyVolumeReview(S,p,today)).toBeNull()
    delete S.sessionTargets
    const changes=applyVolumeReview(S,p,today);const id=Object.keys(changes)[0]
    S.sessionTargets[id]={...S.sessionTargets[id],used:'done'}
    expect(undoVolumeReview(S,changes)).toBe(false)
  })
  it('refuses a dated target if the routine was edited afterwards',()=>{
    const S=rate(mk()),[p]=volumeReviewOptions(S,today)
    applyVolumeReview(S,p,today)
    S.routines=[{...S.routines[0],ex:[{...cfg,reps:6}]}]
    const [entry]=buildSessionEntries({...S,active:{d:p.days[0]}},S.routines[0])
    expect(entry.sets.filter(s=>!isWarmupRow(s))).toHaveLength(3)
  })
  it('flags repeated stalls without modifying the programme',()=>{
    const S=mk();S.workouts.forEach(w=>w.entries[0].sets.forEach(s=>s.r=2))
    expect(plateauHints(S)[0]).toMatchObject({id:'0025',stalls:2,kind:'hold'})
  })
})
