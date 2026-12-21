// Scheduling stores intent on the saved programme (already tracked per programme by sync).
// It doesn't apply a future schedule to the live week, or depend on a background alarm.
import { isoOf, todayISO, weekKey, weekStartOf } from './format.ts'
import { currentSchedule, programmeById, programmeRoutineIds, programmesOf, saveProgramme, startProgramme } from './programmes.js'
import { REST } from './rotation.js'

const parse = iso => new Date(iso + 'T12:00:00')
export function isProgrammeStartDate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(iso)) return false
  const date = parse(iso)
  return Number.isFinite(date.getTime()) && isoOf(date) === iso
}
export const scheduledStartOf = p => isProgrammeStartDate(p?.plannedStart?.on) && Array.isArray(p?.plannedStart?.review)
  ? p.plannedStart.on : null

export const programmeStartReviewsMatch = (a, b) => {
  const stable = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v)
  return stable(a) === stable(b)
}

function reviewOf(S, p) {
  return [p.sequence || p.days, p.weeks, programmeRoutineIds(S, p), currentSchedule(S), weekStartOf(S)]
}

export function programmeStartPreview(S, id, on) {
  if (!isProgrammeStartDate(on)) return null
  const p = programmeById(S, id)
  if (!p) return null
  const valid = new Set(programmeRoutineIds(S, p))
  const dates = []
  if (!p.sequence) {
    const start = parse(on)
    const week = weekKey(on, weekStartOf(S))
    for (let n = 0; n < 7; n++) {
      const date = new Date(start)
      date.setDate(date.getDate() + n)
      const day = isoOf(date)
      if (weekKey(day, weekStartOf(S)) !== week) break
      const routines = (p.days[date.getDay()] || []).filter(x => valid.has(x))
      if (routines.length) dates.push({ day, routines })
    }
  }
  return {
    dates, sequence: p.sequence?.filter(id => id === REST || valid.has(id)),
    datedConflicts: Object.keys(S.dayPlan || {}).filter(d => isProgrammeStartDate(d) && d >= on).sort(),
    review: reviewOf(S, p),
  }
}

export function programmeStartConflict(S, id, on, preview = programmeStartPreview(S, id, on), { due = false } = {}) {
  if (!preview?.review[2].length) return 'noSchedule'
  if (programmesOf(S).some(p => p.id !== id && scheduledStartOf(p))) return 'anotherScheduled'
  if (S.programme || S.queue || S.scheduleMode === 'rotation') return 'managed'
  if (due && S.active) return 'workout'
  if (preview.datedConflicts.length) return 'dated'
  return null
}

export function scheduleProgrammeStart(s, id, on, reviewed, today = todayISO()) {
  if (!isProgrammeStartDate(on) || on <= today) return false
  const p = programmeById(s, id)
  const preview = programmeStartPreview(s, id, on)
  if (!p || programmeStartConflict(s, id, on, preview) || !programmeStartReviewsMatch(preview.review, reviewed)) return false
  saveProgramme(s, { ...p, plannedStart: { on, review: preview.review } })
  return true
}

export function cancelProgrammeStart(s, id) {
  const p = programmeById(s, id)
  if (!scheduledStartOf(p)) return false
  const { plannedStart, ...rest } = p
  saveProgramme(s, rest)
  return true
}

export function dueProgrammeStart(S, today = todayISO()) {
  const pending = programmesOf(S).filter(p => scheduledStartOf(p))
  if (pending.length !== 1 || pending[0].plannedStart.on > today) return null
  const p = pending[0]
  const preview = programmeStartPreview(S, p.id, today)
  if (programmeStartConflict(S, p.id, today, preview, { due: true })) return null
  if (!programmeStartReviewsMatch(p.plannedStart.review, preview.review)) return null
  return p
}

export function applyDueProgrammeStart(s, today = todayISO()) {
  const p = dueProgrammeStart(s, today)
  if (!p || !startProgramme(s, p.id, today)) return false
  cancelProgrammeStart(s, p.id)
  return true
}
