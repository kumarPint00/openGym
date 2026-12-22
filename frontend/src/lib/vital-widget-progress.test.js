import { describe, it, expect } from 'vitest'
import { buildVitalWidgetProgress } from './vital-widget-progress.js'
const session=(d,w=20,r=5,minutes=30)=>({id:d,d,start:1000,end:1000+minutes*60000,entries:[{id:'0025',target:{mode:'reps'},sets:[{w,r,done:true}]}]})
describe('Android progress widgets',()=>{
 it('aggregates completed sessions and calendar days, not plans or future entries',()=>{
   const s={weekStart:1,unit:'kg',workouts:[session('2026-12-01'),session('2026-12-21'),session('2026-12-21'),session('2026-12-22'),session('2026-12-23'),session('2026-11-01'),session('2026-11-30')]}
   const data=buildVitalWidgetProgress(s,'2026-12-22')
   const f=data.frames['2026-12-22']
   expect(Object.keys(data.frames)).toHaveLength(8)
   expect(f.calendar).toHaveLength(42)
   expect(f.calendar[0]).toBeNull()
   expect(f.calendar[1]).toMatchObject({day:1,done:true})
   expect(f.calendar.find(c=>c?.day===22)).toMatchObject({today:true,done:true})
   expect(f.calendar.find(c=>c?.day===23)).toMatchObject({future:true,done:false})
   expect(f.weekly[0].value).toBe('3')
   expect(f.weekly[1].value).toMatch(/1h 30m/)
   expect(f.monthly[0].value).toBe('4')
   expect(f.monthly[0].delta).toBe('+3')
   expect(f.completedDays).toBe('1, 21, 22')
 })
 it('precomputes month rollover, leap days and starts Sunday',()=>{
   const data=buildVitalWidgetProgress({weekStart:0,workouts:[session('2024-02-29')]},'2024-02-29')
   expect(data.frames['2024-02-29'].calendar.filter(Boolean)).toHaveLength(29)
   const march=data.frames['2024-03-01']
   expect(march.calendar.filter(Boolean)).toHaveLength(31)
   expect(march.calendar[5]).toMatchObject({day:1,today:true,done:false})
   expect(march.monthly[0].value).toBe('0')
 })
 it('dates compare like-for-like elapsed windows and expose missing imported measures',()=>{
   const data=buildVitalWidgetProgress({weekStart:1,workouts:[
      {id:'old',d:'2026-12-15'},session('2026-12-17'),session('2026-12-21'),
      {id:'new',d:'2026-12-22',vol:10}
   ]},'2026-12-22')
   const f=data.frames['2026-12-22']
   expect(f.weekly[0]).toMatchObject({value:'2',delta:'+1'})
   expect(f.weekly[1].value).toContain('*')
   expect(f.weekly[1].delta).toBe('–')
   expect(f.weeklyPartial).toBe(true)
   expect(JSON.stringify(data)).not.toContain('0025')
 })
})
