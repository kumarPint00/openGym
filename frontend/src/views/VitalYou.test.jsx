// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import VitalYou from './VitalYou.jsx'
import { todayISO } from '../lib/format.ts'

const fixture = vi.hoisted(() => ({state:{}}))
vi.mock('../store/useStore.js', () => ({ useStore: select => select({S:fixture.state}) }))
vi.mock('../components/RecoverySheet.jsx', () => ({ recoverySheet: vi.fn() }))
import { recoverySheet } from '../components/RecoverySheet.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let host, root
beforeEach(()=>{
  fixture.state={unit:'kg',workouts:[]}
  host=document.createElement('div')
  document.body.appendChild(host)
  root=createRoot(host)
})
afterEach(()=>{act(()=>root.unmount());host.remove();vi.clearAllMocks()})
const mount = () => act(()=>root.render(<MemoryRouter><VitalYou /></MemoryRouter>))
const named = (sel,label) => [...host.querySelectorAll(sel)].find(el=>el.textContent===label)

describe('VITAL You hub',()=>{
  it('switches periods and retains links to existing features',()=>{
    fixture.state.workouts=[{d:todayISO(),vol:250,start:1,end:1800001}]
    mount()
    expect(host.textContent).toContain('250 kg')
    expect(host.textContent).toContain('30 min')
    expect(named('button','7 days').getAttribute('aria-pressed')).toBe('true')
    act(()=>named('button','28 days').click())
    expect(named('button','28 days').getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('a[href="/history"]')).not.toBeNull()
    expect(host.querySelector('a[href="/stats?section=lifts"]')).not.toBeNull()
    expect(host.querySelector('a[href="/measurements"]')).not.toBeNull()
    act(()=>named('button','Log recovery').click())
    expect(recoverySheet).toHaveBeenCalledOnce()
  })
  it('honours disabled Body and Health modules without hiding history',()=>{
    fixture.state.modules={body:false,health:false}
    mount()
    expect(host.textContent).toContain('No workouts logged in the last 7 days.')
    expect(host.querySelector('a[href="/measurements"]')).toBeNull()
    expect(named('button','Log recovery')).toBeUndefined()
    expect(host.querySelector('a[href="/history"]')).not.toBeNull()
  })
})
