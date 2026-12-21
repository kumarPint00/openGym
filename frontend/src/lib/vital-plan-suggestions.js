import { isoOf } from './format.ts'
import { workoutDay } from './history.ts'
import { dayPick } from './day-pick.ts'

function shift(iso, days) {
  const date = new Date(iso + 'T12:00:00')
  date.setDate(date.getDate()+days)
  return isoOf(date)
}

/**
 * Scheduling advice only. A current repeating template is not proof that a session was
 * planned on a past date. Count a past day as unlogged only if it has an explicit dated
 * assignment and no saved workout that day. Never change progression, recovery or storage.
 */
export function vitalPlanSuggestion(S, today) {
  const first = shift(today,-14)
  const typedRoutines = new Set((S.routines || []).filter(r=>r?.id && r.ex?.length).map(r=>r.id))
  const done = new Set((S.workouts || []).map(workoutDay).filter(day=>day && day>=first && day<today))
  const explicit = Object.keys(S.dayPlan || {}).filter(day=>
    /^\d{4}-\d{2}-\d{2}$/.test(day) && shift(day,0) === day && day >= first && day < today &&
    (S.active?.d !== day) && dayPick(S,day).some(id=>typedRoutines.has(id)))
  const unlogged = explicit.filter(day=>!done.has(day)).length
  const goal = Object.values(S.week || {}).filter(ids=>[].concat(ids || []).some(id=>typedRoutines.has(id))).length
  const data = { completedDays:done.size, explicitDays:explicit.length, unlogged, targetDays:goal }
  if (S.queue || S.programme) return {...data, kind:'managed'}
  if (done.size < 2 && explicit.length < 2) return {...data, kind:'insufficient'}
  if (goal > 1 && unlogged >= 2 && done.size < goal*2) return {...data, kind:'lighter', suggestedDays:goal-1}
  if (goal > 1 && done.size >= 2 && done.size < goal) return {...data, kind:'review'}
  if (goal === 0 && done.size >= 2) return {...data, kind:'start', suggestedDays:Math.min(3,Math.round(done.size/2))}
  return {...data, kind:'keep'}
}
