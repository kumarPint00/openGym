import { describe, expect, it } from 'vitest'
import { countTrainingDays } from '../lib/vital-accountability.js'

describe('accountability snapshot scope', () => {
  it('counts each local date once, excluding incomplete and out-of-period logs', () => {
    expect(countTrainingDays([
      { d: '2026-12-15', end: 1, note: 'never transferred' },
      { d: '2026-12-15', end: 2 },
      { d: '2026-12-21', end: 3 },
      { d: '2026-12-20' },
      { d: '2026-12-14', end: 1 },
      { d: '2026-12-22', end: 1 },
      { d: 'invalid', end: 1 },
    ], new Date(2026, 11, 21, 0, 30))).toBe(2)
  })
})
