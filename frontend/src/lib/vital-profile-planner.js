import { uid } from './format.ts'
import { EXIDX } from './exercises.ts'
import { starterEntry } from './starter.js'
import { saveProgramme } from './programmes.js'

// Only reviewed, ordinary exercises. Do not infer required equipment from the catalogue alone:
// a "body weight" entry may still require a table, and a "dumbbell" entry may require a bench.
const MOVES = {
  bodyweight: {
    squat: ['1197', '0781'], hinge: ['2471', '5555'], push: ['3211', '0662'],
    pull: ['5822'], core: ['0276', '1241', '0463'], bonus: ['3018'],
  },
  dumbbells: {
    squat: ['1760', '2960'], hinge: ['1459', '3335'], push: ['3668', '2982'],
    pull: ['0293'], core: ['0276', '1241', '0463'], bonus: ['0294', '0334'],
  },
  gym: {
    squat: ['0739', '1760', '0043'], hinge: ['0586', '1459', '0085'],
    push: ['0577', '3668', '0025'], pull: ['2330', '1323', '0293'],
    core: ['0276', '0463', '1241'], bonus: ['0334', '0294'],
  },
}
const ALL = ['squat', 'push', 'pull', 'hinge', 'core', 'bonus']
const UPPER = ['push', 'pull', 'core', 'bonus']
const LOWER = ['squat', 'hinge', 'core']
const MINUTES = [20, 30, 45, 60]
const TIME_ID = '0463'
const MAX_DAYS = 4
const unique = a => [...new Set(a)]

export const PROFILE_GROUPS = ALL
export const PROFILE_DURATIONS = MINUTES
export const PROFILE_MAX_DAYS = MAX_DAYS

export function estimateProfileSession(ex) {
  // A planning estimate, not a timer or a guarantee: allow 5 min to warm up and
  // 30 s to transition per movement; budget at least a minute of work per set.
  return Math.ceil((300 + ex.reduce((sec, move) => sec + 30 +
    move.sets * Math.max(60, move.sec || (move.reps || 0) * 4) + (move.sets - 1) * move.restSec, 0)) / 60)
}

const validGear = (equipment, id) => {
  const gear = EXIDX[id]?.eq
  return (gear === 'body weight') ||
    (equipment !== 'bodyweight' && gear === 'dumbbell') ||
    (equipment === 'gym' && ['barbell', 'leverage machine', 'cable', 'sled machine'].includes(gear))
}

export function buildProfileDraft(profile, weekdayOrder = [1, 2, 3, 4, 5, 6, 0]) {
  if (!profile || !Object.hasOwn(MOVES, profile.equipment) ||
      !['basics', 'strength', 'muscle'].includes(profile.goal) ||
      !['beginner', 'intermediate'].includes(profile.level) ||
      !MINUTES.includes(profile.minutes) || !Array.isArray(profile.days)) return null
  if (unique(profile.days).length !== profile.days.length) return null
  const days = weekdayOrder.filter(d => Number.isInteger(d) && d >= 0 && d <= 6 && profile.days.includes(d))
  if (!days.length || days.length > MAX_DAYS || unique(days).length !== days.length ||
      profile.days.some(d => !days.includes(d))) return null
  const avoid = Array.isArray(profile.avoid) ? profile.avoid : []
  const experienced = profile.level === 'intermediate'
  const strength = profile.goal === 'strength'
  const muscle = profile.goal === 'muscle'
  const restSec = strength ? (experienced ? 120 : 90) : (muscle ? 75 : 60)
  const split = days.length === MAX_DAYS && !avoid.some(g => ['squat', 'hinge', 'push', 'pull'].includes(g))
  const hasAdjacent = days.some(d => days.includes((d + 1) % 7))
  const sessions = days.map((day, index) => {
    const slots = split ? (index % 2 ? LOWER : UPPER) : ALL
    const ex = []
    for (const group of slots) {
      if (avoid.includes(group)) continue
      const options = MOVES[profile.equipment][group].filter(id => validGear(profile.equipment, id))
      if (group === 'push' && profile.equipment === 'bodyweight' && !experienced) options.splice(1)
      if (group === 'bonus' && profile.minutes <= 30) continue
      const id = options[(split ? Math.floor(index / 2) : index) % options.length]
      if (!id) continue
      const defaultSets = (muscle || strength) && experienced && profile.minutes >= 30 && (split || !hasAdjacent) ? 3 : 2
      const row = { id, group, options, sets: group === 'bonus' ? 2 : defaultSets, restSec,
        reps: strength ? 6 : muscle ? (experienced ? 12 : 10) : 8 }
      ex.push(id === TIME_ID ? { ...row, sec: experienced ? 30 : 20, reps: undefined } : row)
    }
    // Keep the selected patterns when possible rather than throwing away whole movements.
    while (estimateProfileSession(ex) > profile.minutes && ex.some(row => row.sets > 1)) {
      const row = [...ex].reverse().find(move => move.sets > 1)
      row.sets -= 1
    }
    return { day, kind: split ? (index % 2 ? 'lower' : 'upper') : 'full', ex }
  })
  const rpe = experienced && (strength || muscle) ? [6.5, 7, 7.5, 6] : [6, 6, 7, 6]
  // Logged sets still go through the app's existing progression rules. Never promise a
  // bodyweight "deload" will reduce load, or guess a new user's starting weight.
  return { sessions, weeks: rpe.map((r, i) => ({ rpe: r, ...(i === 3 && { deload: true }) })),
    minutes: profile.minutes, split, hasAdjacent }
}

export function swapProfileMove(row, id) {
  if (!row.options.includes(id)) return row
  const { sec: _, ...base } = row
  return id === TIME_ID ? { ...base, id, sec: 20, reps: undefined }
    : { ...base, id, reps: row.reps ?? 8 }
}

export function changeProfileSets(session, rowIndex, delta, minutes) {
  if (![-1, 1].includes(delta) || !session.ex[rowIndex]) return session
  const sets = session.ex[rowIndex].sets + delta
  if (sets < 1 || sets > 3) return session
  const ex = session.ex.map((row, i) => i === rowIndex ? { ...row, sets } : row)
  return estimateProfileSession(ex) <= minutes ? { ...session, ex } : session
}

export function profileSessionConfig(row) {
  return {
    ...starterEntry([row.id, row.sets, row.id === TIME_ID ? row.sec : row.reps, row.id === TIME_ID ? 'time' : undefined]),
    restSec: row.restSec,
  }
}

export function saveProfileDraft(state, draft, name, routineName, now = Date.now()) {
  if (!draft?.sessions?.length || draft.sessions.some(s => !s.ex.length || estimateProfileSession(s.ex) > draft.minutes)) return null
  const routines = draft.sessions.map((session, i) => ({
    id: uid(), name: routineName(session, i), emoji: 'figureStrength',
    ex: session.ex.map(profileSessionConfig),
  }))
  const p = saveProgramme(state, { id: uid(), name, at: now, src: 'vital-personalized-v1',
    days: Object.fromEntries(draft.sessions.map((s, i) => [s.day, [routines[i].id]])), weeks: draft.weeks })
  if (p) state.routines = [...(state.routines || []), ...routines]
  return p
}
