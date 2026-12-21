import { validateDay } from './vital-wellness.js'

const key = (owner, base) => 'vital.wellness.autobackup.v1:' + JSON.stringify([base, owner])
export function readWellnessAuto(owner, base, storage = localStorage) {
  try { return storage.getItem(key(owner,base)) === 'on' }
  catch { return false }
}
export function setWellnessAuto(owner, base, active, storage = localStorage) {
  if (active) storage.setItem(key(owner,base),'on')
  else storage.removeItem(key(owner,base))
}
function comparable(day) {
  if (!day) return null
  const { day:date, sleep_minutes, energy, mood, note, water, foods, supplements } = validateDay(day)
  return JSON.stringify([date,sleep_minutes,energy,mood,note,water,foods,supplements])
}

/**
 * Backup only the day just saved. Never resurrect a server deletion and never
 * replace a different remote copy. The revision also protects the interval
 * between GET and PUT. No background queue or automatic restore.
 */
export async function backupWellnessOnSave({ request, owner, before, next, allowed }) {
  if (!allowed()) return 'off'
  const path = '/api/vital/wellness-day?date=' + encodeURIComponent(next.day)
  const headers = { 'x-opengym-account': owner }
  try {
    const remote = await request(path, { headers })
    if (!allowed()) return 'off'
    const rev = remote?.rev
    if (!Number.isSafeInteger(rev) || rev < 0 || (remote.entry !== null && remote.entry?.day !== next.day)) return 'unavailable'
    if (remote.entry && comparable(remote.entry) === comparable(next)) return 'saved'
    if (remote.entry ? comparable(remote.entry) !== comparable(before) : rev !== 0) return 'conflict'
    const result = await request(path, {method:'PUT',headers,body:JSON.stringify({rev, entry:next})})
    return result?.entry?.day === next.day && Number.isSafeInteger(result.rev) && result.rev > rev ? 'saved' : 'unavailable'
  } catch (e) {
    return e.status === 409 ? 'conflict' : 'unavailable'
  }
}
