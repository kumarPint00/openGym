// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { useStore } from '../store/useStore.js'
import { workoutDetailSheet } from '../sheets.jsx'
import { startPickerSheet } from '../components/StartSheets.jsx'
import { todayISO } from '../lib/format.ts'
import Home from './Home.jsx'

const nav = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', () => ({ useNavigate: () => nav }))
vi.mock('../sheets.jsx', () => ({ starterPlanSheet: vi.fn(), bwSheet: vi.fn(), goalSheet: vi.fn(), dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(), startFlow: vi.fn(), bwDeltaColor: () => '', weighInsSheet: vi.fn(), workoutDetailSheet: vi.fn() }))
vi.mock('../components/StartSheets.jsx', () => ({ startPickerSheet: vi.fn(), startOrPreview: vi.fn() }))

const now = Date.now(), today = todayISO()
const sample = (id, name, end) => ({ id, name, d: today, start: end - 60000, end,
  entries: [{ id: '0025', sets: [{ w: 25, r: 8, done: true }, { w: 25, r: 8, done: false }] }] })
const first = sample('first', 'Morning press', now - 120000), second = sample('second', 'Evening pull', now)
let host, root, original
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.clearAllMocks()
  original = useStore.getState()
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount()); host.remove()
  useStore.setState({ S: original.S, user: original.user, config: original.config, tourSandbox: original.tourSandbox })
})
const render = (extra = {}, setup = {}) => {
  useStore.setState(s => ({ S: {...s.S, workouts: [], routines: [], active: null, week: {}, dayPlan: {}, modules: undefined, unit: 'kg', ...extra},
    user: null, config: null, tourSandbox: false, ...setup }))
  act(() => root.render(<Home />))
  return host.querySelector('.vital-home-activity')
}
const click = el => act(() => el.click())
describe('VITAL personal activity on Home', () => {
  it('renders truthful recent history, first milestone, logged work units, without changing the workout records', () => {
    const records = [second, first]
    const card = render({ workouts: records })
    const entries = [...card.querySelectorAll('.vital-home-workout')]
    expect(entries).toHaveLength(2)
    expect(entries[0].textContent).toContain('Evening pull')
    expect(entries[1].textContent).toContain('Morning press')
    expect(entries[1].textContent).toContain('1 workout total')
    expect(entries[0].querySelector('.vital-home-milestone')).toBeNull()
    expect(entries[0].textContent).toContain('200 kg')
    expect(entries[0].textContent).toContain('1 set')
    expect(useStore.getState().S.workouts).toEqual(records)
    click(entries[0].querySelector('button'))
    expect(workoutDetailSheet).toHaveBeenCalledWith(second)
  })
  it('offers an explicit start picker for an empty account, with no fake activities or partners', () => {
    const card = render()
    expect(card.querySelector('.vital-home-empty')).toBeTruthy()
    expect(card.querySelector('.vital-home-workout')).toBeNull()
    expect(card.querySelector('.vital-home-connections')).toBeNull()
    click(card.querySelector('.vital-home-start'))
    expect(startPickerSheet).toHaveBeenCalledTimes(1)
    expect(useStore.getState().S.active).toBeNull()
  })
  it('resumes a running workout and never opens the start picker', () => {
    const card = render({ active: { id: 'a1', name: 'Live', start: now, entries: [] } })
    expect(card.querySelector('.vital-home-start').textContent).toContain('Resume workout')
    click(card.querySelector('.vital-home-start'))
    expect(nav).toHaveBeenCalledWith('/workout')
    expect(startPickerSheet).not.toHaveBeenCalled()
  })
  it('surfaces private discovery only if enabled, with motivation and community opt-outs honored', () => {
    const setup = { user: { id: 'u1', name: 'Test person' }, config: { vital_social: true, vital_accountability: true } }
    const card = render({ workouts: [first], modules: { motivation: false } }, setup)
    expect(card.querySelector('.vital-home-milestone')).toBeNull()
    expect(card.querySelector('.vital-home-connections').textContent).toContain('Social community')
    click([...card.querySelectorAll('.vital-home-connections button')].find(b => b.textContent.includes('Accountability partners')))
    expect(nav).toHaveBeenCalledWith('/accountability')
    expect(render({ modules: { community: false } }, setup).querySelector('.vital-home-connections')).toBeNull()
    expect(render({}, { ...setup, user: { id: 'g', guest: true } }).querySelector('.vital-home-connections')).toBeNull()
  })
})
