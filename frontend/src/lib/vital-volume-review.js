// Conservative weekly feedback review, not a medical or automated training programme.
// Uses the existing private dayForm map and exact, per-date session targets. No routine or
// workout history is rewritten. User confirmation is required to create one-week overrides.
import { workoutDay, modeOf, isPerSide } from './history.ts'
import { isWarmupRow, isFailureSet, isSideSet } from './workout-model.ts'
import { isPyramid } from './pyramid.js'
import { previewDay, shiftDay } from './vital-week-preview.js'
import { nextPrescription, policyFor, profileRule, sessionsFor, stallCount } from './progression.ts'
import { buildPlannedEntry } from './session-start.js'
import { targetsFor, checkTarget, TARGET_MAX_ROWS } from './session-targets.js'
import { programmesOf, programmeStatus } from './programmes.js'
import { scheduledStartOf } from './programme-start-date.js'
import { uid } from './format.ts'
import { formOf, isRough } from './daily-form.js'

const KEYS = ['pump', 'sore', 'jointPain']
// Separate stamped key from the pre-workout daily form: concurrent readiness and post-workout
// edits on two devices cannot overwrite one another. The whole map is private to the profile.
const feedbackKey = d => 'volume-review:'+d
const rating = n => Number.isInteger(n) && n >= 1 && n <= 5
export function feedbackOf(S, d) {
  const v = S?.dayForm?.[feedbackKey(d)]?.volumeFeedback
  return v && KEYS.every(k => rating(v[k])) ? Object.fromEntries(KEYS.map(k => [k,v[k]])) : null
}
export function feedbackDates(S, today) {
  const from = shiftDay(today,-6)
  return [...new Set((S.workouts || []).filter(w => w.entries?.some(e => e.sets?.some(s => s.done && !isWarmupRow(s)))).map(workoutDay)
    .filter(d => d && d >= from && d <= today))].sort().reverse()
}
export function saveVolumeFeedback(S, d, v, today, now = Date.now()) {
  if (!feedbackDates(S,today).includes(d) || !v || !KEYS.every(k => rating(v[k]))) return false
  S.dayForm = {...(S.dayForm || {}), [feedbackKey(d)]: {volumeFeedback: Object.fromEntries(KEYS.map(k => [k,v[k]])), _ts:now} }
  return true
}
export function weeklyVolumeAdvice(S,today) {
  const days = feedbackDates(S,today)
  const values = days.map(d=>feedbackOf(S,d)).filter(Boolean)
  const roughDays = Array.from({length:7},(_,i)=>shiftDay(today,-i)).filter(d=>isRough(formOf(S,d))).length
  const common = { workoutDays:days.length, ratedDays:values.length, roughDays }
  // A pain rating is not evidence that continued exercise is safe.
  if (values.some(v=>v.jointPain >= 4)) return {...common,kind:'pain'}
  if (values.length < 2) return {...common,kind:'insufficient'}
  if (values.filter(v=>v.sore>=4 || v.jointPain===3).length>=2 || roughDays>=2) return {...common,kind:'reduce'}
  return {...common,kind:values.every(v=>v.pump<=2 && v.sore<=2 && v.jointPain<=2) ? 'review' : 'maintain'}
}
const simpleSlot = (cfg,routine,S) => modeOf(cfg)==='reps' && !cfg.sg && !cfg.intensifier && !cfg.backoff && !cfg.lastToFailure && !cfg.failureSets && !cfg.bands && !isPyramid(cfg) && !isPerSide(cfg) &&
  !routine.excludeFromProgression && ['off','linear','double','steady'].includes(policyFor(cfg,routine,'reps',profileRule(S))) && Number.isInteger(cfg.sets) && cfg.sets>=2 && cfg.sets<=TARGET_MAX_ROWS
const helpers = { modeOf,isPerSide }
const managed = (S,today) => Boolean(S.active || S.queue || programmeStatus(S,today)?.run || programmesOf(S).some(scheduledStartOf))

