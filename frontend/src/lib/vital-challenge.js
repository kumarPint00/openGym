import { workoutDay } from './history.ts'
import { shiftDay } from './vital-week-preview.js'

export const challengeTargets = [2, 3, 4]
const validDay = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && shiftDay(day, 0) === day

export function validChallenge(value) {
  return value && validDay(value.from) && challengeTargets.includes(value.target)
    ? { from: value.from, target: value.target } : null
}

export function challengeProgress(workouts, challenge, today) {
  const goal = validChallenge(challenge)
  if (!goal) return null
  const to = shiftDay(goal.from, 6)
  const days = new Set()
  for (const w of workouts || []) {
    if (!w) continue
    const day = workoutDay(w)
    if (validDay(day) && day >= goal.from && day <= to && day <= today) days.add(day)
  }
  return { ...goal, to, count:days.size, reached:days.size >= goal.target, ended:today > to }
}

// Device-local by design: social sharing never reads the training or wellness store.
export function challengeStorageKey(scope) { return 'vital_challenge_v1:' + encodeURIComponent(scope) }
export function readChallenge(scope, storage = localStorage) {
  try { return validChallenge(JSON.parse(storage.getItem(challengeStorageKey(scope)))) }
  catch { return null }
}
export function saveChallenge(scope, goal, storage = localStorage) {
  const key = challengeStorageKey(scope)
  if (goal === null) { storage.removeItem(key); return }
  const item = validChallenge(goal)
  if (!item) throw new Error('Invalid challenge.')
  storage.setItem(key, JSON.stringify(item))
}
