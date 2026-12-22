// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Workout, { _resetHintQuiet } from './Workout.jsx'
import { DEF, useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { voiceCapability, voiceRecognize, cancelVoice, voiceLanguageStatus, voiceMicrophoneStatus, speakVoiceReview } from '../lib/vital-voice-native.js'

vi.mock('../lib/sound.js', () => ({ prepareAudio: vi.fn(), beep: vi.fn(), chime: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({})), beacon: vi.fn(), appBase: () => '/' }))
vi.mock('../lib/vital-voice-native.js', () => ({voiceCapability:vi.fn(),voiceRecognize:vi.fn(),cancelVoice:vi.fn(),voiceLanguageStatus:vi.fn(),voiceMicrophoneStatus:vi.fn(),speakVoiceReview:vi.fn()}))
globalThis.IS_REACT_ACT_ENVIRONMENT = true
let container, root, sheetContainer, sheetRoot
const row = () => useStore.getState().S.active.entries[0].sets[0]
const button = (scope,text) => [...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===text)
const click = async (scope,text) => { const b=button(scope,text); expect(b).toBeTruthy(); await act(async()=>b.click()) }
async function open() {
  await click(container,'Log set by command')
  const sheet=useUI.getState().sheets.at(-1); expect(sheet).toBeTruthy()
  await act(async()=>sheetRoot.render(<React.Fragment key={sheet.id}>{sheet.render(()=>useUI.getState().closeSheet(sheet.id))}</React.Fragment>))
}
async function type(command) {
  const input=sheetContainer.querySelector('input[type=text]')
  await act(async()=>{ Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,command); input.dispatchEvent(new Event('input',{bubbles:true})); input.dispatchEvent(new Event('change',{bubbles:true})) })
  await click(sheetContainer,'Review command')
}
beforeEach(async () => {
  _resetHintQuiet(); vi.useFakeTimers(); vi.clearAllMocks()
  localStorage.clear(); useUI.getState().stopRest()
  useUI.setState({sheets:[],toastMsg:'',timer:null,work:null,swipeHint:null})
  const S=JSON.parse(JSON.stringify(DEF)); S.unit='kg'; S.hints={swipeSets:true}; S.restSec=90
  S.active={id:'w-voice',d:'2026-12-22',start:Date.now(),name:'Voice test',cur:0,
    entries:[{id:'0025',target:{sets:2,reps:8,weight:60},sets:[{w:60,r:8,done:false},{w:60,r:8,done:false}]}]}
  useStore.setState({S,user:null}); voiceCapability.mockResolvedValue(false); voiceLanguageStatus.mockResolvedValue('installed'); voiceMicrophoneStatus.mockResolvedValue('prompt'); speakVoiceReview.mockResolvedValue(true)
  container=document.createElement('div'); document.body.appendChild(container); root=createRoot(container)
  sheetContainer=document.createElement('div'); document.body.appendChild(sheetContainer); sheetRoot=createRoot(sheetContainer)
  await act(async()=>root.render(<MemoryRouter><Workout /></MemoryRouter>))
})
afterEach(async()=>{
  await act(async()=>{sheetRoot.unmount(); root.unmount()}); container.remove(); sheetContainer.remove()
  useUI.getState().stopRest(); vi.clearAllTimers(); vi.useRealTimers()
})
describe('workout command entry from actual workout view',()=>{
  it('makes unsupported speech explicit, previews typed command, then confirms just that set and starts normal rest',async()=>{
    await open(); expect(sheetContainer.textContent).toContain('not available here')
    expect(button(sheetContainer,'Listen for set command')).toBeUndefined()
    await type('log 62.5 kg 7 reps RIR 2'); expect(row().done).toBe(false)
    expect(sheetContainer.textContent).toContain('62.5 kg × 7')
    await click(sheetContainer,'Confirm and log set')
    expect(row()).toMatchObject({w:62.5,r:7,rir:2,done:true})
    expect(useStore.getState().S.active.entries[0].sets[1]).toMatchObject({w:60,r:8,done:false})
    expect(useUI.getState().timer).toBeTruthy()
    // A duplicate event on the old sheet must not undo or advance the logged set.
    await click(sheetContainer,'Confirm and log set'); expect(row().done).toBe(true)
  })
  it('undo restores the exact row and stops rest after an immediate command',async()=>{
    await open(); await type('62.5 kg 7 reps'); await click(sheetContainer,'Confirm and log set')
    expect(row().done).toBe(true)
    const undo=useUI.getState().toastAction
    expect(undo?.label).toBe('Undo')
    await act(async()=>undo.run())
    expect(row()).toMatchObject({w:60,r:8,done:false})
    expect(useUI.getState().timer).toBeNull()
  })
  it('undo refuses to overwrite a newer workout edit',async()=>{
    await open(); await type('62.5 kg 7 reps'); await click(sheetContainer,'Confirm and log set')
    const undo=useUI.getState().toastAction
    expect(undo?.label).toBe('Undo')
    await act(async()=>useStore.getState().update(s=>{s.active.entries[0].sets[1].r=9}))
    await act(async()=>undo.run())
    expect(row().done).toBe(true)
    expect(useStore.getState().S.active.entries[0].sets[1].r).toBe(9)
  })
  it('refuses a stale proposal after a workout edit',async()=>{
    await open(); await type('62.5 kg 7 reps')
    act(()=>useStore.getState().update(s=>{s.active.entries[0].sets[0].r=9}))
    await click(sheetContainer,'Confirm and log set')
    expect(row()).toMatchObject({w:60,r:9,done:false})
    expect(sheetContainer.textContent).toContain('set changed')
  })
  it('voice draft requires separate spoken confirmation, not a recognition result alone',async()=>{
    voiceCapability.mockResolvedValue(true); voiceRecognize.mockResolvedValueOnce(['55 kg 10 reps RPE 8']).mockResolvedValueOnce(['confirm'])
    await open(); await click(sheetContainer,'Listen for set command')
    expect(row().done).toBe(false); expect(sheetContainer.textContent).toContain('55 kg × 10')
    await click(sheetContainer,'Listen for “confirm” or “cancel”')
    expect(row()).toMatchObject({w:55,r:10,rpe:8,done:true})
  })
  it('opt-in hands-free flow opens just a second capture and logs only after spoken confirmation',async()=>{
    voiceCapability.mockResolvedValue(true); voiceRecognize.mockResolvedValueOnce(['55 kg 10 reps RPE 8']).mockResolvedValueOnce(['confirm'])
    await open(); await click(sheetContainer,'Hands-free: speak set, then confirm aloud')
    expect(row().done).toBe(false)
    expect(voiceRecognize).toHaveBeenCalledTimes(1)
    await act(async()=>vi.advanceTimersByTimeAsync(2000))
    expect(voiceRecognize).toHaveBeenCalledTimes(2)
    expect(row()).toMatchObject({w:55,r:10,rpe:8,done:true})
  })
  it('does not reopen the microphone for a blind confirmation when the offline TTS review fails',async()=>{
    voiceCapability.mockResolvedValue(true); speakVoiceReview.mockResolvedValue(false)
    voiceRecognize.mockResolvedValueOnce(['55 kg 10 reps'])
    await open(); await click(sheetContainer,'Hands-free: speak set, then confirm aloud')
    await act(async()=>vi.advanceTimersByTimeAsync(2000))
    expect(voiceRecognize).toHaveBeenCalledTimes(1)
    expect(sheetContainer.textContent).toContain('microphone will not reopen automatically')
    expect(row().done).toBe(false)
    await click(sheetContainer,'Confirm and log set')
    expect(row()).toMatchObject({w:55,r:10,done:true})
  })
  it('shows read-only microphone readiness without listening and keeps typed commands functional',async()=>{
    voiceCapability.mockResolvedValue(true);voiceMicrophoneStatus.mockResolvedValue('denied')
    await open()
    expect(sheetContainer.textContent).toContain('Microphone permission is blocked')
    expect(voiceRecognize).not.toHaveBeenCalled()
    await type('60 kg 8 reps'); await click(sheetContainer,'Confirm and log set')
    expect(row().done).toBe(true)
  })
  it('cancellation between captures prevents the second microphone session',async()=>{
    voiceCapability.mockResolvedValue(true); voiceRecognize.mockResolvedValueOnce(['55 kg 10 reps'])
    await open(); await click(sheetContainer,'Hands-free: speak set, then confirm aloud')
    await click(sheetContainer,'Cancel spoken confirmation')
    await act(async()=>vi.advanceTimersByTimeAsync(2000))
    expect(voiceRecognize).toHaveBeenCalledTimes(1)
    expect(row().done).toBe(false)
  })
  it('ambiguous spoken confirmation cannot log a set',async()=>{
    voiceCapability.mockResolvedValue(true); voiceRecognize.mockResolvedValueOnce(['55 kg 10 reps']).mockResolvedValueOnce(['confirm','cancel'])
    await open(); await click(sheetContainer,'Listen for set command'); await click(sheetContainer,'Listen for “confirm” or “cancel”')
    expect(row().done).toBe(false)
    expect(sheetContainer.textContent).toContain('Confirmation not understood')
  })
  it('a late result after Stop cannot create a review or log anything',async()=>{
    voiceCapability.mockResolvedValue(true); let resolve
    voiceRecognize.mockImplementation(()=>new Promise(r=>{resolve=r}))
    await open(); await click(sheetContainer,'Listen for set command')
    await click(sheetContainer,'Stop microphone'); expect(cancelVoice).toHaveBeenCalled()
    await act(async()=>resolve(['55 kg 10 reps']))
    expect(button(sheetContainer,'Confirm and log set')).toBeUndefined()
    expect(row().done).toBe(false)
  })
  it('reviews Hindi and Hinglish commands, then corrects an individual field without logging',async()=>{
    await open(); await type('२० किलो बारह रेप्स आर पी ई आठ')
    expect(sheetContainer.textContent).toContain('20 kg × 12')
    await type('correct reps 10'); expect(row().done).toBe(false)
    expect(sheetContainer.textContent).toContain('20 kg × 10')
    await click(sheetContainer,'Confirm and log set')
    expect(row()).toMatchObject({w:20,r:10,rpe:8,done:true})
  })
  it('reviews rest commands during a running timer with explicit confirmation',async()=>{
    await open(); await type('60 kg 8 reps'); await click(sheetContainer,'Confirm and log set')
    const before=useUI.getState().timer.endsAt
    await open(); await type('add rest 15 seconds')
    expect(useUI.getState().timer.endsAt).toBe(before)
    await click(sheetContainer,'Confirm command')
    expect(useUI.getState().timer.endsAt).toBe(before+15000)
    await open(); await type('pause rest'); await click(sheetContainer,'Confirm command')
    expect(useUI.getState().timer.paused).toBe(true)
    await open(); await type('resume rest'); await click(sheetContainer,'Confirm command')
    expect(useUI.getState().timer.paused).toBeFalsy()
    await open(); await type('skip rest'); await click(sheetContainer,'Confirm command')
    expect(!useUI.getState().timer || useUI.getState().timer.ready).toBe(true)
  })
  it('supports voice workout pause/resume/finish review without silent save',async()=>{
    await open(); await type('pause workout'); await click(sheetContainer,'Confirm command')
    expect(useStore.getState().S.active.pausedAt).toBeTruthy()
    await open(); await type('resume workout'); await click(sheetContainer,'Confirm command')
    expect(useStore.getState().S.active.pausedAt).toBeUndefined()
    await open(); await type('finish workout'); await click(sheetContainer,'Confirm command')
    expect(useStore.getState().S.active).toBeTruthy()
    expect(useUI.getState().sheets.at(-1)).toBeTruthy()
  })
  it('undo command uses the guarded voice snapshot, including during rest',async()=>{
    await open(); await type('55 kg 10 reps'); await click(sheetContainer,'Confirm and log set')
    await open(); await type('undo last set'); await click(sheetContainer,'Confirm command')
    expect(row()).toMatchObject({w:60,r:8,done:false})
    expect(useUI.getState().timer).toBeNull()
  })
  it('blocks a known missing speech model without asking for microphone',async()=>{
    voiceCapability.mockResolvedValue(true);voiceLanguageStatus.mockResolvedValue('not-installed')
    await open()
    expect(sheetContainer.textContent).toContain('not installed')
    expect(button(sheetContainer,'Listen for set command').disabled).toBe(true)
    await type('60 kg 8 reps'); await click(sheetContainer,'Confirm and log set')
    expect(row().done).toBe(true); expect(voiceRecognize).not.toHaveBeenCalled()
  })

  it('reviews a bounded spoken correction, then logs only on a fresh confirmation',async()=>{
    voiceCapability.mockResolvedValue(true)
    voiceRecognize.mockResolvedValueOnce(['55 kg 10 reps RPE 8']).mockResolvedValueOnce(['correct reps 12']).mockResolvedValueOnce(['confirm'])
    await open(); await click(sheetContainer,'Hands-free: speak set, then confirm aloud')
    expect(speakVoiceReview).toHaveBeenCalledTimes(1)
    await act(async()=>vi.advanceTimersByTimeAsync(2000))
    expect(row().done).toBe(false)
    expect(speakVoiceReview).toHaveBeenCalledTimes(2)
    expect(sheetContainer.textContent).toContain('55 kg × 12')
    await act(async()=>vi.advanceTimersByTimeAsync(2000))
    expect(row()).toMatchObject({w:55,r:12,rpe:8,done:true})
  })
  it('a stale rest command never acts on a replaced timer',async()=>{
    await open(); await type('55 kg 10 reps'); await click(sheetContainer,'Confirm and log set')
    await open(); await type('skip rest')
    await act(async()=>useUI.getState().addRest(15))
    const end=useUI.getState().timer.endsAt
    await click(sheetContainer,'Confirm command')
    expect(useUI.getState().timer.endsAt).toBe(end)
  })

})
