import { describe, expect, it } from 'vitest'
import { previousSetLabel } from './vital-previous-set.js'

const BENCH = '0025'
const cur = { id: BENCH, target: { mode: 'reps' }, sets: [{ r: 6, phase: 'warmup' }, { r: 8 }, { r: 9 }] }
const last = { target: { mode: 'reps' }, sets: [{ w: 22, r: 3, phase: 'warmup', done: true }, { w: 50, r: 8, done: true }, { w: 55, r: 7, done: true }] }

describe('inline prior set', () => {
  it('lines up work sets on both sides and uses the displayed weight unit', () => {
    expect(previousSetLabel({ unit: 'lb' }, cur, last, 2)).toContain('55 lb × 7')
    expect(previousSetLabel({ unit: 'kg' }, cur, last, 1)).toContain('50 kg × 8')
    expect(previousSetLabel({ unit: 'kg' }, cur, last, 0)).toBeNull()
    expect(previousSetLabel({ unit: 'kg' }, cur, last, -1)).toBeNull()
  })
  it('does not show an unrelated set, a plan target or a different timed side', () => {
    const state = { unit: 'kg' }
    expect(previousSetLabel(state, cur, null, 1)).toBeNull()
    expect(previousSetLabel(state, cur, { ...last, target: { mode:'time' } }, 1)).toBeNull()
    expect(previousSetLabel(state, cur, { sets: [{ w:100, r:12 }] }, 1)).toBeNull()
    expect(previousSetLabel(state, { id: 'demo', target: { mode:'time' }, sets:[{ sec:20, side:'L' }] },
      { target:{ mode:'time' }, sets:[{ sec:30, side:'R', done:true }] }, 0)).toBeNull()
  })
})
