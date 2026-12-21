// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import VitalPrivateCoaching from './VitalPrivateCoaching.jsx'

const fixture=vi.hoisted(()=>({state:{},offline:false}))
vi.mock('../lib/use-offline-build.js',()=>({useOfflineBuild:()=>fixture.offline}))
vi.mock('../store/useStore.js',()=>({useStore: select=>select(fixture.state)}))
globalThis.IS_REACT_ACT_ENVIRONMENT=true
let host,root
beforeEach(()=>{
  fixture.offline=false
  host=document.createElement('div')
  document.body.appendChild(host)
  root=createRoot(host)
})
afterEach(()=>{act(()=>root.unmount());host.remove()})
const render = state=>{fixture.state=state;act(()=>root.render(<MemoryRouter><VitalPrivateCoaching /></MemoryRouter>))}
const link = path=>host.querySelector('a[href="'+path+'"]')

describe('VITAL private coaching entry',()=>{
  it('explains how to set it up, without dangling gated actions for a guest or disabled trainer service',()=>{
    render({user:null,config:{trainers:{on:true,roles:{trainer:true}}}})
    expect(host.textContent).toContain('TRAINERS=on')
    expect(link('/settings/trainer')).toBeNull()
    expect(link('/trainer')).toBeNull()
    render({user:{id:'m'},config:{trainers:{on:false,roles:{trainer:true}}}})
    expect(link('/settings/trainer')).toBeNull()
    expect(link('/trainer')).toBeNull()
  })
  it('does not offer network-only coaching in the offline APK even with cached account config',()=>{
    fixture.offline=true
    render({user:{id:'m'},config:{trainers:{on:true,roles:{trainer:true}}}})
    expect(link('/settings/trainer')).toBeNull()
    expect(link('/trainer')).toBeNull()
  })
  it('offers invite/review for authenticated members and shows the dashboard only for authorised roles',()=>{
    render({user:{id:'m'},config:{trainers:{on:true,roles:{trainer:false,lead:false}}}})
    expect(link('/settings/trainer')).not.toBeNull()
    expect(link('/trainer')).toBeNull()
    render({user:{id:'m'},config:{trainers:{on:true,roles:{trainer:true}}}})
    expect(link('/trainer')).not.toBeNull()
  })
})
