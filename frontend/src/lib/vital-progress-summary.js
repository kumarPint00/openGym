import { isoOf } from './format.ts'
import { sessionVolume, workoutDay, workoutDuration } from './history.ts'

function shift(iso, days) {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + days)
  return isoOf(d)
}

function period(from, to) {
  return {from, to, count:0, duration:0, volume:0, timed:0, measured:0}
}

export function vitalProgressSummary(S, today, requestedDays = 7) {
  const days = requestedDays === 28 ? 28 : 7
  const current = period(shift(today, 1-days), today)
  const previous = period(shift(today, 1-2*days), shift(today, -days))
  for (const workout of Array.isArray(S?.workouts) ? S.workouts : []) {
    const date = workoutDay(workout)
    if (!date || date > current.to || date < previous.from) continue
    const window = date >= current.from ? current : previous
    window.count++
    const duration = workoutDuration(workout)
    if (Number.isFinite(duration) && duration > 0) { window.timed++; window.duration += duration }
    const measured = Array.isArray(workout.entries) || (workout.vol != null && Number.isFinite(Number(workout.vol)))
    if (measured) {
      const value = sessionVolume(workout,S)
      if (Number.isFinite(value)) { window.measured++; window.volume += value }
    }
  }
  return {days,current,previous}
}
