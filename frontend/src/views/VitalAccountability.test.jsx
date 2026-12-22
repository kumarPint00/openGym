import { describe, expect, it } from 'vitest'
import { countTrainingDays, countTrainingDaysInWindow, roomProgress } from '../lib/vital-accountability.js'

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


describe('private sessions', () => {
  it('computes only set-row totals; rejects historical edits, empty or oversized workouts', () => {
    const active={id:'secret-id',entries:[{sets:[{done:true,weight:55,note:'secret'},{done:false}]}]}
    expect(roomProgress(active)).toEqual({done:1,total:2})
    expect(roomProgress({...active,editingWorkoutId:'old'})).toBe(null)
    expect(roomProgress({...active,end:1})).toBe(null)
    expect(roomProgress({entries:[{sets:Array(201).fill({done:true})}]})).toBe(null)
  })
  it('counts distinct completed log dates inside the fixed challenge window, not future dates', () => {
    expect(countTrainingDaysInWindow([{d:'2026-12-21',end:1},{d:'2026-12-21',end:2},{d:'2026-12-22',end:1},{d:'2026-12-23',end:2},{d:'2026-12-20',end:1}], '2026-12-21','2026-12-22')).toBe(2)
  })
})
