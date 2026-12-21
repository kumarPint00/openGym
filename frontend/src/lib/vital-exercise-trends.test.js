import { describe, expect, it } from 'vitest'
import { exerciseTrendSeries } from './vital-exercise-trends.js'

const session = (day, id, w, extra = []) => ({
  id: 'session-' + day,
  d: '2026-10-' + String(day).padStart(2, '0'),
  start: Date.UTC(2026, 9, day, 12),
  entries: [{ id, target: { mode: 'reps' }, sets: [{ w, r: 5, done: true }, ...extra] }],
})

describe('dated exercise trends', () => {
  it('sorts backfilled sessions, counts real work only, and marks strict improvements', () => {
    const id = '0025'
    const S = { unit: 'kg', workouts: [
      session(5, id, 70), session(2, id, 60, [{ w: 40, r: 10, phase: 'warmup', done: true }, { w: 500, r: 99, done: false }]),
      session(4, '0032', 100), session(3, id, 60), session(6, id, 65),
    ] }
    const h = exerciseTrendSeries(S, id)
    expect(h.volume.map(p => [p.d, p.y])).toEqual([[ '2026-10-02', 300 ], [ '2026-10-03', 300 ], [ '2026-10-05', 350 ], [ '2026-10-06', 325 ]])
    expect(h.records.map(p => p.y)).toEqual([60, 70])
    expect(exerciseTrendSeries({ ...S, volumeWarmups: true }, id).volume[0].y).toBe(700)
  })
  it('uses less assistance as an improvement and does not label assistance as weight lifted', () => {
    const id = '0017'
    const h = exerciseTrendSeries({ workouts: [session(2, id, 50), session(3, id, 60), session(4, id, 40)] }, id)
    expect(h.volume).toEqual([])
    expect(h.records.map(p => p.y)).toEqual([50, 40])
  })
})
