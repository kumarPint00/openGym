// @vitest-environment happy-dom
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest'
globalThis.IS_REACT_ACT_ENVIRONMENT=true
const h=vi.hoisted(()=>({file:{},status:{},calls:[],listeners:new Set()}))
vi.mock('../lib/mobile.js',()=>({MOBILE:true}))
vi.mock('../store/useStore.js',()=>({useStore:{getState:()=>({S:{}})}}))
vi.mock('../lib/modules.js',()=>({isOn:()=>true}))
vi.mock('../lib/i18n.js',()=>({t:s=>s}))
vi.mock('../lib/health-sync.js',()=>({
  healthStatus:async()=>h.status,
  loadHealth:async()=>h.file,
  onHealthChange:cb=>{h.listeners.add(cb);return()=>h.listeners.delete(cb)},
  openHealthConnect:async()=>{h.calls.push('settings')},
  setSamsungReads:async r=>{h.calls.push(r);h.file={...h.file,samsungReads:r,...(!r.length?{samsung:{}}:{})};h.listeners.forEach(cb=>cb(h.file));return{ok:true}},
  refreshSamsung:async()=>{h.calls.push('refresh');h.listeners.forEach(cb=>cb(h.file))}
}))
vi.mock('@capacitor/app',()=>({App:{addListener:async()=>({remove(){}})}}))
vi.mock('react-router-dom',()=>({Link:({to,children,...props})=><a href={to} {...props}>{children}</a>}))
import {SamsungHealthSettings,SamsungHealthDashboard} from './SamsungHealth.jsx'
const today='2026-12-22'
let root,host
beforeEach(()=>{
  h.file={};h.calls=[];h.status={platform:'android',status:'available',available:['steps','sleep','nutrition'],read:{}}
  host=document.createElement('div');document.body.appendChild(host);root=createRoot(host)
})
afterEach(async()=>{await act(async()=>root.unmount());host.remove()})
const render=async x=>act(async()=>root.render(x))
const click=async text=>act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()===text).click())
describe('Samsung Health Android entry points',()=>{
  it('only requests selected permitted categories and lets user disconnect',async()=>{
    await render(<SamsungHealthSettings/>)
    expect(host.textContent).toContain('Galaxy Fit3 / Samsung Health')
    expect(host.querySelectorAll('input[type=checkbox]')).toHaveLength(3)
    await act(async()=>[...host.querySelectorAll('label')].find(l=>l.textContent.includes('Food calories')).querySelector('input').click())
    await click('Connect Samsung Health')
    expect(h.calls[0]).toEqual(['steps','sleep'])
    await click('Disconnect and clear local data')
    expect(h.calls[1]).toEqual([])
    expect(host.textContent).toContain('local Samsung Health cache cleared')
  })
  it('shows actual source, allowed recorded metrics, period trends, and removes revoked cached values',async()=>{
    h.file={samsungReads:['steps','sleep','nutrition'],samsung:{schema:2,origin:'com.sec.android.app.shealth',at:Date.now(),states:{steps:'ok',sleep:'ok',nutrition:'ok'},days:{[today]:{steps:9000,sleepMin:420,kcal:1700}}}}
    h.status.read={steps:true,sleep:true,nutrition:false}
    await render(<SamsungHealthDashboard S={{}} today={today}/>)
    expect(host.textContent).toContain('Samsung Health via Health Connect')
    expect(host.textContent).toContain('9,000')
    expect(host.textContent).toContain('420')
    expect(host.textContent).not.toContain('1,700')
    expect(host.textContent).toContain('permission was denied')
    await click('30 days')
    expect(host.querySelector('button[aria-pressed=true]').textContent).toContain('30')
    h.status.read.steps=false
    await act(async()=>h.listeners.forEach(cb=>cb(h.file)))
    expect(host.textContent).not.toContain('9,000')
    expect(host.textContent).toContain('420')
  })
  it('does not offer Android connection on iPhone',async()=>{
    h.status={platform:'ios',status:'available'}
    await render(<><SamsungHealthSettings/><SamsungHealthDashboard S={{}} today={today}/></>)
    expect(host.textContent).toBe('')
  })
})
