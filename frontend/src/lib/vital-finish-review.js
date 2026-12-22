// The finish review is a transient draft. Only Save writes these fields, once, at the same
// boundary as a normal finish. Existing sessions without the optional metadata remain valid.
import { backfillStart } from './backfill.js'
import { deviceZone } from './finish-workout.ts'
import { startTimeOf, durationMinOf, MAX_DURATION_MIN } from './workout-date.ts'
import { todayISO } from './format.ts'
import { NOTE_MAX } from './history.ts'

export const FINISH_TYPES = [
  ['auto', 'Automatic'], ['strength', 'Weight training'], ['cardio', 'Cardio'],
  ['mixed', 'Mixed training'], ['mobility', 'Mobility'], ['other', 'Other'],
]
export const FINISH_EFFORTS = [
  [1, 'Very easy'], [2, 'Easy'], [3, 'Moderate'], [4, 'Hard'], [5, 'Very hard'],
]
export const NAME_MAX = 120
const typeSet = new Set(FINISH_TYPES.map(([key]) => key))
const off = () => ({ health: false, strava: null, fitbit: null })
export function reviewDraft(w) {
  return { name: w?.name || '', date: w?.d || todayISO(), time: startTimeOf(w),
    duration: durationMinOf(w), durationEdited: false,
    type: typeSet.has(w?.sessionReview?.type) ? w.sessionReview.type : 'auto',
    effort: FINISH_EFFORTS.some(([n]) => n === w?.sessionReview?.effort) ? w.sessionReview.effort : null,
    note: w?.note || '', share: off() }
}

const strictLocalStart = (day, time) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN
  const start = backfillStart(day, time)
  const d = new Date(start), pad = n => String(n).padStart(2, '0')
  const actualDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return actualDate === day && startTimeOf({ start }) === time ? start : NaN
}

export function applyFinishReview(w, draft, initial, { available = off(), now = Date.now() } = {}) {
  const name = String(draft?.name || '').trim()
  if (!name || name.length > NAME_MAX) return { error: 'Enter a workout name.' }
  if (!draft || !initial) return { error: 'Your workout changed. Open the finish review again.' }
  const retimed = draft.date !== initial.date || draft.time !== initial.time
  const changedDuration = draft.durationEdited === true
  const originalMs = Math.max(0, Number(w?.end) - Number(w?.start))
  if (changedDuration && (!Number.isInteger(draft.duration) || draft.duration < 1 || draft.duration > MAX_DURATION_MIN)) return { error: 'Enter a duration between 1 minute and 24 hours.' }
  const duration = changedDuration ? draft.duration * 60000 : originalMs
  const start = retimed ? strictLocalStart(draft.date, draft.time) : w.start
  const end = retimed || changedDuration ? start + duration : w.end
  // Unchanged fields use the original exact millisecond clock, including a very short session.
  // Edited fields must not silently roll invalid dates, DST gaps or future sessions forward.
  if ((retimed || changedDuration) && (!Number.isFinite(start) || !Number.isFinite(end) || end > now || end < start)) return { error: 'That’s still in the future. Try an earlier start.' }
  const next = { ...w, name: name === String(initial.name || '').trim() ? (w.name || name) : name }
  if (retimed) {
    const tz = deviceZone()
    next.d = draft.date; next.start = start
    if (tz) next.tz = tz; else delete next.tz
  }
  if (retimed || changedDuration) next.end = end
  const note = String(draft.note || '').trim().slice(0, NOTE_MAX)
  if (note !== String(initial.note || '').trim()) { if (note) next.note = note; else delete next.note }
  const type = typeSet.has(draft.type) ? draft.type : 'auto'
  const effort = FINISH_EFFORTS.some(([n]) => n === draft.effort) ? draft.effort : null
  if (type !== 'auto' || effort != null) next.sessionReview = { type, ...(effort != null ? { effort } : {}) }
  else delete next.sessionReview
  // Never persist an arbitrary destination; only the one validated for this review. Local health
  // still requires the user's system permission, server providers still require their own consent.
  next.finishShare = {
    health: draft.share?.health === true && available.health === true,
    strava: typeof available.strava === 'string' && draft.share?.strava === available.strava ? available.strava : null,
    fitbit: typeof available.fitbit === 'string' && draft.share?.fitbit === available.fitbit ? available.fitbit : null,
  }
  return { workout: next, retimed }
}

export function providerChoices(data, workoutType = null) {
  const connected = Array.isArray(data?.connections) ? data.connections : []
  const choice = provider => connected.find(c => c?.provider === provider && c.status === 'connected' && c.paused === false && typeof c.id === 'string' && Array.isArray(c.events) && c.events.includes('workout.finished') && (provider !== 'strava' || workoutType !== 'strength_training' || c.info?.strength === 'on'))?.id || null
  return { strava: choice('strava'), fitbit: choice('fitbit') }
}
