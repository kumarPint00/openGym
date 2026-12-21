import { describe, expect, it, vi } from 'vitest'
import { createVitalBackup, readVitalBackup, restoreVitalBackup } from './vital-backup.js'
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
