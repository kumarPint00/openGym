import { describe, expect, it } from 'vitest'
import { parseVoiceSet, voiceAlternatives, spokenConfirmation, voiceSetTarget, sameVoiceTarget } from './vital-voice-set.js'

describe('closed set command grammar', () => {
  it('matches numeric and spoken words, including decimals and abbreviated effort', () => {
    expect(parseVoiceSet('Log 17.5 kilograms for 12 reps at R P E 8.5','kg')).toEqual({weight:17.5,reps:12,kind:'rpe',effort:8.5})
    expect(parseVoiceSet('log twenty-five point five pounds ten reps RIR two','lb')).toEqual({weight:25.5,reps:10,kind:'rir',effort:2})
    expect(parseVoiceSet('one hundred and twenty kg eight repetitions','kg')).toEqual({weight:120,reps:8})
    expect(parseVoiceSet('zero kg 20 reps RIR zero','kg')).toEqual({weight:0,reps:20,kind:'rir',effort:0})
  })
  it.each(['20 10','log 20 lb 10 reps','log 20 kg 10 reps 2','20 kg 10 reps RPE 11','20 kg 0 reps','20 kg 5.5 reps','-20 kg 10 reps','20 kg 10 reps RIR 2 and RPE 8','20 kg ten or twelve reps','20 kg 10 reps and 30 kg 5 reps','20 kg 10 reps RIR 2.2','1,000 kg 5 reps','20 kg 10 reps RPE 4'])('rejects ambiguous or unsupported %s', c => expect(parseVoiceSet(c,'kg')).toBeNull())
  it('requires alternate recognition hypotheses to agree and separate confirmation', () => {
    const a='20 kg 10 reps RIR 2'
    expect(voiceAlternatives([a,'twenty kilograms ten reps RIR two'],'kg')).toEqual({weight:20,reps:10,kind:'rir',effort:2})
    expect(voiceAlternatives([a,'20 kg 12 reps RIR 2'],'kg')).toBeNull()
    expect(voiceAlternatives([a,'noise'],'kg')).toBeNull()
    expect(spokenConfirmation(['confirm','Confirm set'])).toBe('confirm')
    expect(spokenConfirmation(['confirm','cancel'])).toBeNull()
    expect(spokenConfirmation(['cancel set'])).toBe('cancel')
    expect(spokenConfirmation(['yes'])).toBeNull()
  })
})
function state() {
  const s={unit:'kg'}
  s.active={id:'workout',cur:0,entries:[{id:'0025',target:{sets:2,reps:10},sets:[{w:15,r:10,done:false},{w:15,r:10,done:false}]}]}
  return s
}
describe('target binding', () => {
  it('only allows the current ordinary work row, refuses stale or duplicate capture', () => {
    const s=state(); const target=voiceSetTarget(s)
    expect(target).toMatchObject({idx:0,i:0,unit:'kg',exerciseId:'0025'})
    expect(sameVoiceTarget(target,s)).toBe(true)
    s.active.entries[0].sets[0].done=true
    expect(sameVoiceTarget(target,s)).toBe(false)
    expect(voiceSetTarget(s)).toMatchObject({i:1})
  })
  it('detects even an identical replaced workout, paused/complex/other view or running rest', () => {
    const s=state(); const t=voiceSetTarget(s)
    expect(sameVoiceTarget(t,JSON.parse(JSON.stringify(s)))).toBe(false)
    expect(voiceSetTarget(s,{timer:{ready:false}})).toBeNull()
    expect(voiceSetTarget(s,{work:{}})).toBeNull()
    expect(voiceSetTarget(s,{},true)).toBeNull()
    s.active.pausedAt=1; expect(voiceSetTarget(s)).toBeNull()
    delete s.active.pausedAt; s.active.entries[0].target.mode='time'
    expect(voiceSetTarget(s)).toBeNull()
  })
})
