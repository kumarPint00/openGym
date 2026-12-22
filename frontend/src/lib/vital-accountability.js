import { isoOf } from './format.ts'

export function countTrainingDays(workouts, now = new Date()) {
  const first = new Date(now)
  first.setDate(first.getDate() - 6)
  const from = isoOf(first), through = isoOf(now)
  return countTrainingDaysInWindow(workouts, from, through)
}

// Dates are fixed by the private challenge; only the final count is shared.
export function countTrainingDaysInWindow(workouts, from, through) {
  return new Set((workouts || []).filter(w => w?.end && /^\d{4}-\d\d-\d\d$/.test(w.d) && w.d >= from && w.d <= through).map(w => w.d)).size
}

// No identifiers, weights, exercise names, times or notes leave this helper.
// A row is complete only when its existing workout logger considers it complete.
export function roomProgress(active) {
  if (!active || active.end || active.editingWorkoutId) return null
  const rows = (active.entries || []).flatMap(entry => Array.isArray(entry.sets) ? entry.sets : [])
  if (rows.length < 1 || rows.length > 200) return null
  return { done: rows.filter(row => !!row?.done).length, total: rows.length }
}
