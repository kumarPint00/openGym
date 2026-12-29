// Read-only programme tracking; neither the applied schedule nor workout history is mutated.
import { daySessions } from './day-sessions.js'
import { programmeStatus, programmeRoutineIds, programmesOf } from './programmes.js'
import { scheduledStartOf } from './programme-start-date.js'
import { scheduleModeOf, rotationIds } from './rotation.js'
import { queueView } from './queue.ts'
import { weekKey, weekStartOf, todayISO } from './format.ts'
import { shiftDay } from './vital-week-preview.js'
import { workoutDay, workoutDuration, sessionVolume } from './history.ts'

const idsOf = w => Array.isArray(w?.routineIds) ? w.routineIds : w?.routineId ? [w.routineId] : []
const matches = (w, ids) => idsOf(w).some(id => ids.has(id))

// Multiple workouts on the same day can cover a combined session, but unrelated workouts
// cannot. A repeat on that day does not create a second planned completion.
export function summarizePlannedDays(days, workouts, today) {
  const byDate = new Map()
  for (const w of workouts) {
    const date = w.d
    if (!date || date > today) continue
    if (!byDate.has(date)) byDate.set(date, new Set())
    for (const id of idsOf(w)) byDate.get(date).add(id)
  }
  const sessions = days.flatMap(({ iso, sessions }) => sessions.filter(ids => ids.length).map(ids => ({
    iso, ids,
    state: ids.every(id => byDate.get(iso)?.has(id)) ? 'done' : iso < today ? 'missed' : iso === today ? 'today' : 'upcoming',
  })))
  return {
    sessions, total: sessions.length,
    done: sessions.filter(x => x.state === 'done').length,
    missed: sessions.filter(x => x.state === 'missed').length,
    pending: sessions.filter(x => x.state === 'today' || x.state === 'upcoming').length,
  }
}

export function programmeTracking(S, today = todayISO()) {
  const status = programmeStatus(S, today)
  const scheduled = programmesOf(S).map(p => ({ programme: p, on: scheduledStartOf(p) }))
    .filter(x => x.on && x.programme.id !== status?.programme.id).sort((a, b) => a.on.localeCompare(b.on))[0] || null
  const mode = scheduleModeOf(S)
  const week = weekKey(today, weekStartOf(S))
  const start = status?.run.startedOn || week
  const from = start > week ? start : week
  const until = status ? shiftDay(weekKey(start, weekStartOf(S)), status.weeks * 7 - 1) : null
  const inactive = !!status && (status.paused || status.done)
  const programmeIds = status ? new Set(programmeRoutineIds(S, status.programme)) : null
  const restrict = ids => [...new Set(ids)].filter(id => !programmeIds || programmeIds.has(id))
  const rawLogs = S.workouts || []
  const q = mode === 'rotation' ? queueView(S, today) : null
  const dates = Array.from({length: 7}, (_, i) => shiftDay(week, i))
  const sessionsOn = iso => (iso < start || (until && iso > until)) ? [] :
    daySessions(S, iso, today).map(restrict).filter(ids => ids.length)
  let progress = null, next = null
  const related = new Set(programmeIds || [])
  if (!inactive && mode === 'week') {
    const days = dates.map(iso => ({iso, sessions: sessionsOn(iso)}))
    for (const d of days) for (const ids of d.sessions) for (const id of ids) related.add(id)
    progress = { ...summarizePlannedDays(days, rawLogs, today), type: 'week' }
    // Respect dated overrides and the programme's end. No guessed date for a rotation.
    for (let i = 0; i <= 14 && !next; i++) {
      const iso = shiftDay(today, i)
      if (until && iso > until) break
      const candidates = summarizePlannedDays([{iso, sessions: sessionsOn(iso)}], rawLogs, today).sessions
      next = candidates.find(x => x.state === 'today' || x.state === 'upcoming') || null
    }
  } else if (!inactive && mode === 'rotation') {
    for (const id of rotationIds(S)) if (!programmeIds || programmeIds.has(id)) related.add(id)
    const items = (q?.items || []).filter(x => !programmeIds || programmeIds.has(x.id))
    for (const x of items) related.add(x.id)
    progress = { type: 'rotation', total: items.length, done: items.filter(x => x.state === 'done').length,
      missed: 0, pending: items.filter(x => x.state !== 'done').length, waiting: !!q?.waiting,
      sessions: items.map(x => ({ ids: [x.id], state: x.state === 'done' ? 'done' : x.state === 'next' && !q?.waiting ? 'next' : 'upcoming', iso: x.on || null })) }
    const item = items.find(x => x.state === 'next') || items.filter(x => x.state === 'pinned').sort((a,b) => a.on.localeCompare(b.on))[0]
    if (item && (!until || !q.waiting || q.startsOn <= until)) next = { ids: [item.id], iso: item.on || (q.waiting ? q.startsOn : null), rotation: true }
  }
  let count = 0, timed = 0, ms = 0, volume = 0
  // This is activity in workouts naming a plan routine, not a historical programme-run ID.
  for (const w of rawLogs) {
    const date = workoutDay(w)
    if (!date || date < from || date > today || !matches(w, related)) continue
    count++
    if (w.start != null && w.end != null && Number.isFinite(Number(w.start)) && Number.isFinite(Number(w.end)) && Number(w.end) > Number(w.start)) {
      timed++; ms += workoutDuration(w)
    }
    volume += sessionVolume(w, S)
  }
  return {status, scheduled, mode, progress, next, activity: {count, timed, ms, volume}, from, week, today, until,
    hasPlan: !!status || !!scheduled || !!progress?.total || !!next}
}
