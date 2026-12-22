import {describe,it,expect} from 'vitest'
import {samsungSnapshot,visibleSamsung,samsungTrend,samsungReads,SAMSUNG_ORIGIN} from './samsung-health.js'
import {wellnessTrainingDays} from './vital-analytics.js'
const now=new Date(2026,11,22,20).getTime()
const time=(d,h,m=0)=>new Date(2026,11,d,h,m).getTime()
const day='2026-12-22'
const raw={origin:SAMSUNG_ORIGIN,states:{steps:'ok',heartRate:'ok',nutrition:'ok',sleep:'ok',exercise:'ok',distance:'ok',exerciseCalories:'ok'},rows:[
  {d:day,steps:8532,hrAvg:72,hrMin:55,hrMax:142,kcal:1700,protein:90,carbs:160,fat:55,exerciseMin:45,distanceM:2000,exerciseKcal:280},
  {d:day,steps:9000},{d:'2026-12-21',steps:0},{d:'2026-12-99',steps:1},{d:'2026-11-20',steps:100},{d:day,hrMin:-1,protein:Infinity}
],sleep:[
  {s:time(21,23),e:time(22,7),a:0},
  {s:time(21,23),e:time(22,7),a:0},// duplicate
  {s:time(22,2),e:time(22,2,30),a:1},
  {s:time(21,23),e:time(22,1),a:3},
  {s:time(22,1),e:time(22,3),a:4}, // subtract awake period
  {s:time(22,5),e:time(22,6),a:5},
  {s:time(22,14),e:time(22,14,30),a:0}, // nap
]}
const selected=Object.keys(raw.states)
describe('Samsung Health snapshot',()=>{
  it('takes one per-day total per metric, rejects malformed and stale, subtracts awake time and includes naps',()=>{
    const s=samsungSnapshot(raw,selected,now)
    expect(s.days[day]).toEqual({steps:9000,hrAvg:72,hrMin:55,hrMax:142,kcal:1700,protein:90,carbs:160,fat:55,exerciseMin:45,distanceM:2000,exerciseKcal:280,sleepMin:480,lightMin:120,deepMin:90,remMin:60,awakeMin:30})
    expect(s.days['2026-12-21']).toEqual({steps:0})
    expect(Object.keys(s.days).length).toBe(2)
    expect(samsungSnapshot(raw,selected,now)).toEqual(s)
  })
  it('does not sum conflicting sleep stages, and hides absent stage breakdown',()=>{
    const x={...raw,sleep:[{s:time(22,0),e:time(22,2),a:0},{s:time(22,0),e:time(22,2),a:3},{s:time(22,1),e:time(22,2),a:4}]}
    expect(samsungSnapshot(x,['sleep'],now).days[day]).toEqual({sleepMin:120,lightMin:60})
    expect(samsungSnapshot({...x,sleep:[]},['sleep'],now).days).toEqual({})
  })
  it('rejects non-Samsung origin and drops denied/off/failed metrics',()=>{
    expect(()=>samsungSnapshot({...raw,origin:'other'},selected,now)).toThrow()
    const s=samsungSnapshot({...raw,states:{steps:'ok',nutrition:'denied',sleep:'failed'}},['steps','nutrition','sleep'],now)
    expect(s.days[day]).toEqual({steps:9000})
    expect(s.states.nutrition).toBe('denied')
    expect(s.states.sleep).toBe('failed')
    expect(s.states.heartRate).toBe('off')
    expect(samsungReads(['distance','distance','unknown'])).toEqual(['distance'])
  })
  it('guards display on changed permissions, then respects complete disabled cache',()=>{
    const s=samsungSnapshot(raw,selected,now)
    const file={samsung:s,samsungReads:selected}
    expect(visibleSamsung(file,{steps:true}).days[day]).toEqual({steps:9000})
    expect(visibleSamsung(file,{},[]).days).toEqual({})
    expect(visibleSamsung({},{})).toBeNull()
  })
  it('shows recorded zero, dates and coverage, not invented zeroes on missing days',()=>{
    const s=samsungSnapshot(raw,selected,now)
    expect(samsungTrend(s,'steps',day,7)).toEqual([{d:'2026-12-21',v:0},{d:day,v:9000}])
    expect(samsungTrend(s,'steps',day,1)).toEqual([{d:day,v:9000}])
  })
  it('feeds the sleep and nutrition overlay without overwriting manual diary or mixing sources',()=>{
    const s=samsungSnapshot(raw,selected,now)
    const [a]=wellnessTrainingDays({}, {},day,day,s,s)
    expect(a.sleep).toEqual({minutes:480,source:'device'})
    expect(a.kcal).toEqual({value:1700,partial:false,source:'device'})
    const [b]=wellnessTrainingDays({}, {[day]:{sleep_minutes:350,foods:[{kcal:300}]}},day,day,s,s)
    expect(b.sleep).toEqual({minutes:350,source:'journal'});expect(b.kcal).toEqual({value:300,partial:false});expect(b.protein).toBeNull()
  })
})
