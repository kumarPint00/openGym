import { describe, expect, it } from 'vitest'
import { EXDB } from './exercises.ts'
import { commonMovementIds, featuredMovements, guidedMovementIds, movementFamily, movementGuide } from './vital-exercise-guide.js'

describe('VITAL exercise discovery', () => {
  it('curates unique existing canonical exercises, each with a family', () => {
    const byId = new Map(EXDB.map(ex => [ex.id, ex]))
    expect(commonMovementIds).toHaveLength(100)
    expect(new Set(commonMovementIds).size).toBe(100)
    for (const id of commonMovementIds) {
      expect(byId.get(id)?.n, id).toBeTruthy()
      expect(movementFamily(id)?.title, id).toBeTruthy()
    }
    expect(guidedMovementIds).toHaveLength(39)
    for (const id of guidedMovementIds) {
      expect(commonMovementIds, id).toContain(id)
      expect(movementGuide(id), id).toHaveLength(3)
    }
    expect(movementGuide('toString')).toBeUndefined()
    expect(movementGuide('custom-user-exercise')).toBeUndefined()
  })

  it('starts with a varied mix and retains selected exercises outside the curated list', () => {
    const custom = { id: 'custom', n: 'My exercise' }
    const [bench, squat, pull] = commonMovementIds
    const selected = new Set([custom.id])
    const listed = featuredMovements([{ id: pull }, { id: 'other' }, { id: squat }, custom, { id: bench }], ex => selected.has(ex.id))
    expect(listed.map(x => x.id)).toEqual([custom.id, bench, squat, pull])
  })
})
