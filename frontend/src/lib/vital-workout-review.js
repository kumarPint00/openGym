import { workoutDay, workoutDuration, sessionVolume, workSetsDone, doneUnits } from './history.ts'
import { isWarmupRow } from './workout-model.ts'
import { workoutFeedback } from './vital-training-hub.js'

// The review never guesses an exercise, duration, target or load. The comparison cohort is
// strictly the same logged exercise mix in a prior completed workout, not the same day or title.
function evidence(w, S) {
  const entries = (Array.isArray(w?.entries) ? w.entries : []).filter(e => e && typeof e==='object')
    .map(e => ({ ...e, sets: (Array.isArray(e.sets) ? e.sets : []).filter(Boolean) }))
  const clean = { ...w, entries }
  const ids = [...new Set(entries.filter(e => typeof e.id==='string' && e.id && e.sets.some(s => !isWarmupRow(s) && doneUnits(s)>0)).map(e=>e.id))].sort()
  const sets = workSetsDone(clean)
  const duration = workoutDuration(clean)
  return { ids, sets, duration: duration>0 ? duration : null,
    volume: sets>0 ? sessionVolume(clean,S) : null,
    records: new Set((Array.isArray(w?.prs)?w.prs:[]).filter(id=>ids.includes(id))).size,
    feedback: workoutFeedback(clean) }
}
const start = w => w?.start!=null && Number.isFinite(Number(w.start)) ? Number(w.start) : null
export function reviewWorkout(S, w) {
  const current = evidence(w,S), day = workoutDay(w), when = start(w)
  const candidates = day && current.ids.length ? (S?.workouts || []).filter(x=>{
    if (!x || x.id===w.id) return false
    const date=workoutDay(x), at=start(x)
    return !!date && (date<day || (date===day && when!==null && at!==null && at<when))
  }).sort((a,b)=> workoutDay(b).localeCompare(workoutDay(a)) || (start(b)??0)-(start(a)??0)) : []
  let previous=null
  for(const candidate of candidates) {
    const data=evidence(candidate,S)
    if(JSON.stringify(data.ids)===JSON.stringify(current.ids)) {previous={w:candidate,data};break}
  }
  return {current, previous, day}
}
