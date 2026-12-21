import { weekKey, weekStartOf, isoOf } from './format.ts'
import { effectiveRoutineIds } from './history.ts'
import { dayPick, setDayPick } from './day-pick.ts'
import { workoutsOn } from './backfill.js'

export function shiftDay(iso, n) {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return isoOf(d)
}

export function previewWeek(S, today, offset) {
  const start = shiftDay(weekKey(today, weekStartOf(S)), offset * 7)
  return Array.from({length:7}, (_, i) => previewDay(S, shiftDay(start, i), today))
}

export function previewDay(S, iso, today) {
  const ids = effectiveRoutineIds(S, iso, today)
  const workouts = workoutsOn(S, iso)
  const override = S.dayPlan?.[iso]
  const status = workouts.length ? 'completed' : override === 'rest' ? 'skipped'
    : ids.length ? iso < today ? 'missed' : 'planned' : 'rest'
  return { iso, ids, workouts, status }
}

export function moveOptions(S, from, today) {
  const source = previewDay(S, from, today)
  if (!['planned','missed'].includes(source.status) || S.queue || S.active?.d === from) return []
  const earlier = shiftDay(from, -7)
  const first = earlier > today ? earlier : today
  return Array.from({length:21}, (_, i) => shiftDay(first, i))
    .filter(iso => iso !== from && S.active?.d !== iso && ['rest','skipped'].includes(previewDay(S, iso, today).status))
}

export function movePlannedSession(S, from, to, today) {
  if (!moveOptions(S, from, today).includes(to)) return false
  const ids = previewDay(S, from, today).ids
  setDayPick(S, to, ids)
  setDayPick(S, from, 'rest')
  return true
}

// Swapping whole date assignments is separate from moving into a free slot. Never
// overwrite a logged day or infer a historical date assignment for an earlier day.
export function swapOptions(S, from, today) {
  if (from < today || S.queue || S.active?.d === from || previewDay(S, from, today).status !== 'planned') return []
  const later = shiftDay(today, 21)
  if (from > later) return []
  return Array.from({ length: 21 }, (_, i) => shiftDay(today, i))
    .filter(iso => iso !== from && S.active?.d !== iso && previewDay(S, iso, today).status === 'planned')
}
export function swapPlannedDates(S, from, to, today) {
  if (!swapOptions(S, from, today).includes(to)) return false
  const source = previewDay(S, from, today).ids
  const destination = previewDay(S, to, today).ids
  if (JSON.stringify(source) === JSON.stringify(destination)) return false
  setDayPick(S, from, destination)
  setDayPick(S, to, source)
  return true
}

export function skipPlannedSession(S, iso, today) {
  const entry = previewDay(S, iso, today)
  if (!['planned','missed'].includes(entry.status) || S.queue || S.active?.d === iso) return false
  setDayPick(S, iso, 'rest')
  return true
}

// Match the exact current date assignments before Undo so we don't clear later edits.
export function snapshotPick(S, iso) {
  return S.dayPlan?.[iso] === 'rest' ? 'rest' : dayPick(S, iso).length ? dayPick(S, iso) : null
}

export function undoPicks(S, before, after) {
  if (S.queue || Object.entries(after).some(([iso, pick]) => S.active?.d === iso || workoutsOn(S, iso).length ||
      JSON.stringify(snapshotPick(S, iso)) !== JSON.stringify(pick))) return false
  Object.entries(before).forEach(([iso, pick]) => setDayPick(S, iso, pick))
  return true
}
