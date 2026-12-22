// Fit3 has no app runtime we can target. Samsung Health is the only origin accepted here.
// It can contain phone and other Samsung device records; never infer exact band provenance.
import { isoOf } from './format.ts'
import { unionOf, minus } from './vitals.js'
export const SAMSUNG_ORIGIN='com.sec.android.app.shealth'
export const SAMSUNG_SCHEMA=2
export const SAMSUNG_READS=['steps','heartRate','sleep','exercise','exerciseCalories','distance','nutrition']
export const SAMSUNG_FIELDS={
  steps:['steps'],heartRate:['hrAvg','hrMin','hrMax'],sleep:['sleepMin','lightMin','deepMin','remMin','awakeMin'],
  exercise:['exerciseMin'],exerciseCalories:['exerciseKcal'],distance:['distanceM'],nutrition:['kcal','protein','carbs','fat']
}
const ranges={steps:[0,150000],hrAvg:[25,250],hrMin:[25,250],hrMax:[25,250],exerciseMin:[0,1440],exerciseKcal:[0,30000],distanceM:[0,500000],kcal:[0,30000],protein:[0,2000],carbs:[0,4000],fat:[0,3000]}
const validDay=(d,from,to)=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>=from&&d<=to&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d
export const samsungReads=xs=>SAMSUNG_READS.filter(x=>Array.isArray(xs)&&xs.includes(x))
export function samsungRange(now=Date.now()){
  const today=new Date(now), from=new Date(now); from.setDate(from.getDate()-29)
  return {from:isoOf(from),today:isoOf(today)}
}
// Total sleep minus awake time, including naps, assigned to the date the session ends.
// Stage spans are clipped to sessions and disjoint; conflicting stage assignments stay unknown.
function stageRows(input){
  const spans=(Array.isArray(input)?input:[]).filter(x=>Number.isFinite(x?.s)&&Number.isFinite(x?.e)&&x.e>x.s&&x.e-x.s<=86400000&&[0,1,3,4,5].includes(x.a))
  const bases=unionOf(spans.filter(x=>x.a===0).map(x=>[x.s,x.e]))
  const out={}
  const clip=(xs,s,e)=>unionOf(xs.map(([a,b])=>[Math.max(a,s),Math.min(b,e)]))
  const pick=a=>unionOf(spans.filter(x=>x.a===a).map(x=>[x.s,x.e]))
  const minutes=xs=>xs.reduce((n,[s,e])=>n+(e-s)/60000,0)
  for(const [s,e] of bases){
    const day=isoOf(new Date(e)), row=out[day]||(out[day]={})
    const awake=clip(pick(1),s,e), sleeping=minus([[s,e]],awake)
    row.sleepMin=(row.sleepMin||0)+minutes(sleeping)
    if(awake.length)row.awakeMin=(row.awakeMin||0)+minutes(awake)
    for(const [key,n] of [['lightMin',3],['deepMin',4],['remMin',5]]){
      const selected=minus(clip(pick(n),s,e),unionOf([...awake,...[3,4,5].filter(a=>a!==n).flatMap(pick)]))
      if(selected.length)row[key]=(row[key]||0)+minutes(selected)
    }
  }
  for(const row of Object.values(out))for(const k of Object.keys(row))row[k]=Math.round(Math.min(1440,row[k]))
  return out
}
export function samsungSnapshot(raw, requested, now=Date.now()){
  const selected=samsungReads(requested),{from,today}=samsungRange(now)
  if(raw?.origin!==SAMSUNG_ORIGIN||raw?.schema!==SAMSUNG_SCHEMA)throw new Error('Unexpected or unverifiable Samsung Health snapshot')
  const states={},days={}
  for(const cat of SAMSUNG_READS)states[cat]=!selected.includes(cat)?'off':['ok','denied','failed'].includes(raw?.states?.[cat])?raw.states[cat]:'failed'
  for(const row of Array.isArray(raw.rows)?raw.rows:[]){
    if(!validDay(row?.d,from,today))continue
    const next={}
    for(const cat of SAMSUNG_READS)if(states[cat]==='ok')for(const key of SAMSUNG_FIELDS[cat]){
      const v=row[key], range=ranges[key]
      if(Array.isArray(row.observed)&&row.observed.includes(key)&&range&&typeof v==='number'&&Number.isFinite(v)&&v>=range[0]&&v<=range[1])next[key]=Math.round(v*10)/10
    }
    if(Object.keys(next).length)days[row.d]={...days[row.d],...next}
  }
  if(states.sleep==='ok')for(const [d,row] of Object.entries(stageRows(raw.sleep)))if(validDay(d,from,today))days[d]={...days[d],...row}
  return {schema:SAMSUNG_SCHEMA,origin:SAMSUNG_ORIGIN,from,today,at:now,states,days}
}
// Guard the display even if Android permissions changed while another app was open.
export function visibleSamsung(file, granted, selected=file?.samsungReads){
  if(file?.samsung?.origin!==SAMSUNG_ORIGIN||file?.samsung?.schema!==SAMSUNG_SCHEMA)return null
  const snapshot=file.samsung, states={},days={}
  for(const cat of SAMSUNG_READS)states[cat]=!samsungReads(selected).includes(cat)?'off':granted?.[cat]!==true?'denied':snapshot.states?.[cat]||'failed'
  for(const [d,row] of Object.entries(snapshot.days||{})){
    const out={}
    for(const cat of SAMSUNG_READS)if(states[cat]==='ok')for(const key of SAMSUNG_FIELDS[cat])if(typeof row[key]==='number')out[key]=row[key]
    if(Object.keys(out).length)days[d]=out
  }
  return {...snapshot,states,days}
}
export function samsungTrend(snapshot,key,today,period=7){
  const day0=new Date(today+'T12:00:00'), from=new Date(day0);from.setDate(from.getDate()-period+1)
  return Object.entries(snapshot?.days||{}).filter(([d,row])=>validDay(d,isoOf(from),today)&&typeof row[key]==='number').sort(([a],[b])=>a.localeCompare(b)).map(([d,row])=>({d,v:row[key]}))
}
