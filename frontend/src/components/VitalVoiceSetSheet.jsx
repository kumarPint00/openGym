import { useEffect, useRef, useState } from 'react'
import { Button } from './ui.jsx'
import { t } from '../lib/i18n.js'
import { parseVoiceSet, voiceAlternatives, spokenConfirmation, voiceExample, voiceReview } from '../lib/vital-voice-set.js'
import { voiceCapability, voiceRecognize, cancelVoice } from '../lib/vital-voice-native.js'

export default function VitalVoiceSetSheet({ close, target, exerciseName, commit }) {
  const [available,setAvailable] = useState(null)
  const [listening,setListening] = useState(false)
  const [waiting,setWaiting] = useState(false)
  const scheduled = useRef(null)
  const [proposal,setProposal] = useState(null)
  const [command,setCommand] = useState('')
  const [status,setStatus] = useState('')
  const epoch = useRef(0)
  const busy = useRef(false)
  useEffect(() => {
    let live = true
    voiceCapability().then(v => { if (live) setAvailable(v) }, () => { if (live) setAvailable(false) })
    return () => { live = false; epoch.current++; clearTimeout(scheduled.current); if (busy.current) cancelVoice(); busy.current = false }
  }, [])
  const stop = () => {
    epoch.current++; clearTimeout(scheduled.current); scheduled.current = null; busy.current = false; setListening(false); setWaiting(false); cancelVoice()
    setStatus(t('Microphone stopped. Nothing was logged.'))
  }
  const cancel = () => { stop(); close() }
  const review = (value) => {
    setProposal(value)
    setStatus(value ? '' : t('Command not understood. Use the shown format and units for this set, with optional effort.'))
  }
  const confirm = (value=proposal) => {
    if (!value || busy.current) return
    if (!commit(value,close)) {
      setProposal(null)
      setStatus(t('The workout or set changed. Nothing was logged. Close and reopen the command to select the current set.'))
    }
  }
  async function listen(confirmation = false, handsFree = false, reviewed = proposal) {
    if (!available || busy.current) return
    const sequence = ++epoch.current
    busy.current = true; setListening(true); setStatus('')
    if (!confirmation) setProposal(null)
    try {
      const alternatives = await voiceRecognize(() => epoch.current !== sequence)
      if (epoch.current !== sequence) return
      busy.current = false; setListening(false)
      if (confirmation) {
        const answer = spokenConfirmation(alternatives)
        if (answer === 'confirm') confirm(reviewed)
        else if (answer === 'cancel') cancel()
        else setStatus(t('Confirmation not understood. Nothing was logged.'))
      } else {
        const recognized = voiceAlternatives(alternatives,target)
        if (recognized) {
          setCommand(alternatives[0]); review(recognized)
          // Separate bounded recognition, explicitly chosen by the user before the first capture.
          // Display the proposed values during the pause; no automatic log even if they are valid.
          if (handsFree) {
            setWaiting(true)
            scheduled.current = setTimeout(() => {
              scheduled.current = null
              if (epoch.current !== sequence) return
              setWaiting(false)
              listen(true,false,recognized)
            }, 2000)
          }
        }
        else setStatus(t('Speech was unclear or ambiguous. Nothing was logged. Try again or type a command.'))
      }
    } catch {
      if (epoch.current !== sequence) return
      busy.current = false; setListening(false)
      setStatus(t('On-device speech is unavailable, not permitted, or timed out. Nothing was logged. You can type a command instead.'))
    }
  }
  return <>
    <h3>{t('Log current set by command')}</h3>
    <p className="muted small">{exerciseName} · {t('Set {0}',target.i+1)} · {target.sideLabel ? t(target.sideLabel==='L'?'Left':'Right')+' · ' : ''}{target.warmup ? t('Warm-up')+' · ' : ''}{target.unit}</p>
    <p className="small">{t('Use the example format for this set type. An optional RPE or RIR is allowed. Review the numbers before logging.')}</p>
    <p className="muted small">{t('Example')}: <b>{voiceExample(target)}</b></p>
    {available === false && <p className="muted small" role="status">{t('On-device English speech recognition is not available here. Type a command instead. VITAL never uses a cloud speech fallback.')}</p>}
    {available === true && <>
      <p className="muted small">{t('Microphone access starts only when you tap a speech button and stops after one short capture, cancellation or timeout. Audio is processed by Android’s on-device recognizer; no speech is uploaded by VITAL.')}</p>
      {waiting ? <><p role="status">{t('Review these values. The microphone will open once more in 2 seconds; say confirm or cancel.')}</p><Button variant="ghost" onClick={stop}>{t('Cancel spoken confirmation')}</Button></>
      : listening ? <><p role="status">{t('Listening…')}</p><Button variant="ghost" onClick={stop}>{t('Stop microphone')}</Button></>
        : <><Button variant="tinted" onClick={() => listen()}>{t('Listen for set command')}</Button>
          <Button variant="ghost" onClick={() => listen(false,true)}>{t('Hands-free: speak set, then confirm aloud')}</Button></>}
    </>}
    <label className="small" style={{display:'block',marginTop:12}}>{t('Typed command')}
      <input type="text" value={command} maxLength={360} disabled={listening || waiting}
        onChange={e => {setCommand(e.target.value); setProposal(null); setStatus('')}}
        style={{width:'100%',marginTop:6,boxSizing:'border-box'}} />
    </label>
    <Button variant="ghost" disabled={listening || waiting || !command.trim()} onClick={() => review(parseVoiceSet(command,target))}>{t('Review command')}</Button>
    {proposal && <div className="card" aria-label={t('Review set')}>
      <b>{t('Review set')}</b>
      <p>{exerciseName} · {t('Set {0}',target.i+1)}</p>
      <p><strong>{voiceReview(target,proposal)}</strong>{proposal.kind ? ' · '+proposal.kind.toUpperCase()+' '+proposal.effort : ''}</p>
      <Button variant="primary" disabled={listening || waiting} onClick={() => confirm()}>{t('Confirm and log set')}</Button>
      {available && <Button variant="ghost" disabled={listening || waiting} onClick={() => listen(true)}>{t('Listen for “confirm” or “cancel”')}</Button>}
    </div>}
    {!!status && <p className="small muted" role="status">{status}</p>}
    <Button variant="ghost" onClick={cancel}>{t('Cancel')}</Button>
  </>
}
