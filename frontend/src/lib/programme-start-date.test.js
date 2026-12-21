import { describe, expect, it } from 'vitest'
import { bundleProgramme, endProgramme } from './programmes.js'
import { applyDueProgrammeStart, cancelProgrammeStart, programmeStartConflict, programmeStartPreview, scheduleProgrammeStart } from './programme-start-date.js'

const today = '2026-12-21'
const next = '2026-12-22'
const make = () => ({
  routines: [{ id: 'a' }, { id: 'b' }], workouts: [], week: { 1: ['a'] }, dayPlan: {},
  programmes: { p: { id: 'p', days: { 1: ['a'], 2: ['b'], 4: ['b'] }, weeks: [{}, {}] } },
})
const schedule = (s, on = next) => scheduleProgrammeStart(s, 'p', on, programmeStartPreview(s, 'p', on)?.review, today)

describe('future programme start', () => {
  it('shows only remaining sessions in the first calendar week; preview writes nothing', () => {
    const s = make()
    const before = structuredClone(s)
    expect(programmeStartPreview(s, 'p', next).dates).toEqual([
      { day: next, routines: ['b'] }, { day: '2026-12-24', routines: ['b'] },
    ])
    expect(s).toEqual(before)
  })
  it('preserves plan until due, starts only once, and End restores the plan', () => {
    const s = make()
    expect(schedule(s)).toBe(true)
    expect(s.week).toEqual({ 1: ['a'] })
    expect(applyDueProgrammeStart(s, today)).toBe(false)
    expect(applyDueProgrammeStart(s, next)).toBe(true)
    expect(s.programme.startedOn).toBe(next)
    expect(s.week[2]).toEqual(['b'])
    expect(applyDueProgrammeStart(s, next)).toBe(false)
    endProgramme(s, next)
    expect(s.week).toEqual({ 1: ['a'] })
  })
  it('supports a rotation programme even though taking over an existing rotation is blocked', () => {
    const s = make()
    s.programmes.p.sequence = ['b', 'rest', 'a']
    expect(programmeStartPreview(s, 'p', next).sequence).toEqual(['b', 'rest', 'a'])
    expect(schedule(s)).toBe(true)
    expect(applyDueProgrammeStart(s, next)).toBe(true)
    expect(s.scheduleMode).toBe('rotation')
    expect(s.queue.ids).toEqual(['b'])
  })
  it('cancels before activation and keeps intent out of shared programme files', () => {
    const s = make()
    expect(schedule(s)).toBe(true)
    expect(bundleProgramme(s.programmes.p)).not.toHaveProperty('plannedStart')
    expect(cancelProgrammeStart(s, 'p')).toBe(true)
    expect(applyDueProgrammeStart(s, next)).toBe(false)
    expect(s.week).toEqual({ 1: ['a'] })
  })
  it('rejects invalid, past and same-day start dates or stale previews', () => {
    const s = make()
    for (const d of [today, '2026-12-20', '2027-02-29', '2026-13-01']) expect(schedule(s, d)).toBe(false)
    const preview = programmeStartPreview(s, 'p', next)
    s.week[4] = ['a']
    expect(scheduleProgrammeStart(s, 'p', next, preview.review, today)).toBe(false)
  })
  it('blocks dated plans including later rest or skip records, and never modifies them', () => {
    const s = make()
    const later = '2027-01-10'
    s.dayPlan[later] = 'a'
    expect(programmeStartConflict(s, 'p', next)).toBe('dated')
    expect(schedule(s)).toBe(false)
    delete s.dayPlan[later]
    expect(schedule(s)).toBe(true)
    s.dayPlan[later] = 'rest'
    const before = structuredClone(s)
    expect(applyDueProgrammeStart(s, next)).toBe(false)
    expect(s).toEqual(before)
  })
  it('rechecks a newly opened workout, running programme and edited weekly schedule', () => {
    const s = make()
    expect(schedule(s)).toBe(true)
    s.active = { d: next }
    expect(applyDueProgrammeStart(s, next)).toBe(false)
    s.active = null
    s.programme = { id: 'other' }
    expect(applyDueProgrammeStart(s, next)).toBe(false)
    s.programme = null
    s.week[4] = ['a']
    expect(applyDueProgrammeStart(s, next)).toBe(false)
    delete s.week[4]
    expect(applyDueProgrammeStart(s, '2026-12-30')).toBe(true)
    expect(s.programme.startedOn).toBe('2026-12-30')
  })
})
