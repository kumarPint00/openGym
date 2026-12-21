import { describe, expect, it, vi } from 'vitest'
import { createVitalArchive, createVitalBackup, readVitalBackup, restoreVitalBackup } from './vital-backup.js'
import { blankDay, readJournal, saveDay, wellnessKey } from './vital-wellness.js'

const storage = () => {
  const map = new Map()
  return { getItem: key => map.get(key) ?? null, setItem: (key, val) => map.set(key, val), removeItem: key => map.delete(key) }
}
const training = { workouts: [], routines: [{ id: 'sample', name: 'Full Body', ex: [] }], unit: 'kg' }
const day = '2026-12-19'
const food = { name: 'Dal', kcal: 200, protein: 12, carbs: 34, fat: 2 }

describe('VITAL combined local backup', () => {
  it('round-trips the selected profile and can restore on an empty device', async () => {
    const from = storage(), to = storage(), apply = vi.fn()
    saveDay('alice', { ...blankDay(day), foods: [food], water: 700, supplements: 'sample' }, from)
    saveDay('bob', { ...blankDay(day), note: 'not for Alice' }, from)
    const json = createVitalBackup(training,'alice',from)
    expect(json).not.toContain('not for Alice')
    const backup = await readVitalBackup(new Blob([json]))
    expect(restoreVitalBackup(backup, 'local', apply, to)).toEqual({ added: 1, kept: 0 })
    expect(apply).toHaveBeenCalledWith(expect.objectContaining(training))
    expect(readJournal('local', to)[day]).toMatchObject({ foods: [food], water: 700, supplements: 'sample' })
    expect(restoreVitalBackup(backup, 'local', apply, to)).toEqual({ added: 0, kept: 1 })
  })
  it('preserves existing dates and does not write another profile', () => {
    const to = storage(), apply = vi.fn()
    saveDay('local', { ...blankDay(day), note: 'keep me' }, to)
    expect(restoreVitalBackup({ training, wellness: { [day]: blankDay(day) } }, 'local', apply, to)).toEqual({ added: 0, kept: 1 })
    expect(readJournal('local', to)[day].note).toBe('keep me')
    expect(to.getItem(wellnessKey('elsewhere'))).toBeNull()
  })
  it('rejects malformed and unsafe snapshots before import', async () => {
    await expect(readVitalBackup(new Blob(['{"format":"vital-local-backup","version":1,"training":{"__proto__":{}}}']))).rejects.toThrow('Unsupported field')
    await expect(readVitalBackup(new Blob([JSON.stringify(training)]))).rejects.toThrow('combined backup')
    await expect(readVitalBackup(new Blob([JSON.stringify({format:'vital-local-backup',version:1,training,wellness:{'2026-02-30':blankDay('2026-02-30')}})]))).rejects.toThrow('Invalid wellness date')
  })
  it('reverts the wellness write if training rejects the restore', () => {
    const to = storage()
    expect(() => restoreVitalBackup({ training, wellness: { [day]: blankDay(day) } }, 'local', () => { throw Error('training failed') }, to)).toThrow('training failed')
    expect(to.getItem(wellnessKey('local'))).toBeNull()
  })
  it('leaves training alone if storage is full', () => {
    const to = storage(), apply = vi.fn()
    to.setItem = () => { throw Error('quota') }
    expect(() => restoreVitalBackup({ training, wellness: { [day]: blankDay(day) } }, 'local', apply, to)).toThrow('quota')
    expect(apply).not.toHaveBeenCalled()
  })
})

describe('VITAL local combined archive', () => {
  it('round-trips photo, training and wellness and excludes other profiles', async () => {
    const { png } = await import('./media-samples.test-util.js')
    const { sha256Hex } = await import('./sha256.js')
    const { createMediaStore, memoryBackend } = await import('./media-store.js')
    const { readBackupFile, storeBackupMedia } = await import('./backup-media.js')
    const from = storage(), to = storage(), destination = createMediaStore(memoryBackend())
    const media = createMediaStore(memoryBackend())
    const bytes = png(), hash = await sha256Hex(bytes)
    await media.put(hash, new Blob([bytes]), { mime: 'image/png' })
    const source = { ...training, customEx: [{ id: 'c1', n: 'Photo test', media: { kind: 'image', hash, mime: 'image/png', width: 2, height: 2, size: bytes.length, at: 1 } }] }
    saveDay('alice', { ...blankDay(day), foods: [food], water: 700 }, from)
    saveDay('bob', { ...blankDay(day), note: 'not for Alice' }, from)
    const out = await createVitalArchive(source, 'alice', from, { media })
    expect(out).toMatchObject({ included: 1, missing: 0 })
    // A combined archive must not silently drop wellness through the legacy training-only import.
    await expect(readBackupFile(out.blob)).rejects.toMatchObject({ code: 'not-backup' })
    const backup = await readVitalBackup(out.blob)
    expect(backup.training.routines).toEqual(training.routines)
    expect(backup.wellness[day]).toMatchObject({ foods: [food], water: 700, note: '' })
    expect(backup).toMatchObject({ mediaAbsent: 0 })
    expect(await destination.get(hash)).toBeNull()
    expect(await storeBackupMedia(backup.mediaFiles, { media: destination })).toEqual({ stored: 1, skipped: 0 })
    expect(new Uint8Array(await (await destination.get(hash)).blob.arrayBuffer())).toEqual(bytes)
    expect(restoreVitalBackup(backup, 'local', vi.fn(), to)).toEqual({ added: 1, kept: 0 })
    expect(restoreVitalBackup(backup, 'local', vi.fn(), to)).toEqual({ added: 0, kept: 1 })
    const missing = await createVitalArchive(source, 'alice', from, { media: createMediaStore(memoryBackend()) })
    expect(missing).toMatchObject({ included: 0, missing: 1 })
    expect(await readVitalBackup(missing.blob)).toMatchObject({ mediaFiles: [], mediaAbsent: 1 })
  })

  it('rejects duplicate metadata, unsafe training JSON, and legacy training-only archives', async () => {
    const { zipStore } = await import('./zip.js')
    const { exportBackupZip } = await import('./backup-media.js')
    const entry = (name, value) => ({ name, blob: new Blob([value]) })
    const journal = entry('vital-wellness.json', '{"format":"vital-local-backup","version":1,"wellness":{}}')
    const unsafe = entry('vital-training.json', '{"workouts":[],"routines":[],"nested":{"__proto__":{}}}')
    await expect(readVitalBackup(await zipStore([journal, journal, unsafe]))).rejects.toThrow('original VITAL combined ZIP')
    await expect(readVitalBackup(await zipStore([journal, unsafe]))).rejects.toThrow('Unsupported field')
    const legacy = await exportBackupZip(training)
    await expect(readVitalBackup(legacy.blob)).rejects.toThrow('not a workout-only backup')
  })
})
