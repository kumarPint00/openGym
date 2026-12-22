// A keypad edit is a draft, never a write. Capture exact entries and displayed unit settings
// so a delayed click cannot edit a replacement set or use an old display-unit conversion.
import { isSideSet, dropsOf, clustersOf } from './workout-model.ts'
import { viewEntry, exView } from './ex-unit.js'
import { speedUnitOf } from './speed.js'
import { distUnitOf, byDistance } from './distance.js'

export function canQuickLog(row) {
  return !!row && !row.done && !row.side && !row.sides && !isSideSet(row) && !dropsOf(row).length && !clustersOf(row).length && !row.drops?.length && !row.clusters?.length
}
export function quickLogTarget(S, idx, i) {
  const A = S?.active, e = A?.entries?.[idx]
  if (!A?.id || A.editingWorkoutId || !canQuickLog(e?.sets?.[i])) return null
  return { wid: A.id, idx, i, day: A.d, entries: JSON.stringify(A.entries),
    unit: exView(S, e.id).unit, speed: speedUnitOf(S), dist: distUnitOf(S), byDist: byDistance(S, e.id),
    row: viewEntry(S, e).sets[i] }
}
export function sameQuickLogTarget(target, S) {
  if (!target) return false
  const now = quickLogTarget(S, target.idx, target.i)
  return !!now && now.wid === target.wid && now.day === target.day && now.entries === target.entries &&
    now.unit === target.unit && now.speed === target.speed && now.dist === target.dist && now.byDist === target.byDist
}
export function quickDraftValue(text, field) {
  if (text === '') return field.nullable ? null : undefined
  if (!/^\d+(?:\.\d*)?$/.test(text) || (!field.decimal && text.includes('.'))) return undefined
  const n = Number(text)
  return Number.isFinite(n) && n >= 0 && n <= 99999999 ? n : undefined
}
export function quickDraftKey(text, key, { decimal, replace }) {
  if (key === 'Backspace') return replace ? '' : text.slice(0, -1)
  if (key === 'Delete') return ''
  if (/^[0-9]$/.test(key)) {
    const next = replace ? key : text + key
    return next.length <= 12 && quickDraftValue(next, { decimal }) !== undefined ? next : text
  }
  if ((key === '.' || key === ',') && decimal && (replace || !text.includes('.'))) return replace || !text ? '0.' : text + '.'
  return text
}
