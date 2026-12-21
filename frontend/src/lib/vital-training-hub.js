import { weekKey, weekStartOf } from './format.ts'
import { workoutDay, workoutDuration, sessionVolume, entryExcluded, modeOf } from './history.ts'
import { isWarmupRow, isDropSet, isSideSet, isFailureSet, isRestPauseSet, isClusterSet } from './workout-model.ts'
import { shiftDay } from './vital-week-preview.js'

function isTimed(w) {
  return w?.start != null && w?.end != null && Number.isFinite(Number(w.start)) &&
    Number.isFinite(Number(w.end)) && Number(w.end) > Number(w.start)
}

/** Week to date versus the same weekdays last week, in the profile's calendar and unit. */
export function matchedWeekSummary(S, today) {
  const from = weekKey(today, weekStartOf(S))
  const pastFrom = shiftDay(from, -7), pastTo = shiftDay(today, -7)
  const zero = () => ({ count: 0, ms: 0, timed: 0, volume: 0 })
  const current = zero(), previous = zero()
  for (const w of S?.workouts || []) {
    const date = workoutDay(w)
    if (!date) continue
    const row = date >= from && date <= today ? current : date >= pastFrom && date <= pastTo ? previous : null
    if (!row) continue
    row.count++
    if (isTimed(w)) { row.ms += workoutDuration(w); row.timed++ }
    row.volume += sessionVolume(w, S)
  }
  return { current, previous, from, to: today, pastFrom, pastTo }
}

// Conservative feedback on simple planned rep sets, not a prescription. Imported/unplanned,
// special, incomplete, excluded and swapped entries cannot justify an increase. The next
// call to the existing progression engine remains authoritative; nothing writes to a routine.
export function workoutFeedback(w) {
  const out = []
  for (const entry of w?.entries || []) {
    if (entryExcluded(w, entry) || entry.swapFrom?.length || !entry.planned || modeOf(entry.planned) !== 'reps') continue
    const goal = entry.planned.reps, n = entry.planned.sets
    if (!Number.isInteger(goal) || goal <= 0 || !Number.isInteger(n) || n <= 0) continue
    const work = (entry.sets || []).filter(row => row && !isWarmupRow(row))
    if (work.some(row => isDropSet(row) || isSideSet(row) || isRestPauseSet(row) || isClusterSet(row))) continue
    const done = work.filter(row => row.done && Number.isFinite(row.r) && row.r > 0).slice(0, n)
    if (!done.length) continue
    const reached = done.filter(row => row.r >= goal).length
    out.push({ id: entry.id, n, goal, reached, holding: reached < n || done.some(isFailureSet) })
  }
  return out
}
