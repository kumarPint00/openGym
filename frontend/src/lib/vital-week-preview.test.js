import { describe, expect, it } from 'vitest'
import { moveOptions, movePlannedSession, previewWeek, skipPlannedSession, snapshotPick, swapOptions, swapPlannedDates, undoPicks } from './vital-week-preview.js'
import { dayPick } from './day-pick.ts'

const monday = '2026-12-21', tuesday = '2026-12-22', wednesday = '2026-12-23'
const make = () => ({
  week: { 1: ['push', 'core'], 2: ['pull'] }, dayPlan: {},
  routines: ['push','pull','core'].map(id => ({id,name:id,ex:[]})), workouts: [],
})

describe('dated plan preview', () => {
  it('separates completed, missed, planned and rest, and follows the start-of-week preference', () => {
    const s = make()
    s.weekStart = 0
    s.workouts = [{ d:monday, id:'w', entries:[] }]
    const days = previewWeek(s, wednesday, 0)
    expect(days.map(x => x.status)).toEqual(['rest','completed','missed','rest','rest','rest','rest'])
    expect(days[0].iso).toBe('2026-12-20')
    expect(previewWeek(s,wednesday,1)[0].iso).toBe('2026-12-27')
  })
  it('moves all combined routines together, keeps the repeating week untouched and undoes precisely', () => {
    const s = make(), original = structuredClone(s)
    expect(moveOptions(s,monday,monday)).toContain(wednesday)
    expect(movePlannedSession(s,monday,wednesday,monday)).toBe(true)
    expect(s.week).toEqual(original.week)
    expect(s.routines).toEqual(original.routines)
    expect(s.workouts).toEqual(original.workouts)
    expect(s.dayPlan[monday]).toBe('rest')
    expect(dayPick(s,wednesday)).toEqual(['push','core'])
    expect(undoPicks(s,{[monday]:null,[wednesday]:null},{[monday]:'rest',[wednesday]:['push','core']})).toBe(true)
    expect(s.dayPlan).toEqual(original.dayPlan)
  })
  it('refuses to overwrite a planned session, logged day, active session, or externally managed queue', () => {
    const s = make()
    expect(movePlannedSession(s,monday,tuesday,monday)).toBe(false)
    s.workouts = [{d:wednesday,id:'saved',entries:[]}]
    expect(movePlannedSession(s,monday,wednesday,monday)).toBe(false)
    s.active = {d:monday}
    expect(skipPlannedSession(s,monday,monday)).toBe(false)
    delete s.active
    s.queue = { ids:[] }
    expect(skipPlannedSession(s,monday,monday)).toBe(false)
    expect(moveOptions(s,monday,monday)).toEqual([])
    expect(s.dayPlan).toEqual({})
  })
  it('does not undo over a newer date override', () => {
    const s = make()
    expect(skipPlannedSession(s,monday,monday)).toBe(true)
    expect(snapshotPick(s,monday)).toBe('rest')
    s.dayPlan[monday] = 'pull'
    expect(undoPicks(s,{[monday]:null},{[monday]:'rest'})).toBe(false)
    expect(s.dayPlan[monday]).toBe('pull')
  })
})

describe('explicit future date swaps', () => {
  it('keeps both planned workouts, inverts only the date overrides, and undoes both', () => {
    const s = make(), before = structuredClone(s)
    expect(swapOptions(s,monday,monday)).toContain(tuesday)
    expect(swapPlannedDates(s,monday,tuesday,monday)).toBe(true)
    expect(dayPick(s,monday)).toEqual(['pull'])
    expect(dayPick(s,tuesday)).toEqual(['push','core'])
    expect(s.week).toEqual(before.week)
    expect(undoPicks(s,{[monday]:null,[tuesday]:null},{[monday]:['pull'],[tuesday]:['push','core']})).toBe(true)
    expect(s.dayPlan).toEqual(before.dayPlan)
  })
  it('rejects earlier, logged and active days', () => {
    const s = make()
    expect(swapPlannedDates(s,monday,tuesday,tuesday)).toBe(false)
    s.workouts = [{d:tuesday,id:'keep',entries:[]}]
    expect(swapPlannedDates(s,monday,tuesday,monday)).toBe(false)
    s.workouts = []
    s.active = {d:tuesday}
    expect(swapPlannedDates(s,monday,tuesday,monday)).toBe(false)
    expect(s.dayPlan).toEqual({})
  })
})
