// @vitest-environment happy-dom
// Plan → Programmes (#159): the list, a starter added, a programme started and ended, the week sheet.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => {
  const state = { S: null, sheets: [], navs: [], confirm: null, toasts: [], params: {} }
  state.snapshot = () => ({
    S: state.S,
    update: mut => { const next = structuredClone(state.S); mut(next); state.S = next },
  })
  return state
})
vi.mock('../store/useStore.js', () => {
  const useStore = selector => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore }
})
vi.mock('../store/useUI.js', () => {
  const api = { openSheet: render => { mocks.sheets.push(render) }, toast: m => mocks.toasts.push(m) }
  const useUI = sel => (sel ? sel(api) : api)
  useUI.getState = () => api
  return { useUI }
})
vi.mock('react-router-dom', () => ({ useNavigate: () => to => mocks.navs.push(to), useParams: () => mocks.params }))
vi.mock('../sheets.jsx', () => ({ confirmSheet: o => { mocks.confirm = o }, exportProgrammeFile: vi.fn() }))

const { default: Programmes, ProgrammeEdit } = await import('./Programmes.jsx')

// A fixed clock (only Date is faked): Monday 00:30 local, the first minutes of a week, right after
// the EU clock change, where a UTC date would still say Sunday.
beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 9, 26, 0, 30)) })
afterAll(() => { vi.useRealTimers() })

let host, root
beforeEach(() => {
  mocks.S = {
    unit: 'kg', weekStart: 1, workouts: [], exWeights: {}, dayPlan: {}, programmes: {}, programme: null,
    week: { 1: ['r1'] }, routines: [{ id: 'r1', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 5, weight: 60 }] }],
  }
  mocks.sheets = []; mocks.navs = []; mocks.confirm = null; mocks.toasts = []; mocks.params = {}
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const render = el => act(() => root.render(el))
const button = text => [...host.querySelectorAll('button')].find(b => b.textContent.includes(text))
const click = el => act(() => el.click())

