import { describe, expect, it } from 'vitest'
import { applyFinishReview, reviewDraft, providerChoices } from './vital-finish-review.js'
const start = new Date(2026, 10, 10, 8, 10, 23, 11).getTime()
const w = {id:'one',d:'2026-11-10',start,end:start+63099,name:'Session',entries:[],note:'old',prs:[]}
const initial = reviewDraft(w), now = start+3600000
const finish = (patch, available) => applyFinishReview(w,{...initial,...patch}, initial,{now,available})
describe('manual finish review',()=>{
  it('keeps exact measured duration and date when fields are merely displayed',()=>{
    const {workout,retimed}=finish({})
    expect(retimed).toBe(false); expect(workout.start).toBe(w.start); expect(workout.end).toBe(w.end)
    expect(workout.finishShare).toEqual({health:false,strava:null,fitbit:null})
    expect(w.finishShare).toBeUndefined()
  })
  it('writes only the accepted details, translates the local clock, and retains the record id',()=>{
    const r=finish({name:' Push ',date:'2026-11-09',time:'06:12',duration:42,durationEdited:true,type:'strength',effort:4,note:' felt good '})
    expect(r.retimed).toBe(true);expect(r.workout.id).toBe(w.id);expect(r.workout.name).toBe('Push');expect(r.workout.note).toBe('felt good')
    expect(r.workout.end-r.workout.start).toBe(42*60000);expect(new Date(r.workout.start).getHours()).toBe(6)
    expect(r.workout.sessionReview).toEqual({type:'strength',effort:4})
  })
  it.each([{duration:0,durationEdited:true},{duration:1441,durationEdited:true},{date:'2026-11-31'},{time:'23:00'},{date:'2026-11-11'},{name:' '},{time:'09:70'}])('rejects invalid finish details %j',patch=>expect(finish(patch).error).toBeTruthy())
  it('requires an exact available target and explicit boolean consent',()=>{
    expect(finish({share:{health:true,strava:'s1',fitbit:'invalid'}},{health:true,strava:'s1',fitbit:'g1'}).workout.finishShare).toEqual({health:true,strava:'s1',fitbit:null})
    expect(finish({share:{health:'yes',strava:'s1',fitbit:'g1'}}).workout.finishShare).toEqual({health:false,strava:null,fitbit:null})
  })
  it('only offers an active connection already configured for workout finishes',()=>{
    expect(providerChoices({connections:[{provider:'strava',id:'s',status:'connected',paused:false,events:['workout.finished']},{provider:'fitbit',id:'g',status:'connected',paused:false,events:[]}]})).toEqual({strava:'s',fitbit:null})
    expect(providerChoices({connections:[{provider:'strava',id:'s',status:'attention',paused:false,events:['workout.finished']}]})).toEqual({strava:null,fitbit:null})
  })
})
