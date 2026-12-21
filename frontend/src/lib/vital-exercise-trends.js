import { exerciseHistory } from './exercise-history.js'
import { beatsWeight, isAssisted } from './exercises.ts'

// Derive dated records from the complete history before filtering the visible period.
export function exerciseTrendSeries(S, id) {
  if (!id) return { volume: [], records: [], metric: 'weight' }
  const history = exerciseHistory(S, id, { limit: Infinity })
  const records = []
  let best = 0
  for (const point of history.points) {
    const wins = history.metric === 'weight' ? beatsWeight(id, point.y, best) : point.y > best
    if (wins) { records.push(point); best = point.y }
  }
  const volume = !isAssisted(id) ? history.sessions.slice().reverse()
    .filter(s => s.mode === 'reps' && s.volume > 0)
    .map(s => ({ t: s.t, d: s.d, y: s.volume })) : []
  return { volume, records, metric: history.metric }
}
