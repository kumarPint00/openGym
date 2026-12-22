import { useEffect, useRef, useState } from 'react'
import { Button } from './ui.jsx'
import { t } from '../lib/i18n.js'
import { parseVoiceCommand, agreedVoiceCommand, agreedVoiceCorrection, spokenConfirmation, voiceExample, voiceReview, spokenVoiceReview } from '../lib/vital-voice-set.js'
import { voiceCapability, voiceRecognize, cancelVoice, voiceLanguageStatus, voiceMicrophoneStatus, speakVoiceReview } from '../lib/vital-voice-native.js'

const LABELS = {'pause-rest':'Pause rest','resume-rest':'Resume rest','skip-rest':'Skip rest','start-rest':'Start rest','add-rest':'Extend rest','pause-workout':'Pause workout','resume-workout':'Resume workout','start-workout':'Start today’s workout','start-freestyle':'Start freestyle workout','finish-workout':'Finish workout (review before saving)','undo':'Undo last voice set'}
const reviewText=(target,p)=>p.type==='control'?t(LABELS[p.action])+(p.seconds?' · '+p.seconds+' '+t('seconds'):''):voiceReview(target,p.value)+(p.value.kind?' · '+p.value.kind.toUpperCase()+' '+p.value.effort:'')
const LANG={'en-US':'English (US)','en-IN':'English (India / Hinglish)','hi-IN':'Hindi / Hinglish'}
export default function VitalVoiceSetSheet({ close, target, exerciseName, commit, commitControl, idle=false, scheduledNames=[] }) {
  const [available,setAvailable] = useState(null)
  const [language,setLanguage] = useState('en-US')
  const [readiness,setReadiness] = useState('unknown')
  const [microphone,setMicrophone] = useState('unknown')
  const [listening,setListening] = useState(false)
  const [waiting,setWaiting] = useState(false)
  const scheduled = useRef(null)
  const [proposal,setProposal] = useState(null)
  const [command,setCommand] = useState('')
  const [dirty,setDirty] = useState(false)
  const [status,setStatus] = useState('')
  const epoch = useRef(0)
  const busy = useRef(false)
  const stop = () => {
    epoch.current++; clearTimeout(scheduled.current); scheduled.current = null; busy.current = false; setListening(false); setWaiting(false); cancelVoice()
    setStatus(t('Microphone stopped. Nothing was logged.'))
  }
  useEffect(() => {
    let live = true
    voiceCapability().then(v => { if (live) setAvailable(v) }, () => { if (live) setAvailable(false) })
    // A delayed second capture must not revive the microphone if the app was backgrounded.
    const hidden=()=>{if(document.hidden) stop()}
    document.addEventListener('visibilitychange',hidden)
    return () => { live = false; document.removeEventListener('visibilitychange',hidden); epoch.current++; clearTimeout(scheduled.current); if (busy.current) cancelVoice(); busy.current = false }
  }, [])
  useEffect(()=>{
    let live=true
    setReadiness('unknown')
    const refresh=()=>{
      if(available){
        voiceLanguageStatus(language).then(v=>{if(live)setReadiness(v)},()=>{})
        voiceMicrophoneStatus().then(v=>{if(live)setMicrophone(v)},()=>{})
      }
    }
    const onVisible=()=>{if(!document.hidden)refresh()}
    refresh()
    document.addEventListener('visibilitychange',onVisible)
    return ()=>{live=false;document.removeEventListener('visibilitychange',onVisible)}
  },[available,language])
  const canListen=available===true && readiness!=='not-installed' && readiness!=='unsupported'
  const cancel = () => { stop(); close() }
  const review = (value) => {
    setProposal(value); setDirty(false)
    setStatus(value ? '' : t('Command not understood. Use the shown format and units for this set, with optional effort.'))
  }
  const confirm = (value=proposal) => {
    if (!value || busy.current) return
    const ok=value.type==='set'?commit(value.value,close):commitControl?.(value,close)
    if (!ok) {
      setProposal(null)
      setStatus(t('The workout or set changed. Nothing was logged. Close and reopen the command to select the current set.'))
    }
  }
  async function scheduleConfirmation(sequence,recognized,corrections=0) {
    setWaiting(true); busy.current=true
    const spoken = await speakVoiceReview(spokenVoiceReview(target,recognized,language),language)
    if (epoch.current !== sequence) return
    busy.current=false
    // Without an audible review the person cannot safely confirm hands-free;
    // keep the draft visible and require an explicit review action instead.
    if (!spoken) {
      setWaiting(false)
      setStatus(t('Offline spoken review is unavailable. Read the values on screen and confirm manually. The microphone will not reopen automatically.'))
      return
    }
    scheduled.current=setTimeout(()=>{
      scheduled.current=null
      if(epoch.current!==sequence||document.hidden) return
      setWaiting(false)
      listen(true,true,recognized,corrections)
    },2000)
  }
  async function listen(confirmation = false, handsFree = false, reviewed = proposal, corrections=0) {
    if (!canListen || busy.current || document.hidden) return
    const sequence = ++epoch.current
    busy.current = true; setListening(true); setStatus('')
    try {
      const alternatives = await voiceRecognize(() => epoch.current !== sequence,language)
      voiceMicrophoneStatus().then(v=>{if(epoch.current===sequence)setMicrophone(v)},()=>{})
      if (epoch.current !== sequence) return
      busy.current = false; setListening(false)
      if (confirmation) {
        const answer = spokenConfirmation(alternatives)
        if (answer === 'confirm') confirm(reviewed)
        else if (answer === 'cancel') cancel()
        else {
          const corrected=agreedVoiceCorrection(alternatives,target,reviewed)
          if(corrected) {
            setCommand(alternatives[0]); review(corrected)
            if(handsFree&&corrections<2) await scheduleConfirmation(sequence,corrected,corrections+1)
            else setStatus(t('Correction reviewed. Confirm again to log.'))
          } else setStatus(t('Confirmation not understood. Nothing was logged.'))
        }
      } else {
        const recognized = agreedVoiceCommand(alternatives,target,reviewed)
        if (recognized) {
          setCommand(alternatives[0]); review(recognized)
          // Explicit two-stage mode: speak the validated values through a local voice first.
          // Without an audible offline review, a second capture is not started.
          if (handsFree) await scheduleConfirmation(sequence,recognized)
        }
        else { setDirty(true); setStatus(t('Speech was unclear or ambiguous. Nothing was logged. Try again or type a command.')) }
      }
    } catch(err) {
      if (epoch.current !== sequence) return
      busy.current = false; setListening(false); setDirty(true)
      voiceMicrophoneStatus().then(v=>{if(epoch.current===sequence)setMicrophone(v)},()=>{})
      const reason=err?.message
      setStatus(reason==='language-unavailable'?t('The selected offline language model is unavailable. Install it in Android speech settings or choose another language.')
        : reason==='no-speech'?t('No clear speech was detected. Try again in a quieter place or type the command.')
        : reason==='permission'?t('Microphone permission was denied. Enable it in Android app settings or type a command.')
        : t('On-device speech is unavailable, not permitted, or timed out. Nothing was logged. You can type a command instead.'))
    }
  }
  return <>
    <h3>{t(target?'Log current set by command':'Workout commands')}</h3>
    {target && <><p className="muted small">{exerciseName} · {t('Set {0}',target.i+1)} · {target.sideLabel ? t(target.sideLabel==='L'?'Left':'Right')+' · ' : ''}{target.warmup ? t('Warm-up')+' · ' : ''}{target.unit}</p>
    <p className="small">{t('Use the example format for this set type. An optional RPE or RIR is allowed. Review the numbers before logging.')}</p>
    <p className="muted small">{t('Example')}: <b>{voiceExample(target)}</b></p></>}
    {idle ? <p className="small">{t('Say “start workout” to open today’s routines, or “start freestyle workout” to choose exercises.')} {scheduledNames.length>0&&<b>{scheduledNames.join(' · ')}</b>}</p> : <p className="small">{t('Workout commands: pause workout, resume workout, start rest 60 seconds, pause rest, resume rest, add rest 15 seconds, skip rest, undo last set, finish workout.')}</p>}
    {target && <p className="muted small">{t('Correct a reviewed straight set with “correct weight 25 kg”, “correct reps 12”, “correct RPE 8” or “correct RIR 2”. Review again before confirming.')}</p>}
    {available === false && <p className="muted small" role="status">{t('On-device speech recognition is not available here. Type a command instead. VITAL never uses a cloud speech fallback.')}</p>}
    {available === true && <>
      <label className="small">{t('Recognition language')}<select value={language} disabled={listening||waiting} onChange={e=>setLanguage(e.target.value)} style={{display:'block',width:'100%',marginBlock:6}}>{Object.entries(LANG).map(([tag,label])=><option key={tag} value={tag}>{t(label)}</option>)}</select></label>
      <p className="muted small" role="status">{t(readiness==='installed'?'Offline language model installed.':readiness==='not-installed'?'Offline language model is not installed. Install it through Android speech settings.':readiness==='unsupported'?'This language is not supported on-device. Choose another language.':'Offline language readiness is unknown; a local capture can be attempted.')}</p>
        {microphone!=='unknown'&&<p className="muted small" role="status">{t(microphone==='granted'?'Microphone permission granted.':microphone==='denied'?'Microphone permission is blocked. Use Android app settings to allow it.':'Microphone permission will be requested only when you start listening.')}</p>}
      <p className="muted small">{t('Microphone access starts only when you tap a speech button and stops after one short capture, cancellation or timeout. Audio is processed by Android’s on-device recognizer; no speech is uploaded by VITAL.')}</p>
      {waiting ? <><p role="status">{t('Review these values. After the offline voice review succeeds, the microphone will open once more; say confirm or cancel.')}</p><Button variant="ghost" onClick={stop}>{t('Cancel spoken confirmation')}</Button></>
      : listening ? <><p role="status">{t('Listening…')}</p><Button variant="ghost" onClick={stop}>{t('Stop microphone')}</Button></>
        : <><Button disabled={!canListen} variant="tinted" onClick={() => listen()}>{t('Listen for set command')}</Button>
          <Button disabled={!canListen} variant="ghost" onClick={() => listen(false,true)}>{t('Hands-free: speak set, then confirm aloud')}</Button></>}
    </>}
    <label className="small" style={{display:'block',marginTop:12}}>{t('Typed command')}
      <input type="text" value={command} maxLength={360} disabled={listening || waiting}
        onChange={e => {setCommand(e.target.value); setDirty(true); setStatus('')}}
        style={{width:'100%',marginTop:6,boxSizing:'border-box'}} />
    </label>
    <Button variant="ghost" disabled={listening || waiting || !command.trim()} onClick={() => review(parseVoiceCommand(command,target,proposal))}>{t('Review command')}</Button>
    {proposal && <div className="card" aria-label={t('Review set')}>
      <b>{t(proposal.type==='set'?'Review set':'Review command')}</b>
      {proposal.type==='set' && <p>{exerciseName} · {t('Set {0}',target.i+1)}</p>}
      <p><strong>{reviewText(target,proposal)}</strong></p>
      <Button variant="primary" disabled={listening || waiting || dirty} onClick={() => confirm()}>{t(proposal.type==='set'?'Confirm and log set':'Confirm command')}</Button>
      {canListen && <Button variant="ghost" disabled={listening || waiting || dirty} onClick={() => listen(true)}>{t('Listen for “confirm” or “cancel”')}</Button>}
    </div>}
    {!!status && <p className="small muted" role="status">{status}</p>}
    <Button variant="ghost" onClick={cancel}>{t('Cancel')}</Button>
  </>
}
