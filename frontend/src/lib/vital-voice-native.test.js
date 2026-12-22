import { beforeEach, describe, expect, it, vi } from 'vitest'
const h = vi.hoisted(()=>({isAndroid:vi.fn(),register:vi.fn(),available:vi.fn(),askMicrophone:vi.fn(),listen:vi.fn(),cancel:vi.fn(),languageStatus:vi.fn(),microphoneStatus:vi.fn(),speakReview:vi.fn()}))
vi.mock('./mobile.js',()=>({isAndroid:h.isAndroid}))
vi.mock('@capacitor/core',()=>({registerPlugin:h.register}))
import { voiceCapability, voiceRecognize, cancelVoice, voiceLanguageStatus, voiceMicrophoneStatus, speakVoiceReview } from './vital-voice-native.js'
beforeEach(()=>{
  vi.resetAllMocks(); h.isAndroid.mockResolvedValue(true); h.available.mockResolvedValue({available:true})
  h.askMicrophone.mockResolvedValue({granted:true}); h.listen.mockResolvedValue({alternatives:['20 kg 10 reps']})
  h.languageStatus.mockResolvedValue({status:'installed'});h.microphoneStatus.mockResolvedValue({status:'prompt'});h.speakReview.mockResolvedValue({spoken:true});h.register.mockReturnValue({available:h.available,askMicrophone:h.askMicrophone,listen:h.listen,cancel:h.cancel,languageStatus:h.languageStatus,microphoneStatus:h.microphoneStatus,speakReview:h.speakReview})
})
describe('native on-device contract',()=>{
  it('never accesses speech plugins in web/iOS',async()=>{
    h.isAndroid.mockResolvedValue(false)
    expect(await voiceCapability()).toBe(false); await expect(voiceRecognize()).rejects.toThrow('unsupported')
    await cancelVoice(); expect(h.register).not.toHaveBeenCalled()
  })
  it('fails before permission prompt on unsupported Android',async()=>{
    h.available.mockResolvedValue({available:false})
    expect(await voiceCapability()).toBe(false)
    await expect(voiceRecognize()).rejects.toThrow('unsupported'); expect(h.askMicrophone).not.toHaveBeenCalled()
  })
  it('does not record after permission denial or cancellation during permission',async()=>{
    h.askMicrophone.mockResolvedValueOnce({granted:false})
    await expect(voiceRecognize()).rejects.toThrow('permission')
    let cancelled=false
    h.askMicrophone.mockImplementationOnce(async()=>{cancelled=true;return {granted:true}})
    await expect(voiceRecognize(()=>cancelled)).rejects.toThrow('cancelled')
    expect(h.listen).not.toHaveBeenCalled()
  })
  it('returns local alternatives, allows native cancellation',async()=>{
    expect(await voiceCapability()).toBe(true)
    expect(await voiceRecognize()).toEqual(['20 kg 10 reps'])
    expect(h.register).toHaveBeenCalledWith('VitalSetSpeech')
    await cancelVoice();expect(h.cancel).toHaveBeenCalledTimes(1)
  })
  it('checks the selected language without requesting microphone permission',async()=>{
    expect(await voiceLanguageStatus('hi-IN')).toBe('installed')
    expect(h.languageStatus).toHaveBeenCalledWith({language:'hi-IN'})
    expect(h.askMicrophone).not.toHaveBeenCalled()
    expect(await voiceLanguageStatus('not-approved')).toBe('unsupported')
    await voiceRecognize(()=>false,'hi-IN')
    expect(h.listen).toHaveBeenCalledWith({language:'hi-IN'})
  })
  it('reports permission readiness without requesting microphone or opening the recognizer',async()=>{
    expect(await voiceMicrophoneStatus()).toBe('prompt')
    h.microphoneStatus.mockResolvedValue({status:'denied'})
    expect(await voiceMicrophoneStatus()).toBe('denied')
    h.microphoneStatus.mockResolvedValue({status:'not-a-valid-status'})
    expect(await voiceMicrophoneStatus()).toBe('unknown')
    expect(h.askMicrophone).not.toHaveBeenCalled()
    expect(h.listen).not.toHaveBeenCalled()
  })
  it('uses only the local spoken-review plugin or returns false',async()=>{
    expect(await speakVoiceReview('20 kg, 10 reps','en-IN')).toBe(true)
    expect(h.speakReview).toHaveBeenCalledWith({text:'20 kg, 10 reps',language:'en-IN'})
    h.isAndroid.mockResolvedValue(false)
    expect(await speakVoiceReview('20 kg, 10 reps')).toBe(false)
    expect(h.speakReview).toHaveBeenCalledTimes(1)
  })

})