// Build exactly the next seven calendar days that actually schedule a routine, excluding
// existing date-targets or sessions. Never override active/managed programme logic.
export function volumeReviewOptions(S,today) {
  if (weeklyVolumeAdvice(S,today).kind !== 'reduce' || managed(S,today)) return []
  const days = Array.from({length:7},(_,i)=>previewDay(S,shiftDay(today,i+1),today))
  const out=[]
  for (const r of S.routines || []) {
    const scheduled=days.filter(d=>d.status==='planned' && d.ids.includes(r.id) && !targetsFor(S,r.id,d.iso).length).map(d=>d.iso)
    if (!scheduled.length) continue
    for (const [index,cfg] of (r.ex || []).entries()) {
      if (!simpleSlot(cfg,r,S)) continue
      const e=buildPlannedEntry(S,cfg,r)
      const work=e.sets.filter(s=>!isWarmupRow(s))
      if (work.length!==cfg.sets || work.some(s=>isFailureSet(s)||isSideSet(s)||s.drops||s.clusters)) continue
      const selected=e.sets.filter(s=>s!==work.at(-1))
      // Exact current planned rows; do not invent new weight, reps or warm-ups.
      const rows=selected.map(s=>({w:Number(s.w ?? 0),r:Number(s.r),...(isWarmupRow(s)?{warmup:true}:{}),...(Number.isInteger(s.restSec)?{rest:s.restSec}:{})}))
      const target={rid:r.id, d:scheduled[0],unit:S.unit==='lb'?'lb':'kg',vitalVolumeReview:true,ex:[{id:cfg.id,slot:index,expectedSlot:JSON.stringify(cfg),expectedSets:cfg.sets,rows}]}
      if (!checkTarget(target,r,helpers).ok) continue
      out.push({rid:r.id,name:r.name,exercise:cfg.id,slot:index,from:cfg.sets,to:cfg.sets-1,days:scheduled,target})
      if(out.length>=40) return out
    }
  }
  return out
}
export function applyVolumeReview(S, proposed,today,now=Date.now()) {
  if (!proposed || !volumeReviewOptions(S,today).some(x=>JSON.stringify(x)===JSON.stringify(proposed))) return null
  const changes={}
  for (const d of proposed.days) {
    const id=uid()
    changes[id]={...proposed.target,d,by:'VITAL volume review',_ts:now}
  }
  S.sessionTargets={...(S.sessionTargets || {}),...changes}
  return changes
}
// Refuse undo if another edit, active workout or finished session has touched a review target.
// Use the existing off flag as a sync-friendly tombstone.
export function undoVolumeReview(S,changes,now=Date.now()){
  const ids=Object.keys(changes||{})
  if (!ids.length || ids.some(id=>JSON.stringify(S.sessionTargets?.[id])!==JSON.stringify(changes[id]) || S.active?.entries?.some(e=>e.sessionTarget?.id===id))) return false
  S.sessionTargets={...S.sessionTargets,...Object.fromEntries(ids.map(id=>[id,{...changes[id],off:true,_ts:now}]))}
  return true
}
export function plateauHints(S) {
  const hints=[]
  for(const r of S.routines || []) for(const cfg of r.ex || []){
    if (!simpleSlot(cfg,r,S)) continue
    const policy=policyFor(cfg,r,'reps',profileRule(S))
    if (policy==='off') continue
    const sessions=sessionsFor(S,cfg.id,cfg,r.id).filter(s=>s.rid===r.id)
    if (sessions.length<2) continue
    const stalls=stallCount(sessions,policy)
    const plan=nextPrescription(S,cfg,r)
    if(stalls>=2 && ['hold','deload'].includes(plan.kind)) hints.push({routine:r.name,id:cfg.id,stalls,kind:plan.kind})
  }
  return hints.slice(0,5)
}
