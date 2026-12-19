// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import VitalOverview from './VitalOverview.jsx'

let host, root
beforeEach(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true; host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })
const render = (props = {}) => act(() => root.render(<VitalOverview title="Today" date="Saturday" weekLabel="This week" workoutsLabel="Workouts" done={2} planned={4} planLabel="Plan" onPlan={() => {}} settingsLabel="Settings" onSettings={() => {}} {...props} />))
describe('VITAL overview', () => {
  it('reads completed and planned workouts and exposes accessible progress', () => {
    render(); expect(host.querySelector('h1').textContent).toBe('Today'); const p = host.querySelector('progress'); expect(p.value).toBe(2); expect(p.max).toBe(4); expect(p.getAttribute('aria-label')).toBe('This week: Workouts')
  })
  it('does not fabricate a target when no plan exists', () => { render({ done: 3, planned: 0 }); expect(host.querySelector('progress')).toBeNull(); expect(host.querySelector('.vital-week-number').textContent).toBe('3') })
  it('caps the progress bar, while preserving actual extra completions', () => { render({ done: 5, planned: 4 }); expect(host.querySelector('progress').value).toBe(4); expect(host.querySelector('.vital-week-number').textContent).toBe('5 / 4') })
  it('keeps plan and settings controls wired, and the existing tour anchor', () => { const onPlan = vi.fn(), onSettings = vi.fn(); render({ onPlan, onSettings, trouble: true }); act(() => host.querySelector('.vital-plan-action').click()); act(() => host.querySelector('[data-tour=settings-gear]').click()); expect(onPlan).toHaveBeenCalledOnce(); expect(onSettings).toHaveBeenCalledOnce(); expect(host.querySelector('.tab-dot')).not.toBeNull() })
})
