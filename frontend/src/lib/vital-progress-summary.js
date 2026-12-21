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

function collect(S, windows) {
  for (const workout of Array.isArray(S?.workouts) ? S.workouts : []) {
    const date = workoutDay(workout)
    if (!date) continue
    const window = windows.find(w => date >= w.from && date <= w.to)
    if (!window) continue
    window.count++
    const duration = workoutDuration(workout)
    if (Number.isFinite(duration) && duration > 0) { window.timed++; window.duration += duration }
    const measured = Array.isArray(workout.entries) || (workout.vol != null && Number.isFinite(Number(workout.vol)))
    if (measured) {
      const value = sessionVolume(workout,S)
      if (Number.isFinite(value)) { window.measured++; window.volume += value }
    }
  }
}

const allowedDays = value => [7,28,84].includes(value) ? value : 7

export function vitalProgressSummary(S, today, requestedDays = 7) {
  const days = allowedDays(requestedDays)
  const current = period(shift(today, 1-days), today)
  const previous = period(shift(today, 1-2*days), shift(today, -days))
  collect(S, [current, previous])
  return {days,current,previous}
}

export function vitalProgressTrend(S, today, requestedDays = 7) {
  const days = allowedDays(requestedDays)
  const size = days === 7 ? 1 : 7
  const buckets = Array.from({length:days/size}, (_, i) => {
    const offset = 1 - days + i * size
    return period(shift(today,offset), shift(today,offset + size - 1))
  })
  collect(S, buckets)
  return buckets
}
