// A portable local snapshot. The wellness journal is never added to the training
// store (which can sync to a server). It uses the existing training snapshot and
// does not export the separate Supabase authentication session.
import { readJournal, validateDay, wellnessKey } from './vital-wellness.js'

const FORMAT = 'vital-local-backup'
const MAX_TEXT_BYTES = 32 * 1024 * 1024
const isRecord = value => value != null && typeof value === 'object' && !Array.isArray(value)

function checkedJournal(journal) {
  if (!isRecord(journal) || Object.keys(journal).length > 20000) throw new Error('Invalid wellness journal.')
  return Object.fromEntries(Object.entries(journal).map(([day, row]) => {
    if (!isRecord(row) || row.day !== day || !Array.isArray(row.foods) || row.foods.length > 1000) {
      throw new Error('Invalid wellness day in backup.')
    }
    const date = new Date(day + 'T00:00:00.000Z')
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) throw new Error('Invalid wellness date in backup.')
    const { sleep_minutes, energy, mood, note, water, foods, supplements } = validateDay(row)
    return [day, { day, sleep_minutes, energy, mood, note, water, foods, supplements }]
  }))
}

export function createVitalBackup(training, owner, storage = localStorage) {
  const text = JSON.stringify({ format: FORMAT, version: 1, training, wellness: checkedJournal(readJournal(owner, storage)) })
  if (new Blob([text]).size > MAX_TEXT_BYTES) throw new Error('Backup exceeds 32 MB. Use the separate training backup for very large histories.')
  return text
}

export async function readVitalBackup(file) {
  if (!file || file.size > MAX_TEXT_BYTES) throw new Error('Choose a VITAL backup under 32 MB.')
  const data = JSON.parse(await file.text(), (key, value) => {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Unsupported field in backup.')
    return value
  })
  if (data?.format !== FORMAT || data.version !== 1 || !isRecord(data.training)) {
    throw new Error('Choose a version 1 VITAL combined backup, not a workout-only backup.')
  }
  const wellness = checkedJournal(data.wellness)
  const { readBackupFile } = await import('./backup-media.js')
  const { state: training } = await readBackupFile(new Blob([JSON.stringify(data.training)], { type: 'application/json' }))
  return { training, wellness }
}

// Dates already on the destination device win. If the storage write fails, do not
// touch training. If the training callback throws, put the wellness key back.
export function restoreVitalBackup(backup, owner, applyTraining, storage = localStorage) {
  const key = wellnessKey(owner)
  const prior = storage.getItem(key)
  const current = readJournal(owner, storage)
  const incoming = checkedJournal(backup.wellness)
  const added = Object.keys(incoming).filter(day => !Object.hasOwn(current, day)).length
  if (added) storage.setItem(key, JSON.stringify({ ...incoming, ...current }))
  try {
    applyTraining(backup.training)
  } catch (error) {
    if (added) {
      if (prior === null) storage.removeItem(key)
      else storage.setItem(key, prior)
    }
    throw error
  }
  return { added, kept: Object.keys(incoming).length - added }
}
