import { isoOf } from './format.ts'

export function countTrainingDays(workouts, now = new Date()) {
  const first = new Date(now)
  first.setDate(first.getDate() - 6)
  const from = isoOf(first), through = isoOf(now)
  return new Set((workouts || []).filter(w => w?.end && /^\d{4}-\d\d-\d\d$/.test(w.d) && w.d >= from && w.d <= through).map(w => w.d)).size
}
