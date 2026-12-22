import {describe,it,expect} from 'vitest'
import {cleanHub,readHub,saveHub,monthProgress,weeklyProgress,performedExercises,weighDays} from './vital-personal-hub.js'
const memory=()=>{const m=new Map();return{getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}}
const day='2026-12-22'
const record=(id,d,vol)=>({id,d,vol})
describe('personal hub local scope and honest goals',()=>{
 it('only stores allowed profile values and scopes accounts separately',()=>{
  const store=memory();saveHub('a',{name:' Alice ',bio:'private',photo:'https://untrusted.example/a',weekly:8,months:{'2026-12':['workouts-4','workouts-4','unknown']},secret:'do not keep'},store)
  expect(readHub('a',store)).toEqual({name:'Alice',bio:'private',photo:'',weekly:null,months:{'2026-12':['workouts-4']}})
  expect(readHub('b',store)).toEqual(cleanHub({}))
 })
 it('uses complete monthly local day records, stable kilograms and no duplicate IDs',()=>{
  const S={unit:'kg',workouts:[record('a','2026-12-01',4000),record('a','2026-12-01',4000),record('b',day,6000),record('future','2026-12-23',90000),record('old','2026-11-30',30000)]}
  const rows=monthProgress(S,day,['session-5000'])
  expect(rows.find(x=>x.id==='session-5000')).toMatchObject({value:6000,joined:true,done:true})
  expect(rows.find(x=>x.id==='volume-50000')).toMatchObject({value:10000,joined:false,done:false,pct:.2})
  expect(rows.find(x=>x.id==='workouts-4').value).toBe(2)
  expect(monthProgress({unit:'lb',workouts:[record('x',day,22046.2262185)]},day).find(x=>x.id==='session-10000').value).toBeCloseTo(10000)
 })
 it('weekly goals count distinct training days and weigh-in grid counts distinct days',()=>{
  expect(weeklyProgress({weekStart:1,workouts:[record('a',day,1),record('b',day,1),record('c','2026-12-21',1),record('d','2026-12-23',1),record('old','2026-12-20',1)]},day)).toBe(2)
  const days=weighDays({bodyweight:[{d:day,w:68},{d:day,w:68.1},{d:'2026-12-21',w:0}]},day)
  expect(days).toHaveLength(30);expect(days.at(-1)).toEqual({date:day,logged:true});expect(days.filter(d=>d.logged)).toHaveLength(1)
 })
 it('lists only genuinely completed exercises',()=>{
  const rows=performedExercises({workouts:[{d:day,entries:[{id:'0025',sets:[{done:true,w:20,r:8},{done:false,w:20,r:8}]},{id:'0047',sets:[{done:false}]}]}]})
  expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({id:'0025',sets:1,date:day})
 })
})
