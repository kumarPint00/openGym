// @vitest-environment happy-dom
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest'
import VitalPhoneAISetup from './VitalPhoneAISetup.jsx'
const m=vi.hoisted(()=>({ status:vi.fn(),download:vi.fn(),models:vi.fn(),saveKey:vi.fn(),save:vi.fn(),done:vi.fn() }))
vi.mock('../lib/coach-phone-ai.js',()=>({ nanoStatus:m.status,downloadNano:m.download,phoneAdapter:{models:m.models} }))
vi.mock('../lib/coach-secrets.js',()=>({secureSet:m.saveKey}))
globalThis.IS_REACT_ACT_ENVIRONMENT=true
let host,root
const btn=title=>[...host.querySelectorAll('button')].find(x=>x.textContent.trim()===title)
const click=async title=>{expect(btn(title)).toBeTruthy();await act(async()=>{btn(title).click()})}
const mount=async()=>{await act(async()=>root.render(<VitalPhoneAISetup setCoachLocal={m.save} onDone={m.done}/>))}
const settle=async()=>{for(let i=0;i<12;i++)await act(async()=>{await Promise.resolve()})}
beforeEach(()=>{
 host=document.createElement('div');document.body.append(host);root=createRoot(host)
 m.status.mockReset().mockResolvedValue('available')
 m.download.mockReset().mockResolvedValue('downloading')
 m.models.mockReset().mockResolvedValue({ok:true,models:['qwen']})
 m.saveKey.mockReset().mockResolvedValue()
 m.save.mockReset().mockResolvedValue()
 m.done.mockReset()
})
afterEach(()=>{act(()=>root.unmount());host.remove()})
describe('phone-only AI setup',()=>{
 it('has no startup checks, download or cloud key; saves Nano only after explicit availability check',async()=>{
  await mount()
  expect(m.status).not.toHaveBeenCalled()
  expect(m.download).not.toHaveBeenCalled()
  expect(btn('Use Gemini Nano on this phone')).toBeFalsy()
  await click('Check Gemini Nano');await settle()
  expect(m.status).toHaveBeenCalledTimes(1)
  expect(btn('Use Gemini Nano on this phone')).toBeTruthy()
  await click('Use Gemini Nano on this phone');await settle()
  expect(m.save).toHaveBeenCalledWith({mode:'byok',provider:'vital-nano',model:'Gemini Nano',baseUrl:null,compat:null})
  expect(m.done).toHaveBeenCalledTimes(1)
  expect(m.download).not.toHaveBeenCalled()
  expect(m.saveKey).not.toHaveBeenCalled()
 })
 it('requires an explicit checkbox before starting a download',async()=>{
  m.status.mockResolvedValue('downloadable')
  await mount();await click('Check Gemini Nano');await settle()
  expect(btn('Download Android model').disabled).toBe(true)
  expect(m.download).not.toHaveBeenCalled()
  await act(()=>host.querySelector('input[type=checkbox]').click())
  await click('Download Android model');await settle()
  expect(m.download).toHaveBeenCalledExactlyOnceWith(true)
  expect(m.save).not.toHaveBeenCalled()
 })
 it('shows the local runner and offline fallback without offering unavailable Gemini Nano',async()=>{
  m.status.mockResolvedValue('unavailable')
  await mount();await click('Check Gemini Nano');await settle()
  expect(host.textContent).toContain('Gemini Nano is not available')
  expect(host.textContent).toContain('offline planner')
  expect(btn('Use Gemini Nano on this phone')).toBeFalsy()
  expect(btn('Download Android model')).toBeFalsy()
  expect(m.save).not.toHaveBeenCalled()
 })
})
