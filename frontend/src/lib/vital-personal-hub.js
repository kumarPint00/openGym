/* Private device presentation preferences and optional challenges. These never join server sync,
   imported training backups or public profile data. Records remain the source of all progress. */
import { workoutDay, sessionVolume, doneUnits } from './history.ts'
import { weekKey, weekStartOf } from './format.ts'
import { LB_KG } from './units.js'
import { canonicalExId } from './exercises.ts'

export const HUB_PREFIX = 'vital_personal_hub_v1:'
export const MONTHLY_GOALS = [
  ...[4,8,12,16].map(n=>({id:'workouts-'+n,kind:'workouts',target:n})),
  ...[50000,100000,150000,200000,500000].map(n=>({id:'volume-'+n,kind:'volume',target:n})),
  ...[5000,10000,15000,20000,50000].map(n=>({id:'session-'+n,kind:'session',target:n})),
]
const IDS=new Set(MONTHLY_GOALS.map(x=>x.id))
const cleanText=(v,n)=>typeof v==='string'?v.trim().slice(0,n):''
const validPhoto=v=>typeof v==='string'&&v.length<=150000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)?v:''
export const cleanHub = input => {
  const p=input && typeof input==='object'?input:{}
  const months={}
  Object.entries(p.months||{}).filter(([k,v])=>/^\d{4}-(0[1-9]|1[0-2])$/.test(k)&&Array.isArray(v)).sort(([a],[b])=>a.localeCompare(b)).slice(-24)
    .forEach(([k,v])=>{months[k]=[...new Set(v.filter(id=>IDS.has(id)))]})
  return {name:cleanText(p.name,60),bio:cleanText(p.bio,240),photo:validPhoto(p.photo),weekly:Number.isInteger(p.weekly)&&p.weekly>=1&&p.weekly<=7?p.weekly:null,months}
}
export const readHub = (scope,storage=localStorage) => {
  try{return cleanHub(JSON.parse(storage.getItem(HUB_PREFIX+scope)||'{}'))}catch{return cleanHub({})}
}
export const saveHub = (scope,value,storage=localStorage) => {
  const next=cleanHub(value);storage.setItem(HUB_PREFIX+scope,JSON.stringify(next));return next
}
export function monthProgress(S,today,joined=[]){
  const month=today.slice(0,7)
  const seen=new Set()
  const rows=(S.workouts||[]).filter(w=>{
    const d=workoutDay(w);if(!d||!d.startsWith(month)||d>today||w?.id&&seen.has(w.id))return false
    if(w?.id)seen.add(w.id);return true
  })
  const volumes=rows.map(w=>sessionVolume(w,S)*(S.unit==='lb'?LB_KG:1))
  const values={workouts:rows.length,volume:volumes.reduce((a,b)=>a+b,0),session:Math.max(0,...volumes)}
  return MONTHLY_GOALS.map(g=>({...g,value:values[g.kind],joined:joined.includes(g.id),done:values[g.kind]>=g.target,pct:Math.min(1,values[g.kind]/g.target)}))
}
export function weeklyProgress(S,today){
  const start=weekKey(today,weekStartOf(S))
  return new Set((S.workouts||[]).map(workoutDay).filter(d=>d&&d>=start&&d<=today)).size
}
export function performedExercises(S){
  const map=new Map()
  ;(S.workouts||[]).forEach(w=>{
    const date=workoutDay(w);if(!date)return
    ;(w.entries||[]).forEach(e=>{
      if(typeof e?.id!=='string'||!e.sets?.some(s=>doneUnits(s)>0))return
      const id=canonicalExId(e.id),old=map.get(id)
      const count=e.sets.reduce((n,s)=>n+doneUnits(s),0)
      const source=e.exercise||e.ex||{id,n:e.name||e.id}
      map.set(id,{id,date:old&&old.date>date?old.date:date,sets:(old?.sets||0)+count,source:old?.source||source})
    })
  })
  return [...map.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))
}
export function weighDays(S,today){
  // Local day strings, at noon to survive DST. Multiple weigh-ins on one day count once.
  const keys=new Set((S.bodyweight||[]).filter(x=>Number(x?.w)>0).map(x=>x.d))
  return Array.from({length:30},(_,i)=>{
    const d=new Date(today+'T12:00:00');d.setDate(d.getDate()-29+i)
    const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
    return {date,logged:keys.has(date)}
  })
}
