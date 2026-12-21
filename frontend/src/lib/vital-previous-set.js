import { entryAs, entryDbLoad } from './dumbbells.ts'
import { modeOf, setLabel } from './history.ts'
import { speedUnitOf } from './speed.js'
import { hasCompletedWork, isWarmupRow } from './workout-model.ts'

// Compare the same work-set number, not the same physical row (warm-ups are separate).
// Weight and speed use the current exercise's display units. A different set shape must
// not be read as a comparable weight/reps result.
export function previousSetLabel(S, entry, last, index) {
  if (!entry?.sets?.[index] || !last?.sets?.length || isWarmupRow(entry.sets[index])) return null
  const mode = modeOf({ ...entry.target, id: entry.id })
  const before = entryAs({ ...last, id: entry.id }, entryDbLoad(entry))
  if (before.target && modeOf({ ...before.target, id: entry.id }) !== mode) return null
  const workIndex = entry.sets.slice(0, index + 1).filter(row => !isWarmupRow(row)).length - 1
  const prev = before.sets.filter(row => !isWarmupRow(row) && hasCompletedWork(row))[workIndex]
  if (!prev) return null
  // Timed unilateral efforts can be represented by two rows; match side before showing a value.
  if ((prev.side || entry.sets[index].side) && prev.side !== entry.sets[index].side) return null
  // Some old rows have no target to tell us how they were logged.
  if (mode === 'time' && !(prev.sec > 0) || mode === 'cardio' && !(prev.min > 0) ||
      mode === 'distance' && !(prev.m > 0) || mode === 'reps' && !((prev.r || prev.sides?.L?.r || prev.sides?.R?.r) > 0)) return null
  return setLabel(entry.id, prev, before.target, speedUnitOf(S), S.unit)
}
