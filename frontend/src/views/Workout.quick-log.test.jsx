// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Workout from './Workout.jsx'
import { DEF, useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { withExUnit, shownWeight } from '../lib/ex-unit.js'
vi.mock('../lib/sound.js',()=>({prepareAudio:vi.fn(),beep:vi.fn(),vibrate:vi.fn(),alertBuzz:vi.fn(),unlock:vi.fn(),restOver:vi.fn()}))
vi.mock('../lib/api.js',()=>({api:vi.fn(()=>Promise.resolve({}))}))
globalThis.IS_REACT_ACT_ENVIRONMENT=true
let root,host,sheetRoot,sheetHost
const rows=()=>useStore.getState().S.active.entries[0].sets
const clone=x=>JSON.parse(JSON.stringify(x))
function mount(view='list') {
  const S=clone(DEF);Object.assign(S,{unit:'kg',workoutView:view,restSec:45})
  S.workouts=[{id:'history',d:'2026-12-01',entries:[{id:'0025',target:{mode:'reps',sets:3,reps:8},sets:[{w:60,r:8,done:true},{w:60,r:8,done:true}]}]}]
  S.active={id:'keypad',d:'2026-12-22',start:Date.now(),routineId:null,name:'QA session',cur:0,workoutView:view,entries:[{id:'0025',target:{mode:'reps',sets:3,reps:8},sets:[{w:60,r:8,done:false},{w:60,r:8,done:false}]}]}
  useStore.setState({S,user:null});host=document.createElement('div');document.body.appendChild(host);root=createRoot(host)
  act(()=>root.render(<MemoryRouter><Workout/></MemoryRouter>))
}
const open=()=>{
  act(()=>host.querySelector('[data-quick-log-opener]').click())
  const sheet=useUI.getState().sheets.at(-1)
  expect(sheet).toBeTruthy()
  sheetHost=document.createElement('div');document.body.appendChild(sheetHost);sheetRoot=createRoot(sheetHost)
  act(()=>sheetRoot.render(sheet.render(()=>useUI.getState().closeSheet(sheet.id))))
}
const key=k=>act(()=>sheetHost.querySelector('[data-quick-key="'+k+'"]').click())
const click=label=>act(()=>Array.from(sheetHost.querySelectorAll('button')).find(x=>x.textContent.trim()===label).click())
beforeEach(()=>useUI.setState({sheets:[],toastMsg:'',timer:null,work:null,countIn:null}))
afterEach(()=>{if(sheetRoot)act(()=>sheetRoot.unmount());sheetHost?.remove();sheetRoot=sheetHost=null;if(root)act(()=>root.unmount());host?.remove();root=host=null;useUI.getState().stopRest()})
describe('active workout quick log',()=>{
  for(const view of ['cards','list','compact','focus']) it('reviews and logs exactly one '+view+' set using the existing flow',()=>{
    mount(view);open()
    expect(sheetHost.textContent).toContain('60 kg × 8')
    expect(host.querySelector('[data-session-sets]').textContent).toBe('0/2')
    const before=clone(rows());key('6');key('2');key('.');key('5');click('Next');key('1');key('0')
    expect(rows()).toEqual(before)
    click('Log set')
    expect(rows()[0]).toMatchObject({w:62.5,r:10,done:true})
    expect(rows()[1].done).toBe(false)
    expect(rows()[1].r).toBe(8)
    expect(host.querySelector('[data-session-sets]').textContent).toBe('1/2')
    expect(host.querySelector('[data-session-volume]').textContent).toBe('625 kg')
    expect(useUI.getState().timer.endsAt).toBeGreaterThan(Date.now())
  })
  it('Done saves fields without completing the set (and zeroes stay valid)',()=>{
    mount();open();key('6');key('0');click('Next');key('9');click('Done')
    expect(rows()[0]).toMatchObject({w:60,r:9,done:false})
    expect(useUI.getState().timer).toBeNull()
  })
  it('logs cardio distance in the existing units, recomputing speed atomically',()=>{
    mount();act(()=>useStore.getState().update(s=>{
      s.cardioBy={'2138':'distance'}
      s.active.entries=[{id:'2138',target:{mode:'cardio',min:30,speed:8,sets:1},sets:[{min:30,speed:8,done:false}]}]
    }))
    open();key('2');key('5');click('Next');key('5');click('Log set')
    expect(rows()[0]).toMatchObject({min:25,km:5,speed:12,done:true})
  })
  it('logs a manually timed hold using the established seconds and load fields',()=>{
    mount();act(()=>useStore.getState().update(s=>{
      s.active.entries=[{id:'qa-hold',target:{mode:'time',sec:30,weight:0,sets:1},sets:[{sec:30,w:0,done:false}]}]
    }))
    open();key('4');key('5');click('Next');key('0');click('Log set')
    expect(rows()[0]).toMatchObject({sec:45,w:0,done:true})
  })
  it('stores a pinned lb exercise in the profile kg unit without changing another row’s reps',()=>{
    mount();act(()=>useStore.getState().update(s=>{ s.exUnit=withExUnit({},'0025','lb',1) }))
    open();expect(sheetHost.textContent).toContain('Weight (lb)')
    key('1');key('4');key('0');click('Next');key('8');click('Done')
    const state=useStore.getState().S
    expect(shownWeight(state,'0025',rows()[0].w)).toBe(140)
    expect(rows()[0].done).toBe(false)
    expect(rows()[1].r).toBe(8)
  })
  it('fails closed if the session changed while the keypad was open',()=>{
    mount();open();key('7');key('0');click('Next');key('9')
    act(()=>useStore.getState().update(s=>{s.active.entries[0].sets[0].done=true}))
    const before=clone(rows());click('Log set')
    expect(rows()).toEqual(before)
    expect(sheetHost.textContent).toContain('Workout changed.')
  })
})
