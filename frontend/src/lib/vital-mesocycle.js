// Local, opt-in rolling training block. Targets are independent dated sessions, not routine
// mutations. A review runs when the owner opens the Training Review, not in the background.
import { shiftDay, previewDay } from './vital-week-preview.js'
import { workoutDay, modeOf, isPerSide } from './history.ts'
import { EXIDX } from './exercises.ts'
import { MUSCLES, musclesOf, loadOfWorkouts } from './muscles.ts'
import { isWarmupRow, isFailureSet, isSideSet } from './workout-model.ts'
import { isPyramid } from './pyramid.js'
import { buildPlannedEntry } from './session-start.js'
import { targetsFor, checkTarget } from './session-targets.js'
import { feedbackOf, plateauHints, undoVolumeReview } from './vital-volume-review.js'
import { formOf, isRough } from './daily-form.js'
import { scheduledStartOf } from './programme-start-date.js'
import { programmesOf, programmeStatus } from './programmes.js'
import { uid } from './format.ts'

const KEY='mesocycle-policy'
const journalKey=d=>'mesocycle-review:'+d
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))
const stamp=(S,key,v,now)=>{S.dayForm={...(S.dayForm||{}),[key]:{...v,_ts:now}}}
export function mesocyclePolicy(S){
  const p=S.dayForm?.[KEY]?.mesocycle
  if(!p||!date(p.start)||!int(p.weeks,3,8)||!MUSCLES.includes(p.muscle)||!int(p.min,1,20)||!int(p.max,p.min,30))return null
  return p
}
export function configureMesocycle(S,p,today,now=Date.now()){
  if(!date(today)||!p||!MUSCLES.includes(p.muscle)||!int(p.weeks,3,8)||!int(p.min,1,20)||!int(p.max,p.min,30))return false
  const old=mesocyclePolicy(S)
  const start=p.enabled&&old?.enabled?old.start:today
  stamp(S,KEY,{mesocycle:{enabled:p.enabled===true,muscle:p.muscle,min:p.min,max:p.max,weeks:p.weeks,start}},now)
  return true
}
const age=(a,b)=>Math.floor((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000)
const round=n=>Math.round(n*10)/10
function window(S,end,muscle){
  const start=shiftDay(end,-6)
  const workouts=(S.workouts||[]).filter(w=>workoutDay(w)>=start&&workoutDay(w)<=end&&w.entries?.some(e=>e.sets?.some(s=>s.done&&!isWarmupRow(s))))
  const days=[...new Set(workouts.map(workoutDay))]
  const ratings=days.map(d=>feedbackOf(S,d)).filter(Boolean)
  return {start,end,volume:round(loadOfWorkouts(workouts)[muscle]||0),days:days.length,rated:ratings.length,ratings,
    rough:Array.from({length:7},(_,i)=>shiftDay(end,-i)).filter(d=>isRough(formOf(S,d))).length}
}
const complete=w=>w.days>=2&&w.rated===w.days
const comfortable=w=>complete(w)&&w.ratings.every(r=>r.jointPain===1&&r.sore<=2)
const lowPump=w=>comfortable(w)&&w.ratings.every(r=>r.pump<=2)
export function mesocycleReview(S,today){
  const p=mesocyclePolicy(S)
  if(!p||today<p.start)return null
  const elapsed=age(today,p.start)
  const completed=Math.floor(elapsed/7)
  const end=shiftDay(p.start,completed*7-1)
  const weeks=Array.from({length:Math.min(completed,8)},(_,i)=>window(S,shiftDay(end,-i*7),p.muscle))
  if(!weeks.length)return {p,weeks,completed,kind:'wait',end}
  const [last,prior]=weeks
  // Pain guard checks ALL latest ratings even between complete weeks.
  const recent=window(S,today,p.muscle)
  if([...last.ratings,...recent.ratings].some(r=>r.jointPain>=4))return {p,weeks,completed,end,kind:'pain'}
  if(!complete(last))return {p,weeks,completed,end,kind:'insufficient'}
  const fatigued=last.ratings.filter(r=>r.sore>=4||r.jointPain>=3).length>=2||last.rough>=2
  const plateau=plateauHints(S).some(h=>musclesOf(EXIDX[h.id]||S.customEx?.find(e=>e.id===h.id))[p.muscle]>=0.5)
  const kind=fatigued||plateau||completed%p.weeks===0||last.volume>p.max?'reduce':
    prior&&lowPump(last)&&lowPump(prior)&&last.volume<p.min&&prior.volume<p.min&&recent.ratings.every(r=>r.jointPain===1&&r.sore<=2)&&recent.rough===0?'increase':'maintain'
  return {p,weeks,completed,end,kind,plateau}
}
const simple=cfg=>modeOf(cfg)==='reps'&&!cfg.sg&&!cfg.intensifier&&!cfg.backoff&&!cfg.lastToFailure&&!cfg.failureSets&&!cfg.bands&&!isPyramid(cfg)&&!isPerSide(cfg)
export function mesocycleProposal(S,today){
  const review=mesocycleReview(S,today)
  if(!review||!review.p.enabled||!['reduce','increase'].includes(review.kind)||S.active||S.queue||programmeStatus(S,today)?.run||programmesOf(S).some(scheduledStartOf)||S.dayForm?.[journalKey(review.end)])return null
  const {p,end,kind}=review
  const candidates=[]
  let planned=0, conflicts=false
  for(let i=1;i<=7;i++){
    const d=shiftDay(today,i)
    const day=previewDay(S,d,today)
    if(day.status!=='planned')continue
    for(const r of (S.routines||[]).filter(r=>day.ids.includes(r.id))){
      for(const [slot,cfg] of (r.ex||[]).entries()){
        const contribution=musclesOf(EXIDX[cfg.id]||S.customEx?.find(e=>e.id===cfg.id))[p.muscle]||0
        if(!contribution)continue
        if(targetsFor(S,r.id,d).length)conflicts=true
        const e=buildPlannedEntry(S,cfg,r)
        const work=e.sets.filter(s=>!isWarmupRow(s))
        planned+=work.length*contribution
        if(contribution<0.5||!simple(cfg)||r.excludeFromProgression||targetsFor(S,r.id,d).length||work.length!==cfg.sets||work.some(s=>isFailureSet(s)||isSideSet(s)||s.drops||s.clusters)||kind==='increase'&&work.length>=6||kind==='reduce'&&work.length<2)continue
        const row=s=>({w:Number(s.w||0),r:Number(s.r),...(isWarmupRow(s)?{warmup:true}:{}),...(Number.isInteger(s.restSec)?{rest:s.restSec}:{})})
        const rows=e.sets.filter(s=>kind!=='reduce'||s!==work.at(-1)).map(row)
        if(kind==='increase')rows.push(row(work.at(-1)))
        const target={rid:r.id,d,unit:S.unit==='lb'?'lb':'kg',vitalVolumeReview:true,vitalMesocycle:kind, mesocycleStart:p.start, mesocycleEnd:end, mesocyclePolicy:JSON.stringify(p), ex:[{id:cfg.id,slot,expectedSlot:JSON.stringify(cfg),expectedSets:cfg.sets,rows}]}
        if(checkTarget(target,r,{modeOf,isPerSide}).ok)candidates.push({target,name:r.name,exercise:cfg.id,d,from:work.length,to:work.length+(kind==='increase'?1:-1),contribution})
      }
    }
  }
  // Do not exceed the personal ceiling or increase an already adequate future week.
  if(kind==='increase'&&(conflicts||planned>=p.min||planned>=p.max))return null
  const candidate=candidates.find(c=>kind==='reduce'||planned+c.contribution<=p.max)
  return candidate?{...candidate,end,kind,planned:round(planned),after:round(planned+(candidate.to-candidate.from)*candidate.contribution)}:null
}
export function applyMesocycle(S,proposed,today,now=Date.now()){
  if(!proposed||JSON.stringify(mesocycleProposal(S,today))!==JSON.stringify(proposed))return null
  const id=uid(), target={...proposed.target,by:'VITAL mesocycle',_ts:now}
  S.sessionTargets={...(S.sessionTargets||{}),[id]:target}
  stamp(S,journalKey(proposed.end),{review:{...proposed,changes:{[id]:target}}},now)
  return id
}
export function latestMesocycleChange(S){
  return Object.entries(S.dayForm||{}).filter(([k,v])=>k.startsWith('mesocycle-review:')&&v?.review).sort(([a],[b])=>b.localeCompare(a))[0]?.[1]?.review||null
}
export function undoMesocycle(S,review,now=Date.now()){
  if(!review||review.undone||!undoVolumeReview(S,review.changes,now)) return false
  stamp(S,journalKey(review.end),{review:{...review,undone:true}},now)
  return true
}
