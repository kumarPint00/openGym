import { describe, expect, it } from 'vitest'
import { parseVoiceSet, voiceAlternatives, spokenConfirmation, voiceSetTarget, sameVoiceTarget, applyVoiceSet, parseVoiceCommand, agreedVoiceCommand, parseVoiceControl, correctVoiceSet, voiceReview, spokenVoiceReview } from './vital-voice-set.js'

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
    expect(voiceSetTarget(s)).toMatchObject({mode:'time'})
  })
})

describe('extended set modes, exact planned intervals and explicit sides', () => {
  it('accepts duration, distance and cardio units without guessing',()=>{
    expect(parseVoiceSet('17.5 kilograms forty seconds RPE 8',{unit:'kg',mode:'time'})).toEqual({weight:17.5,sec:40,kind:'rpe',effort:8})
    expect(parseVoiceSet('17.5 kg 30 metres',{unit:'kg',mode:'distance'})).toEqual({weight:17.5,metres:30})
    const cardio={mode:'cardio',distUnit:'km',speedUnit:'kmh'}
    expect(parseVoiceSet('20 minutes 2 kilometres',cardio)).toMatchObject({min:20,km:2})
    expect(parseVoiceSet('20 minutes 6 km per hour',cardio)).toMatchObject({min:20,speed:6})
    expect(parseVoiceSet('20 minutes 2 miles',cardio)).toBeNull()
    expect(parseVoiceSet('17.5 kg 40 reps',{unit:'kg',mode:'time'})).toBeNull()
  })
  it('rejects wrong side and incomplete or extra drop and cluster intervals',()=>{
    const side={unit:'kg',mode:'reps',sideLabel:'L'}
    expect(parseVoiceSet('left 20 kg 10 reps',side)).toMatchObject({weight:20,reps:10})
    expect(parseVoiceSet('right 20 kg 10 reps',side)).toBeNull()
    const drop={unit:'kg',mode:'reps',shape:'dropset',extraCount:1}
    expect(parseVoiceSet('20 kg 10 reps drop 15 kg 6 reps',drop)).toEqual({weight:20,reps:10,drops:[{w:15,r:6}]})
    expect(parseVoiceSet('20 kg 10 reps',drop)).toBeNull()
    expect(parseVoiceSet('20 kg 10 reps drop 15 kg 6 reps drop 10 kg 3 reps',drop)).toBeNull()
    const cluster={unit:'kg',mode:'reps',shape:'restpause',extraCount:1}
    expect(parseVoiceSet('20 kg 10 reps burst 3 reps rest 15 seconds RIR 2',cluster)).toEqual({weight:20,reps:13,clusters:[{r:3,restSec:15}],kind:'rir',effort:2})
    expect(parseVoiceSet('20 kg 10 reps burst 3 reps',cluster)).toBeNull()
  })
  it('updates time, distance and speed fields without marking a row complete',()=>{
    expect(applyVoiceSet({sec:30,planSec:30,done:false},{mode:'time'}, {weight:2,sec:40})).toEqual({w:2,sec:40,done:false,weightOrigin:'manual'})
    expect(applyVoiceSet({km:2,done:false},{mode:'cardio'},{speed:6,min:10})).toEqual({speed:6,min:10,done:false})
  })
})

describe('bilingual and explicit command extension',()=>{
  const target={unit:'kg',mode:'reps',shape:'straight',aliases:['bench press','bench']}
  it.each(['बीस किलो बारह रेप्स आर पी ई आठ','२० किलो १२ रेप्स RPE ८','bees kilo barah reps rpe aath','log bench press twenty kg twelve reps RPE eight'])('accepts %s',c=>expect(parseVoiceSet(c,target)).toEqual({weight:20,reps:12,kind:'rpe',effort:8}))
  it.each(['log squat 20 kg 12 reps','-२० किलो १२ रेप्स','२० किलो १२ रेप्स और पाँच रेप्स','20 kg 12 reps RPE 8 plus extra'])('rejects %s',c=>expect(parseVoiceSet(c,target)).toBeNull())
  it('only exact control grammar, bounded duration and no ambiguous alternatives',()=>{
    expect(parseVoiceControl('start rest 2 minutes')).toEqual({action:'start-rest',seconds:120})
    expect(parseVoiceControl('add rest 15 seconds')).toEqual({action:'add-rest',seconds:15})
    expect(parseVoiceControl('रेस्ट छोड़ें')).toEqual({action:'skip-rest'})
    expect(parseVoiceControl('start rest -5 seconds')).toBeNull()
    expect(parseVoiceControl('add rest 15 minutes plus 5')).toBeNull()
    expect(parseVoiceControl('start rest 16 minutes')).toBeNull()
    expect(agreedVoiceCommand(['skip rest','pause rest'],target)).toBeNull()
    expect(spokenConfirmation(['कन्फर्म','confirm'])).toBe('confirm')
  })
  it('corrects only the explicitly named field and compatible unit',()=>{
    const original={weight:20,reps:10,kind:'rpe',effort:8}
    expect(correctVoiceSet('correct weight 25 kg',target,original)).toEqual({...original,weight:25})
    expect(correctVoiceSet('correct weight 25 lb',target,original)).toBeNull()
    expect(correctVoiceSet('correct rir 2',target,original)).toEqual({...original,kind:'rir',effort:2})
    expect(correctVoiceSet('correct reps 0',target,original)).toBeNull()
    expect(correctVoiceSet('correct reps 12',{...target,shape:'dropset'},original)).toBeNull()
    expect(parseVoiceCommand('correct reps 12',target,{type:'set',value:original})).toEqual({type:'set',value:{...original,reps:12}})
  })
})

describe('spoken review reads exact values and totals in capture language',()=>{
  it('reads unilateral set, weight, reps and effort without relying on punctuation',()=>{
    const target={unit:'kg',mode:'reps',i:1,sideLabel:'L'}
    const proposal={type:'set',value:{weight:17.5,reps:10,kind:'rpe',effort:8}}
    expect(spokenVoiceReview(target,proposal,'en-IN')).toBe('Set 2, Left side, 17.5 kilograms, 10 repetitions, R P E 8')
    expect(spokenVoiceReview(target,proposal,'hi-IN')).toBe('सेट 2, बायाँ हिस्सा, 17.5 किलोग्राम, 10 रेप्स, आर पी ई 8')
  })
  it('distinguishes activation reps from total rest-pause reps',()=>{
    const target={i:0,unit:'kg',mode:'reps'}
    const value={weight:20,reps:13,clusters:[{r:3,restSec:15}],kind:'rir',effort:2}
    expect(voiceReview(target,value)).toBe('20 kg × 10 reps · burst 3 reps / 15 s · 13 reps total')
    expect(spokenVoiceReview(target,{type:'set',value})).toBe('Set 1, 20 kilograms, 10 repetitions, Burst 3 repetitions, rest 15 seconds, Total 13 repetitions, R I R 2')
  })
  it('reads reviewable rest controls in Hindi and cardio speed with its units',()=>{
    expect(spokenVoiceReview(null,{type:'control',action:'add-rest',seconds:15},'hi-IN')).toBe('रेस्ट बढ़ाएँ, 15 सेकंड')
    expect(spokenVoiceReview({i:1,mode:'cardio'},{type:'set',value:{min:20,displaySpeed:6,displayUnit:'kmh'}})).toBe('Set 2, 20 minutes, 6 kilometres per hour')
  })
})
