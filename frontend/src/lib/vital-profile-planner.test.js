import { describe, expect, it } from 'vitest'
import { EXIDX } from './exercises.ts'
import { modeOf } from './history.ts'
import { endProgramme, programmeStatus, startProgramme } from './programmes.js'
import {
  buildProfileDraft, changeProfileSets, estimateProfileSession, saveProfileDraft, swapProfileMove,
  PROFILE_DURATIONS, PROFILE_GROUPS,
} from './vital-profile-planner.js'

const base = { goal: 'basics', level: 'beginner', equipment: 'bodyweight', minutes: 20, days: [1, 3], avoid: [] }

describe('VITAL profile planner', () => {
  it('validates unanswered and out-of-range profiles', () => {
    for (const patch of [{ goal: '' }, { level: '' }, { equipment: '__proto__' }, { days: [] },
      { days: [7] }, { days: [1, 1] }, { days: [0, 1, 2, 3, 4, 5, 6, 7] }, { minutes: 22 }]) {
      expect(buildProfileDraft({ ...base, ...patch })).toBeNull()
    }
  })
  it('preserves exact weekdays, display order and four weeks', () => {
    const p = { ...base, days: [0, 2, 5, 6] }
    const result = buildProfileDraft(p, [0, 1, 2, 3, 4, 5, 6])
    expect(result.sessions.map(s => [s.day, s.kind])).toEqual([[0, 'upper'], [2, 'lower'], [5, 'upper'], [6, 'lower']])
    expect(result.weeks.map(w => w.rpe)).toEqual([6, 6, 7, 6])
    expect(result.weeks[3].deload).toBe(true)
    expect(buildProfileDraft(p, [0, 1, 2, 3, 4, 5, 6])).toEqual(result)
  })
  it('changes exercise selection, prescription and effort for actual answers', () => {
    const fast = buildProfileDraft(base)
    const gain = buildProfileDraft({ ...base, goal: 'muscle', level: 'intermediate', equipment: 'dumbbells', minutes: 45 })
    const strength = buildProfileDraft({ ...base, goal: 'strength', level: 'intermediate', equipment: 'gym', minutes: 45 })
    expect(fast.sessions[0].ex.find(x => x.group === 'push')).toMatchObject({ id: '3211', reps: 8, restSec: 60 })
    expect(gain.sessions[0].ex.find(x => x.group === 'push')).toMatchObject({ id: '3668', reps: 12, restSec: 75 })
    expect(strength.sessions[0].ex.find(x => x.group === 'push')).toMatchObject({ id: '0577', reps: 6, restSec: 120 })
    expect(gain.sessions[0].ex.length).toBeGreaterThan(fast.sessions[0].ex.length)
    expect(gain.weeks[2].rpe).toBeGreaterThan(fast.weeks[2].rpe)
  })
  it('stays in budget and never silently swaps in unavailable equipment across 1260 profiles', () => {
    let checked = 0
    for (const equipment of ['bodyweight','dumbbells','gym']) for (const goal of ['basics','strength','muscle','fitness','fat-loss'])
      for (const minutes of PROFILE_DURATIONS) for (const level of ['beginner','intermediate','advanced'])
        for (const days of [[1],[2,4],[1,3,5],[1,2,4,5],[1,2,3,4,5],[1,2,3,4,5,6],[0,1,2,3,4,5,6]]) {
          const draft = buildProfileDraft({ ...base, equipment, goal, minutes, level, days })
          expect(draft.sessions).toHaveLength(days.length)
          for (const s of draft.sessions) {
            expect(s.ex.length).toBeGreaterThan(0)
            expect(estimateProfileSession(s.ex)).toBeLessThanOrEqual(minutes)
            for (const m of s.ex) {
              expect(m.options).toContain(m.id)
              for (const id of m.options) {
                const e = EXIDX[id]
                expect(e?.id).toBe(id)
                if (equipment === 'bodyweight') {
                  expect(e.eq).toBe('body weight')
                  expect(e.n).not.toMatch(/bench|chair|table|stairs|(?:against|on) wall/i)
                }
                if (equipment === 'dumbbells') expect(['body weight','dumbbell']).toContain(e.eq)
              }
            }
          }
          checked++
        }
    expect(checked).toBe(1260)
  }, 30000)
  it('supports all selected weekdays, advanced PPL, and lower-volume light days', () => {
    for (const count of [5,6,7]) {
      const days = [1,2,3,4,5,6,0].slice(0,count)
      for (const level of ['beginner','intermediate','advanced']) {
        const p = {...base, level, goal:'muscle', equipment:'gym', minutes:60, days}
        const d = buildProfileDraft(p)
        expect(d.sessions.map(s => s.day)).toEqual(days)
        expect(d.sessions.every(s => s.ex.length && estimateProfileSession(s.ex) <= 60)).toBe(true)
        if (level === 'beginner' || count === 7 || count === 5) expect(d.sessions.some(s => s.kind === 'light')).toBe(true)
        for (const light of d.sessions.filter(s => s.kind === 'light')) {
          expect(light.ex.every(e => e.sets === 1 && EXIDX[e.id].eq === 'body weight')).toBe(true)
          expect(changeProfileSets(light,0,1,60)).toBe(light)
        }
        if (count >= 6 && level === 'advanced') {
          expect(d.sessions.slice(0,6).map(s => s.kind)).toEqual(['push','pull','legs','push','pull','legs'])
          expect(d.weeks[2].rpe).toBe(8)
        }
      }
    }
  })
  it('uses declared low sleep, demanding work or poor recovery for lighter prescriptions, not body size', () => {
    const p = {...base, goal:'strength', level:'advanced', equipment:'gym', minutes:60, days:[1,2,3,4,5,6,0]}
    const standard = buildProfileDraft(p)
    expect(buildProfileDraft({...p,age:'41',height:'179',weight:'82'})).toEqual(standard)
    for (const change of [{sleep:'short'},{workActivity:'physical'},{recovery:'low'}]) {
      const easy = buildProfileDraft({...p,...change})
      expect(easy.reduced).toBe(true)
      expect(easy.sessions.every(s => s.ex.every(e=>e.sets===1))).toBe(true)
      expect(easy.weeks[2].rpe).toBeLessThan(standard.weeks[2].rpe)
    }
  })
  it('honours exclusions for both original movements and alternatives', () => {
    const draft = buildProfileDraft({ ...base, days: [1, 2, 4, 5], avoid: ['push','core'] })
    expect(draft.split).toBe(false)
    for (const session of draft.sessions) expect(session.ex.map(x => x.group)).not.toEqual(expect.arrayContaining(['push']))
    for (const session of draft.sessions) expect(session.ex.map(x => x.group)).not.toContain('core')
    const empty = buildProfileDraft({ ...base, avoid: PROFILE_GROUPS })
    expect(saveProfileDraft({}, empty, 'Invalid', () => 'Day')).toBeNull()
  })
  it('allows only offered alternatives and preserves timed exercise semantics', () => {
    const core = buildProfileDraft(base).sessions[0].ex.find(x => x.group === 'core')
    expect(swapProfileMove(core, '0043')).toBe(core)
    const plank = swapProfileMove(core, '0463')
    expect(plank.sec).toBe(20)
    expect(plank.reps).toBeUndefined()
    expect(swapProfileMove(plank, '0276')).toMatchObject({ id: '0276', reps: 8 })
  })
  it('bounds manual sets and refuses an edit over budget', () => {
    const s = buildProfileDraft({ ...base, minutes: 30 }).sessions[0]
    expect(changeProfileSets(s, 0, 2, 30)).toBe(s)
    expect(changeProfileSets(s, 0, 1, estimateProfileSession(s.ex))).toBe(s)
    expect(changeProfileSets(s, 0, 1, 30).ex[0].sets).toBe(3)
  })
  it('saves without replacing a plan or history, starts explicitly, and restores the old schedule', () => {
    const s = { week: { 2: ['keep'] }, dayPlan: { '2026-12-23': { ids: ['keep'] } },
      workouts: [{ id: 'logged' }], routines: [{ id: 'keep', name: 'Prior routine', ex: [] }], programmes: {} }
    const prior = structuredClone(s)
    const draft = buildProfileDraft(base)
    draft.sessions[0].ex = draft.sessions[0].ex.map(x => x.group === 'core' ? swapProfileMove(x, '0463') : x)
    const p = saveProfileDraft(s, draft, '   My plan  ', (_, i) => 'Day ' + i, 123)
    expect(p).toMatchObject({ name: 'My plan', src: 'vital-personalized-v1' })
    expect(p).not.toHaveProperty('profile')
    expect(s.routines[0]).toEqual(prior.routines[0])
    expect(s.dayPlan).toEqual(prior.dayPlan)
    expect(s.workouts).toEqual(prior.workouts)
    expect(s.week).toEqual(prior.week)
    const plank = s.routines[1].ex.find(x => x.id === '0463')
    expect(modeOf(plank)).toBe('time')
    expect(plank).toMatchObject({ sec: 20, restSec: 60 })
    expect(startProgramme(s, p.id, '2026-12-21')).toBe(true)
    expect(programmeStatus(s, '2027-01-11').current.deload).toBe(true)
    expect(s.week).toEqual(p.days)
    endProgramme(s, '2027-01-11')
    expect(s.week).toEqual(prior.week)
    expect(s.workouts).toEqual(prior.workouts)
  })
})
