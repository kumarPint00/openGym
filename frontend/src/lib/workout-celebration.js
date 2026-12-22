// Achievement cards derive only from the saved workout and the existing history definitions.
// An analogy uses cumulative load × reps, never an estimate of strength or energy expenditure.
import { t, tn, exerciseNameFor } from './i18n.js'
import { EXIDX } from './exercises.ts'
import { fmtDur, fmtNum, fmtVol, setsWorkCount } from './format.ts'
import { sessionVolume, setsDone, workSetsDone, workoutDay, workoutDuration } from './history.ts'
import { sameWorkout } from './workout-date.ts'
import { streakInfo } from './streak.ts'
import { isOn } from './modules.js'
import { loadOfWorkouts, rankOf, MUSCLE_NAME } from './muscles.ts'

export function workoutOrdinal(w, workouts) {
  const day = workoutDay(w)
  if (!day) return null
  const rows = (Array.isArray(workouts) ? workouts : []).filter(x => workoutDay(x))
  // The saved history may have arrived by sync or import in any order. Match identity, and
  // preserve the order of equal-time legacy rows instead of inventing an extra session.
  const ordered = rows.map((row, i) => ({ row, i })).sort((a, b) => workoutDay(a.row).localeCompare(workoutDay(b.row)) || Number(a.row.start || 0) - Number(b.row.start || 0) || a.i - b.i)
  const index = ordered.findIndex(x => sameWorkout(x.row, w))
  return index < 0 ? null : index + 1
}

export function volumeComparison(volume, unit) {
  const plate = unit === 'lb' ? 45 : 20
  const n = Number(volume) / plate
  if (!Number.isFinite(n) || n < 1) return null
  return { count: Math.round(n * 10) / 10, plate, unit: unit === 'lb' ? 'lb' : 'kg' }
}

export function celebrationCards(w, st, prs = [], e1prs = []) {
  const unit = st.unit === 'lb' ? 'lb' : 'kg'
  const volume = sessionVolume(w, st)
  const milliseconds = workoutDuration(w)
  const duration = milliseconds < 60000 ? t('{0} s', fmtNum(Math.floor(milliseconds / 1000))) : fmtDur(milliseconds)
  const done = setsDone(w)
  const work = workSetsDone(w)
  const ordinal = workoutOrdinal(w, st.workouts)
  const uniquePrs = [...new Set([...prs, ...e1prs.map(p => p.id)])]
  const stat = (id, label, value) => ({ id, label, value })
  const cards = [{ id: 'summary', icon: 'check', title: t('Workout complete!'),
    value: ordinal ? t('Workout #{0}', fmtNum(ordinal)) : '', detail: t('In your saved training log'), metric: 'title',
    stats: [stat('duration', t('Duration'), duration), stat('volume', t('Volume'), fmtVol(volume, unit)), stat('sets', t('Sets'), setsWorkCount(done, work)), stat('prs', t('PRs'), fmtNum(prs.length))] }]
  if (!isOn(st, 'motivation') || work <= 0) return cards
  const day = workoutDay(w)
  const streak = day ? streakInfo(st, day) : null
  if (streak?.current > 0 && streak.thisWeekDone) cards.push({ id: 'streak', icon: 'flame', title: t('Your streak'), value: tn('{0} week', '{0} weeks', streak.current), detail: t('As of this workout’s week'), metric: 'streak' })
  const comparison = volumeComparison(volume, unit)
  if (volume > 0 && Number.isFinite(volume)) cards.push({ id: 'volume', icon: 'dumbbell', title: t('Total training volume'), value: fmtVol(volume, unit), metric: 'volume', detail: comparison ? t('About {0} × {1} plates', fmtNum(comparison.count), fmtVol(comparison.plate, unit)) : '', note: t('Cumulative weight × reps, not a single lift.') })
  if (uniquePrs.length) {
    const names = uniquePrs.map(id => EXIDX[id] ? exerciseNameFor(EXIDX[id]) : id)
    cards.push({ id: 'records', icon: 'trophy', title: t('Personal records'), value: fmtNum(uniquePrs.length), metric: 'prs', detail: t('Exercises with record highlights'), names })
  }
  const load = loadOfWorkouts([w]), worked = rankOf(load).worked
  if (worked.length) cards.push({ id: 'muscles', icon: 'figureStrength', title: t('What you just trained'), metric: 'map', value: '', names: worked.slice(0, 6).map(m => t(MUSCLE_NAME[m])), load, worked })
  return cards
}
