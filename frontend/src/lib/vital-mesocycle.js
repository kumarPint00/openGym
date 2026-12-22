// Private multi-muscle rolling training block; automatic review is foreground-only.
import { shiftDay, previewDay } from './vital-week-preview.js'
import { workoutDay, modeOf, isPerSide } from './history.ts'
import { EXIDX } from './exercises.ts'
import { MUSCLES, musclesOf, loadOfWorkouts } from './muscles.ts'
import { isWarmupRow } from './workout-model.ts'
import { buildSessionEntries } from './session-start.js'
import { targetsFor, eligibleMesocycleEntry } from './session-targets.js'
import { feedbackOf, plateauHints, undoVolumeReview } from './vital-volume-review.js'
import { formOf, isRough } from './daily-form.js'
import { scheduledStartOf } from './programme-start-date.js'
import { programmesOf } from './programmes.js'
import { uid } from './format.ts'

const KEY='mesocycle-policy'
const journalKey=d=>'mesocycle-review:'+d
const ratingKey=(d,m)=>'mesocycle-feedback:'+d+':'+m
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))
const stamp=(S,key,v,now)=>{S.dayForm={...(S.dayForm||{}),[key]:{...v,_ts:now}}}
const validBounds=b=>b&&int(b.min,1,20)&&int(b.max,b.min,30)
const groupsOf=p=>p?.groups&&typeof p.groups==='object'&&!Array.isArray(p.groups)?p.groups:MUSCLES.includes(p?.muscle)?{[p.muscle]:{min:p.min,max:p.max}}:{}
const normalizedGroups=p=>Object.fromEntries(MUSCLES.filter(m=>Object.hasOwn(groupsOf(p),m)).map(m=>[m,groupsOf(p)[m]]))
const validGroups=p=>Object.keys(groupsOf(p)).length>0&&Object.entries(groupsOf(p)).every(([m,b])=>MUSCLES.includes(m)&&validBounds(b))
export function mesocyclePolicy(S){
  const p=S.dayForm?.[KEY]?.mesocycle
  if(!p||!date(p.start)||!int(p.weeks,3,8)||!validGroups(p))return null
  return {...p,groups:normalizedGroups(p)}
}
export function configureMesocycle(S,p,today,now=Date.now()){
  if(!date(today)||!p||!validGroups(p)||!int(p.weeks,3,8))return false
  const old=mesocyclePolicy(S)
  const start=old?.start||today
  stamp(S,KEY,{mesocycle:{enabled:p.enabled===true,groups:normalizedGroups(p),weeks:p.weeks,start,...(p.groups?{}:{legacyFeedback:true})}},now)
  return true
}
const age=(a,b)=>Math.floor((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000)
const round=n=>Math.round(n*10)/10
const musculature=(S,id)=>musclesOf(EXIDX[id]||S.customEx?.find(e=>e.id===id))
const readRating=(S,d,m)=>{const v=S.dayForm?.[ratingKey(d,m)]?.volumeFeedback;return v&&['pump','sore','jointPain'].every(k=>int(v[k],1,5))?v:null}
export const muscleFeedbackOf=readRating
function trainingDays(S,end,m){
 const start=shiftDay(end,-6)
 const workouts=(S.workouts||[]).filter(w=>workoutDay(w)>=start&&workoutDay(w)<=end&&loadOfWorkouts([w])[m]>0)
 return {start,workouts,days:[...new Set(workouts.map(workoutDay))].sort().reverse()}
}
export function muscleFeedbackDates(S,today,m){return trainingDays(S,today,m).days}
export function saveMuscleFeedback(S,d,m,v,today,now=Date.now()){
 if(!MUSCLES.includes(m)||!muscleFeedbackDates(S,today,m).includes(d)||!v||!['pump','sore','jointPain'].every(k=>int(v[k],1,5)))return false
 stamp(S,ratingKey(d,m),{volumeFeedback:{pump:v.pump,sore:v.sore,jointPain:v.jointPain}},now);return true
}
function window(S,end,m,p){
 const {start,workouts,days}=trainingDays(S,end,m)
 // Migrated single-focus configurations may use their original day feedback.
 const legacy=!!p.legacyFeedback||(!p.groups||!!p.muscle)
 const ratings=days.map(d=>readRating(S,d,m)||(legacy?feedbackOf(S,d):null)).filter(Boolean)
 return {start,end,volume:round(loadOfWorkouts(workouts)[m]||0),days:days.length,rated:ratings.length,ratings,
  rough:Array.from({length:7},(_,i)=>shiftDay(end,-i)).filter(d=>isRough(formOf(S,d))).length}
}
const complete=w=>w.days>=2&&w.rated===w.days
const comfortable=w=>complete(w)&&w.ratings.every(r=>r.jointPain===1&&r.sore<=2)
const lowPump=w=>comfortable(w)&&w.ratings.every(r=>r.pump<=2)
export function mesocycleReview(S,today){
 const p=mesocyclePolicy(S);if(!p||today<p.start)return null
 const completed=Math.floor(age(today,p.start)/7),end=shiftDay(p.start,completed*7-1)
 const allHints=plateauHints(S)
 const groups=Object.fromEntries(Object.entries(p.groups).map(([m,b])=>{
  const weeks=Array.from({length:Math.min(completed,8)},(_,i)=>window(S,shiftDay(end,-i*7),m,p))
  const [last,prior]=weeks,recent=window(S,today,m,p)
  const plateau=allHints.some(h=>musculature(S,h.id)[m]>=0.5)
  const kind=!last?'wait':[...last.ratings,...recent.ratings].some(r=>r.jointPain>=4)?'pain':!complete(last)?'insufficient':
    last.ratings.filter(r=>r.sore>=4||r.jointPain>=3).length>=2||last.rough>=2||plateau||completed%p.weeks===0||last.volume>b.max?'reduce':
    prior&&lowPump(last)&&lowPump(prior)&&last.volume<b.min&&prior.volume<b.min&&recent.ratings.every(r=>r.jointPain===1&&r.sore<=2)&&recent.rough===0?'increase':'maintain'
  return [m,{...b,weeks,kind,plateau}]
 }))
 const first=Object.values(groups)[0]
 return {p,groups,completed,end,weeks:first.weeks,kind:first.kind,plateau:first.plateau}
}
// Plan only date-specific existing workouts. Query the actual session builder with the date
// context so managed regular-week targets and dynamic row counts match the eventual logger.
export function mesocyclePreview(S,today){
 const review=mesocycleReview(S,today)
 if(!review)return null
 const {p,end,groups}=review, blockers=[]
 if(S.dayForm?.[journalKey(end)])return {...review,changes:[],blockers:['This completed week was already reviewed.']}
 if(S.active||S.queue||programmesOf(S).some(scheduledStartOf))return {...review,changes:[],blockers:['Finish the running workout or resolve the scheduled programme before adjusting.']}
 const totals=Object.fromEntries(Object.keys(groups).map(m=>[m,0])),candidates=[],conflicted=new Set()
 for(let i=1;i<=7;i++){
  const d=shiftDay(today,i),day=previewDay(S,d,today)
  if(day.status!=='planned')continue
  for(const r of (S.routines||[]).filter(r=>day.ids.includes(r.id))){
   const entries=buildSessionEntries({...S,active:{d}},r),occupied=targetsFor(S,r.id,d).length
   for(const [slot,cfg] of (r.ex||[]).entries()){
    const weights=musculature(S,cfg.id),e=entries[slot]
    if(!e)continue
    const work=e.sets.filter(s=>!isWarmupRow(s))
    const hit=Object.keys(groups).filter(m=>weights[m]>0)
    if(!hit.length)continue
    for(const m of hit){totals[m]+=work.length*weights[m];if(occupied)conflicted.add(m)}
    const blocker=occupied?'Existing dated prescription':eligibleMesocycleEntry(e,cfg,r,{modeOf,isPerSide})
    if(blocker){blockers.push({d,routine:r.name,exercise:cfg.id,reason:blocker});continue}
    candidates.push({rid:r.id,d,name:r.name,exercise:cfg.id,slot,cfg,weights,from:work.length})
   }
  }
 }
 const planned={...totals},changes=[],touched=new Set(),selected=new Set()
 // Reduce first. A shared exercise satisfies all affected reduction groups. Do not add to
 // a group asking to reduce/hold due to insufficient data/pain, or push any tracked group above cap.
 const urgent=Object.entries(groups).filter(([,g])=>g.kind==='reduce')
 const additions=Object.entries(groups).filter(([,g])=>g.kind==='increase')
 for(const [m,g] of [...urgent,...additions]){
  if(touched.has(m))continue
  const delta=g.kind==='reduce'?-1:1
  const eligible=candidates.filter(c=>c.weights[m]>=0.5&&!selected.has(c.rid+'|'+c.d+'|'+c.slot)&&!Object.keys(groups).some(k=>c.weights[k]>0&&groups[k].kind==='pain')&&
   (delta<0?c.from>=2:
    c.from<6&&totals[m]<g.min&&!conflicted.has(m)&&Object.entries(groups).every(([k,b])=>!c.weights[k]||(!conflicted.has(k)&&['increase','maintain'].includes(b.kind)&&totals[k]+c.weights[k]<=b.max&&!touched.has(k)))))
  const c=eligible.find(c=>delta>0||Object.entries(groups).every(([k,b])=>!c.weights[k]||b.kind==='reduce'||totals[k]-c.weights[k]>=b.min))
    ||(delta<0?eligible.find(c=>Object.entries(groups).every(([k,b])=>!c.weights[k]||b.kind==='reduce')):null)
  if(!c){blockers.push({muscle:m,reason:'No safe overlapping exercise/date within configured landmarks'});continue}
  selected.add(c.rid+'|'+c.d+'|'+c.slot)
  for(const k of Object.keys(groups))if(c.weights[k]>0){totals[k]+=delta*c.weights[k];if(groups[k].kind===g.kind)touched.add(k)}
  changes.push({rid:c.rid,d:c.d,name:c.name,exercise:c.exercise,slot:c.slot,from:c.from,to:c.from+delta,delta,expectedSlot:JSON.stringify(c.cfg),impacts:Object.fromEntries(Object.keys(groups).filter(k=>c.weights[k]>0).map(k=>[k,round(delta*c.weights[k])]))})
 }
 return {...review,changes,blockers,planned:Object.fromEntries(Object.entries(planned).map(([k,v])=>[k,round(v)])),after:Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,round(v)]))}
}
export function mesocycleProposal(S,today){
 const p=mesocyclePreview(S,today)
 if(!p?.p.enabled||!p.changes.length)return null
 return {...p,...(p.changes.length===1?{...p.changes[0],kind:p.changes[0].delta>0?'increase':'reduce'}:{})}
}
export function applyMesocycle(S,proposed,today,now=Date.now()){
 if(!proposed||JSON.stringify(mesocycleProposal(S,today))!==JSON.stringify(proposed))return null
 const batches=new Map(),policyRecord=S.dayForm?.[KEY]
 for(const c of proposed.changes){
  const key=c.rid+'|'+c.d
  if(!batches.has(key))batches.set(key,{rid:c.rid,d:c.d,unit:S.unit==='lb'?'lb':'kg',by:'VITAL mesocycle',vitalMesocycleBatch:true,mesocycleEnd:proposed.end,mesocyclePolicyStamp:policyRecord?._ts??null,mesocycleStart:policyRecord?.mesocycle?.start,_ts:now,ex:[]})
  batches.get(key).ex.push({id:c.exercise,slot:c.slot,delta:c.delta,expectedSlot:c.expectedSlot,expectedSets:c.from})
 }
 const changes=Object.fromEntries([...batches.values()].map(target=>[uid(),target]))
 S.sessionTargets={...(S.sessionTargets||{}),...changes}
 stamp(S,journalKey(proposed.end),{review:{...proposed,adjustments:proposed.changes,changes}},now)
 return Object.keys(changes)[0]
}
export function latestMesocycleChange(S){
 return Object.entries(S.dayForm||{}).filter(([k,v])=>k.startsWith('mesocycle-review:')&&v?.review).sort(([a],[b])=>b.localeCompare(a))[0]?.[1]?.review||null
}
export function undoMesocycle(S,review,now=Date.now()){
 if(!review||review.undone||!undoVolumeReview(S,review.changes,now))return false
 stamp(S,journalKey(review.end),{review:{...review,undone:true}},now);return true
}