describe('the programme list', () => {
  it('adds a starter programme with its own routines and opens it', () => {
    render(<Programmes />)
    expect(host.textContent).toContain('No programmes yet.')
    click(host.querySelector('button[aria-label="Add Strength block, 4 weeks to my programmes"]'))
    const [p] = Object.values(mocks.S.programmes)
    expect(p).toMatchObject({ src: 'strength-4', name: 'Strength block, 4 weeks' })
    expect(p.weeks).toHaveLength(4)
    expect(mocks.S.routines).toHaveLength(4)
    expect(mocks.S.week).toEqual({ 1: ['r1'] })
    expect(mocks.navs.at(-1)).toBe('/plan/prog/' + p.id)
  })

  it('filters by goal, level and equipment, finds no matches, and clears filters', () => {
    render(<Programmes />)
    const filters = host.querySelectorAll('.vital-explore select')
    const choose = (filter, value) => act(() => {
      filter.value = value
      filter.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(host.querySelectorAll('.vital-explore-results > li')).toHaveLength(10)
    choose(filters[0], 'basics')
    choose(filters[1], 'beginner')
    choose(filters[2], 'bodyweight')
    expect(host.querySelectorAll('.vital-explore-results li')).toHaveLength(2)
    expect(host.querySelector('.vital-explore-results').textContent).toContain('At-home foundation')
    click([...host.querySelectorAll('.vital-explore-results > li')].find(el=>el.textContent.includes('At-home foundation')).querySelector('button[aria-label^="Add"]') || button('Add to my programmes'))
    const [programme] = Object.values(mocks.S.programmes)
    expect(programme.weeks).toHaveLength(4)
    expect(Object.keys(programme.days)).toHaveLength(3)
    expect(mocks.S.week).toEqual({ 1: ['r1'] })
    expect(mocks.S.programme).toBeNull()
    choose(filters[2], 'dumbbells')
    expect(host.textContent).toContain('No programmes match these filters.')
    click(button('Clear filters'))
    expect(host.querySelectorAll('.vital-explore-results > li')).toHaveLength(10)
  })

  it('previews the specific days, exercises and weeks without mutating the plan', () => {
    render(<Programmes />)
    const before = structuredClone(mocks.S)
    click(host.querySelector('[aria-label="Preview At-home foundation"]'))
    const preview = host.querySelector('.vital-preview')
    expect(preview.textContent).toContain('Bodyweight A')
    expect(preview.textContent).toMatch(/front plank/i)
    expect(preview.textContent).toContain('3 × 40 s')
    expect(preview.querySelectorAll('.vital-preview-week button')).toHaveLength(3)
    expect(preview.querySelectorAll('.vital-preview-week .rest')).toHaveLength(4)
    click(preview.querySelector('[aria-label="Wednesday, training"]'))
    expect(preview.textContent).toContain('Bodyweight B')
    expect(preview.textContent).toMatch(/side plank/i)
    expect(preview.querySelectorAll('.vital-preview-progression li')).toHaveLength(4)
    expect(mocks.S).toEqual(before)
    expect(mocks.navs).toEqual([])
  })

  it('makes a new one from the plan you have', () => {
    render(<Programmes />)
    click(button('New programme'))
    const [p] = Object.values(mocks.S.programmes)
    expect(p.days).toEqual({ 1: ['r1'] })
    expect(p.weeks).toHaveLength(4)
  })
})

describe('a programme', () => {
  const seed = () => {
    mocks.S.routines.push({ id: 'r2', name: 'Legs', ex: [] })
    mocks.S.programmes = { P: { id: 'P', name: 'Block', at: 1, days: { 3: ['r2'] }, weeks: [{ rpe: 7 }, {}] } }
    mocks.params = { id: 'P' }
  }

  it('previews, protects dated sessions, schedules, and cancels from the saved programme', () => {
    seed()
    mocks.S.dayPlan['2026-10-28'] = 'r1'
    render(<ProgrammeEdit />)
    click(button('Choose a future start date'))
    const picker = host.querySelector('input[type=date]')
    act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(picker, '2026-10-27'); picker.dispatchEvent(new Event('input', { bubbles: true })) })
    expect(host.textContent).toContain('2026-10-28: Legs')
    expect(button('Confirm scheduled start').disabled).toBe(true)
    delete mocks.S.dayPlan['2026-10-28']
    render(<ProgrammeEdit />)
    click(button('Confirm scheduled start'))
    expect(mocks.S.programmes.P.plannedStart.on).toBe('2026-10-27')
    expect(mocks.S.programme).toBeNull()
    expect(mocks.S.week).toEqual({ 1: ['r1'] })
    render(<ProgrammeEdit />)
    click(button('Cancel scheduled start'))
    expect(mocks.S.programmes.P.plannedStart).toBeUndefined()
  })

  it('starts after a confirm, shows where it stands, and ends with the plan back', () => {
    seed()
    render(<ProgrammeEdit />)
    expect(host.textContent).toContain('We Legs')
    click(button('Start programme'))
    act(() => mocks.confirm.onConfirm())
    expect(mocks.S.week).toEqual({ 3: ['r2'] })
    render(<ProgrammeEdit />)
    expect(host.textContent).toContain('Week 1 of 2')
    click(button('End programme'))
    act(() => mocks.confirm.onConfirm())
    expect(mocks.S.week).toEqual({ 1: ['r1'] })
    expect(mocks.S.programme).toBeNull()
  })

  it('changes its length with the stepper', () => {
    seed()
    render(<ProgrammeEdit />)
    click(host.querySelector('.prog-weeks button[aria-label="Increase Weeks"]'))
    expect(mocks.S.programmes.P.weeks).toEqual([{ rpe: 7 }, {}, {}])
  })

  it('the week sheet sets a deload and an RPE', () => {
    seed()
    mocks.S.programmes.P.days = { 1: ['r1'] }
    render(<ProgrammeEdit />)
    click([...host.querySelectorAll('.lrow.tap')].find(r => r.textContent.startsWith('Week 2')))
    const sheet = mocks.sheets.at(-1)
    const close = vi.fn()
    render(sheet(close))
    click(host.querySelector('[role="switch"]'))
    expect(mocks.S.programmes.P.weeks[1]).toEqual({ deload: true })
    render(sheet(close))
    click(button('RPE 8.5'))
    expect(mocks.S.programmes.P.weeks[1]).toEqual({ deload: true, rpe: 8.5 })
    // The lift of its routine is there to get a %1RM.
    expect(host.querySelector('.prog-pct input')).not.toBeNull()
    render(sheet(close))
    click(button('Same as last week, a bit heavier'))
    expect(mocks.S.programmes.P.weeks[1]).toEqual({ rpe: 7 })
  })

  it('syncs the %1RM input when stepping from last week and keeps the target on blur', () => {
    mocks.S.programmes = { P: { id: 'P', name: 'Block', at: 1, days: { 1: ['r1'] }, weeks: [{ t: { '0025': { pct: 75 } } }, {}] } }
    mocks.params = { id: 'P' }
    render(<ProgrammeEdit />)
    click([...host.querySelectorAll('.lrow.tap')].find(r => r.textContent.startsWith('Week 2')))
    const sheet = mocks.sheets.at(-1)
    const close = vi.fn()
    render(sheet(close))
    const input = host.querySelector('.prog-pct input')
    expect(input.value).toBe('')
    click(button('Same as last week, a bit heavier'))
    render(sheet(close))
    expect(mocks.S.programmes.P.weeks[1].t['0025'].pct).toBe(77.5)
    expect(input.value).toBe('77.5')
    act(() => input.focus())
    act(() => input.blur())
    render(sheet(close))
    expect(mocks.S.programmes.P.weeks[1].t['0025'].pct).toBe(77.5)
    expect(input.value).toBe('77.5')
  })

  it('the week sheet %1RM preview follows a routine slot dbLoad override', () => {
    const DB_BENCH = '0289'
    mocks.S.dbLoad = { [DB_BENCH]: { mode: 'each', _ts: 1 } }
    mocks.S.workouts = [{
      d: '2026-10-01',
      entries: [{ id: DB_BENCH, target: { sets: 3, reps: 10, mode: 'reps', dbLoad: 'each' }, sets: [{ w: 20, r: 10, done: true }] }],
    }]
    mocks.S.routines = [{ id: 'r1', name: 'Push', ex: [{ id: DB_BENCH, sets: 3, reps: 10, weight: 40, dbLoad: 'total' }] }]
    mocks.S.programmes = { P: { id: 'P', name: 'Block', at: 1, days: { 1: ['r1'] }, weeks: [{ t: { [DB_BENCH]: { pct: 80 } } }] } }
    mocks.params = { id: 'P' }
    render(<ProgrammeEdit />)
    click([...host.querySelectorAll('.lrow.tap')].find(r => r.textContent.startsWith('Week 1')))
    const sheet = mocks.sheets.at(-1)
    render(sheet(vi.fn()))
    expect(host.textContent).toContain('about 42.5 kg')
  })

  it('delete asks first, and ends it when running', () => {
    seed()
    mocks.S.programme = { id: 'P', startedOn: '2026-10-19', cycle: 1, bump: 0, saved: { week: { 1: ['r1'] }, scheduleMode: null, rotation: null, pass: false } }
    render(<ProgrammeEdit />)
    click(button('Delete programme'))
    act(() => mocks.confirm.onConfirm())
    expect(mocks.S.programmes).toEqual({})
    expect(mocks.S.programme).toBeNull()
    expect(mocks.S.week).toEqual({ 1: ['r1'] })
  })
})
