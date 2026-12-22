// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import VitalYou from './VitalYou.jsx'
import { todayISO } from '../lib/format.ts'

const fixture = vi.hoisted(() => ({state:{}, config:null, user:null}))
vi.mock('../store/useStore.js', () => ({ useStore: select => select({S:fixture.state, config:fixture.config, user:fixture.user}) }))
vi.mock('../components/RecoverySheet.jsx', () => ({ recoverySheet: vi.fn() }))
import { recoverySheet } from '../components/RecoverySheet.jsx'
vi.mock('../components/RoutineShare.jsx', () => ({ shareRoutineSheet: vi.fn() }))
vi.mock('../sheets.jsx', () => ({ importPlanFile: vi.fn() }))
import { shareRoutineSheet } from '../components/RoutineShare.jsx'
import { importPlanFile } from '../sheets.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let host, root
beforeEach(()=>{
  fixture.state={unit:'kg',workouts:[]}; fixture.config=null; fixture.user=null; localStorage.clear()
  host=document.createElement('div')
  document.body.appendChild(host)
  root=createRoot(host)
})
afterEach(()=>{act(()=>root.unmount());host.remove();vi.clearAllMocks()})
const mount = () => act(()=>root.render(<MemoryRouter><VitalYou /></MemoryRouter>))
const named = (sel,label) => [...host.querySelectorAll(sel)].find(el=>el.textContent===label)

describe('VITAL You hub',()=>{
  it('offers actual local sharing/import while hiding unavailable community actions',()=>{
    fixture.state.routines=[
      {id:'one',name:'Morning',ex:[{id:'0025'}]},
      {id:'empty',name:'Empty',ex:[]},
      {id:'two',name:'Evening',ex:[{id:'0047'}]},
    ]
    mount()
    const select=host.querySelector('#vital-share-routine')
    expect([...select.options].map(o=>o.value)).toEqual(['one','two'])
    act(()=>{select.value='two';select.dispatchEvent(new Event('change',{bubbles:true}))})
    act(()=>named('button','Share with a friend').click())
    expect(shareRoutineSheet).toHaveBeenCalledWith(fixture.state.routines[2])
    expect(host.querySelector('a[href="/community"]')).toBeNull()
    const file=new File(['{}'],'plan.json',{type:'application/json'})
    const pick=host.querySelector('input[type=file]')
    Object.defineProperty(pick,'files',{value:[file], configurable:true})
    act(()=>pick.dispatchEvent(new Event('change',{bubbles:true})))
    expect(importPlanFile).toHaveBeenCalledWith(file)
  })
  it('reveals the server community only to a signed-in supported profile',()=>{
    fixture.config={shared:{types:['plan']}}
    fixture.user={id:'u-1',name:'Synthetic User'}
    mount()
    expect(host.querySelector('a[href="/community"]')).not.toBeNull()
    expect(host.textContent).toContain('everyone on that server, not only to one friend')
  })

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
  it('navigates overview, exercise, measures and history without losing overview paths',()=>{
    mount()
    act(()=>named('button','Exercises').click())
    expect(host.textContent).toContain('Log your first exercise')
    act(()=>named('button','Measures').click())
    expect(host.textContent).toContain('Current weight')
    expect(host.textContent).toContain('Weigh-in')
    act(()=>named('button','History').click())
    expect(host.textContent).toContain('No workouts yet')
    act(()=>named('button','Overview').click())
    expect(host.textContent).toContain('Progress overview')
  })
  it('joins and leaves monthly goals locally, no guessed badges without logs',()=>{
    mount();act(()=>named('button','All challenges').click())
    const join=named('button','Join');expect(join).toBeTruthy();act(()=>join.click())
    expect(localStorage.getItem('vital_personal_hub_v1:guest')).toContain('workouts-4')
    act(()=>named('button','Joined challenges').click());expect(named('button','Leave challenge')).toBeTruthy()
    act(()=>named('button','Leave challenge').click());expect(host.textContent).toContain('No joined challenges yet')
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
