import { isoOf } from './format.ts'
import { workoutDay } from './history.ts'
import { scheduledStartOf } from './programme-start-date.js'
import { programmesOf } from './programmes.js'
import { dayPick } from './day-pick.ts'
import { moveOptions, movePlannedSession, previewDay, snapshotPick } from './vital-week-preview.js'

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

// Only suggest a dated entry that actually existed. Do not infer a missed
// recurring session, move a coach/rotation/programme, or fill an intentional rest override.
export function vitalPlanMove(S, today) {
  const advice=vitalPlanSuggestion(S,today)
  if (!['lighter','review'].includes(advice.kind) || advice.unlogged<2 || programmesOf(S).some(scheduledStartOf)) return null
  const first=shift(today,-14)
  const from=Object.keys(S.dayPlan || {}).sort().reverse().find(d=>
    /^\d{4}-\d{2}-\d{2}$/.test(d) && shift(d,0)===d && d>=first && d<today &&
    S.active?.d!==d && previewDay(S,d,today).status==='missed')
  if (!from) return null
  const ids=previewDay(S,from,today).ids
  if (!ids.every(id=>S.routines?.some(r=>r.id===id && r.ex?.length))) return null
  const to=moveOptions(S,from,today).find(d=>d>today && d<=shift(today,7) && !Object.hasOwn(S.dayPlan || {},d))
  return to ? {from,to,ids} : null
}

export function applyVitalPlanMove(S, proposed, today) {
  if (!proposed) return null
  const fresh=vitalPlanMove(S,today)
  if (!fresh || fresh.from!==proposed.from || fresh.to!==proposed.to || JSON.stringify(fresh.ids)!==JSON.stringify(proposed.ids)) return null
  const [from,to]=[fresh.from,fresh.to]
  const before={ [from]:snapshotPick(S,from), [to]:snapshotPick(S,to) }
  if (!movePlannedSession(S,from,to,today)) return null
  return {before,after:{[from]:snapshotPick(S,from),[to]:snapshotPick(S,to)}}
}
