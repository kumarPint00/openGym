// VITAL's local wellbeing journal is deliberately separate from openGym's training state.
// No cloud upload occurs by default. The account namespace prevents different openGym
// profiles on a shared device from seeing each other's local wellness entries.
export const wellnessKey = owner => `vital.wellness.v1:${encodeURIComponent(owner || 'local')}`
export const blankDay = day => ({ day, sleep_minutes: '', energy: '', mood: '', note: '', water: '', foods: [], supplements: '' })
const num = (v, max, min = 0) => {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`Enter a number between ${min} and ${max}.`)
  return n
}
export function validateDay(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.day)) throw new Error('Choose a valid date.')
  const sleep = num(d.sleep_minutes, 1440), energy = num(d.energy, 5, 1), mood = num(d.mood, 5, 1)
  if ([sleep, energy, mood].some(v => v !== null && !Number.isInteger(v))) throw new Error('Use whole minutes and whole-number ratings.')
  if (String(d.note).length > 1000 || String(d.supplements).length > 1000) throw new Error('Keep notes within 1,000 characters.')
  return { ...d, sleep_minutes: sleep, energy, mood, note: String(d.note), water: num(d.water, 30000), supplements: String(d.supplements), foods: d.foods.map(validateFood) }
}
export function validateFood(f) {
  const name = String(f.name || '').trim()
  if (!name || name.length > 120) throw new Error('Enter a food name (1–120 characters).')
  return { name, kcal: num(f.kcal, 20000), protein: num(f.protein, 2000), carbs: num(f.carbs, 2000), fat: num(f.fat, 2000) }
}
export function foodTotals(foods) {
  return foods.reduce((a, f) => { for (const k of ['kcal', 'protein', 'carbs', 'fat']) a[k] += Number(f[k]) || 0; return a }, { kcal: 0, protein: 0, carbs: 0, fat: 0 })
}
export function readJournal(owner, storage = localStorage) {
  const raw = storage.getItem(wellnessKey(owner))
  if (!raw) return {}
  const data = JSON.parse(raw)
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Local wellness data could not be read. It has not been changed.')
  return data
}
export function saveDay(owner, data, storage = localStorage) {
  const entry = validateDay(data)
  const journal = { ...readJournal(owner, storage), [entry.day]: entry }
  storage.setItem(wellnessKey(owner), JSON.stringify(journal))
  return journal
}
export function removeDay(owner, day, storage = localStorage) {
  const journal = readJournal(owner, storage); delete journal[day]
  storage.setItem(wellnessKey(owner), JSON.stringify(journal)); return journal
}
export function cloudRow(owner, data) {
  const { day, sleep_minutes, energy, mood, note } = validateDay(data)
  return { user_id: owner, day, sleep_minutes, energy, mood, note, updated_at: new Date().toISOString() }
}
