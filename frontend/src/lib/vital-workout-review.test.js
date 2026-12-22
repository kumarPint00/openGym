import { describe, expect, it } from 'vitest'
import { reviewWorkout } from './vital-workout-review.js'
const exercise=(id,sets,planned={sets:2,reps:8})=>({id,sets,planned})
const set=(w,r=8,done=true)=>({w,r,done})
const w=(id,d,start,entries,extra={})=>({id,d,start,end:start+120000,entries,...extra})
describe('Offline completed-workout analysis',()=>{
  it('counts only completed working units and distinct exercises; excludes later, different and unchecked sessions',()=>{
    const current=w('current','2026-12-22',500000,[exercise('0025',[set(25),set(25,8,false),{...set(10),warmup:true}]),exercise('0026',[set(15)])])
    const earlier=w('earlier','2026-12-22',100000,[exercise('0026',[set(12)]),exercise('0025',[set(20)])])
    const future=w('future','2026-12-22',900000,[exercise('0025',[set(100)]),exercise('0026',[set(100)])])
    const other=w('other','2026-12-22',300000,[exercise('0025',[set(200)]),exercise('0026',[set(20,8,false)])])
    const state={unit:'kg',workouts:[current,earlier,future,other]}
    const raw=JSON.stringify(state)
    const r=reviewWorkout(state,current)
    expect(r.current.ids).toEqual(['0025','0026'])
    expect(r.current.sets).toBe(2)
    expect(r.current.volume).toBe(320)
    expect(r.current.duration).toBe(120000)
    expect(r.previous.w.id).toBe('earlier')
    expect(r.previous.data.volume).toBe(256)
    expect(r.current.feedback[0].holding).toBe(true)
    expect(JSON.stringify(state)).toBe(raw)
  })
  it('reports missing time and work honestly; does not compare an empty session',()=>{
    const current={id:'a',d:'2026-12-22',entries:[exercise('0025',[set(40,8,false)])]}
    const r=reviewWorkout({unit:'kg',workouts:[current]},current)
    expect(r.current).toMatchObject({ids:[],sets:0,duration:null,volume:null,records:0,feedback:[]})
    expect(r.previous).toBeNull()
  })
  it('does not guess order for an earlier-looking workout on the same date without timestamps',()=>{
    const prior={id:'a',d:'2026-12-22',entries:[exercise('0025',[set(20)])]}
    const current=w('b','2026-12-22',500000,[exercise('0025',[set(25)])],{prs:['0025','0025','unknown']})
    const r=reviewWorkout({unit:'kg',workouts:[current,prior]},current)
    expect(r.previous).toBeNull(); expect(r.current.records).toBe(1)
  })
})
