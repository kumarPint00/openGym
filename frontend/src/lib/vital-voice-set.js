// Deliberately closed grammar. No model, transcript storage or inferred numbers.
import { nextOpenSet } from './workout-keys.js'
import { modeOf } from './history.ts'
import { exUnitOf } from './ex-unit.js'
import { isSideSet, isDropSet, isRestPauseSet, isWarmupRow } from './workout-model.ts'

const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const TENS = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']
function wordsNumber(phrase) {
  if (/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(phrase)) return Number(phrase)
  const [whole, fractional, ...other] = phrase.split(' point ')
  if (other.length) return NaN
  function integer(s) {
    const words = s.split(' ')
    let n = 0
    if (words.length >= 2 && words[1] === 'hundred' && SMALL.indexOf(words[0]) >= 1 && SMALL.indexOf(words[0]) <= 9) {
      n = SMALL.indexOf(words[0]) * 100
      words.splice(0,2)
      if (words[0] === 'and') words.shift()
    }
    if (!words.length) return n
    if (words.length === 1 && SMALL.includes(words[0])) return n + SMALL.indexOf(words[0])
    if (words.length <= 2 && TENS.indexOf(words[0]) >= 2) {
      const t = TENS.indexOf(words[0]) * 10
      const u = words.length === 2 ? SMALL.indexOf(words[1]) : 0
      return u >= 0 && u <= 9 ? n+t+u : NaN
    }
    return NaN
  }
  const n = integer(whole)
  if (fractional === undefined) return n
  const digits = fractional.split(' ').map(w => SMALL.indexOf(w))
  if (!digits.length || digits.length > 3 || digits.some(d=>d<0 || d>9)) return NaN
  return n + Number('0.'+digits.join(''))
}
function normalize(s) {
  return String(s ?? '').toLowerCase().trim().replace(/[-–]/g,' ').replace(/\br\s+p\s+e\b/g,'rpe')
    .replace(/\br\s+i\s+r\b/g,'rir').replace(/\b(?:kilograms?|kilos?|kgs)\b/g,'kg')
    .replace(/\b(?:pounds?|lbs)\b/g,'lb').replace(/\brepetitions?\b/g,'reps')
    .replace(/[,;!?]/g,' ').replace(/\.$/,'').replace(/\s+/g,' ').trim()
}
export function parseVoiceSet(s, unit) {
  if (typeof s !== 'string' || s.length > 140 || /(?:^|\s)[-−]\s*\d|\d[.,]\d{3}(?:\D|$)/.test(s)) return null
  const m = normalize(s).match(/^(?:log )?([\d.a-z ]+) (kg|lb) (?:for )?([\d.a-z ]+) reps?(?: (?:at )?(rpe|rir) ([\d.a-z ]+))?$/)
  if (!m || m[2] !== unit) return null
  const weight = wordsNumber(m[1].trim()), reps = wordsNumber(m[3].trim())
  const kind = m[4], effort = kind ? wordsNumber(m[5].trim()) : undefined
  if (!Number.isFinite(weight) || weight < 0 || weight > 1500 || !Number.isInteger(reps) || reps < 1 || reps > 300) return null
  if (kind && (!Number.isFinite(effort) || effort < (kind === 'rpe' ? 6 : 0) || effort > 10 || !Number.isInteger(effort*2))) return null
  return { weight, reps, ...(kind ? { kind, effort } : {}) }
}
// Do not silently select an alternative that disagrees with the top recognition.
export function voiceAlternatives(alternatives, unit) {
  if (!Array.isArray(alternatives) || !alternatives.length) return null
  const first = parseVoiceSet(alternatives[0],unit)
  if (!first) return null
  for (const text of alternatives.slice(1)) {
    const other = parseVoiceSet(text,unit)
    if (!other || JSON.stringify(other) !== JSON.stringify(first)) return null
  }
  return first
}
export function spokenConfirmation(alternatives) {
  if (!Array.isArray(alternatives) || !alternatives.length) return null
  const values = alternatives.map(normalize)
  if (values.every(x => x === 'confirm' || x === 'confirm set')) return 'confirm'
  if (values.every(x => x === 'cancel' || x === 'cancel set')) return 'cancel'
  return null
}
// Snapshot only the current marked open ordinary reps set. Complex sets have their own UI.
// Compare both active object identity (detects even identical reorder) and complete set snapshot.
export function voiceSetTarget(S, ui = {}, circuitRunning = false) {
  const a = S?.active
  if (!a || !a.id || a.backfill || a.editingWorkoutId || a.pausedAt || ui.work || ui.countIn || (ui.timer && !ui.timer.ready) || circuitRunning) return null
  const next = nextOpenSet(a.entries,a.cur)
  if (!next || !next.current || next.side) return null
  const entry = a.entries[next.idx], row = entry?.sets?.[next.i]
  if (!row || row.done || isSideSet(row) || isDropSet(row) || isRestPauseSet(row) || isWarmupRow(row)
    || modeOf({...entry.target,id:entry.id}) !== 'reps') return null
  return { active: a, idx:next.idx, i:next.i, exerciseId:entry.id, unit:exUnitOf(S,entry.id),
    fingerprint:JSON.stringify([a.cur,a.entries]) }
}
export function sameVoiceTarget(target,S,ui,circuitRunning) {
  const current = voiceSetTarget(S,ui,circuitRunning)
  return !!(target && current && current.active === target.active && current.idx === target.idx && current.i === target.i && current.unit === target.unit && target.fingerprint === current.fingerprint)
}
