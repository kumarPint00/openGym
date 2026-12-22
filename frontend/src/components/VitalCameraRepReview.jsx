import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { useCircuit } from '../store/useCircuit.js'
import { reviewedCameraRepCount, sameCameraRepTarget, prefillCameraReps } from '../lib/vital-camera-reps.js'
import { Button } from './ui.jsx'
import { t } from '../lib/i18n.js'

export default function VitalCameraRepReview({target,exerciseName,summary,reviewed,guard,timing,reason,close}) {
  const candidate=reviewedCameraRepCount({summary,reviewed,guard,timing,reason,target})
  return candidate==null
    ? <p className="small muted">{t('To fill a workout set, review a continuous calibrated live capture with verified reference markers and complete repetitions.')}</p>
    : <ReviewedCount key={candidate} target={target} exerciseName={exerciseName} candidate={candidate} close={close}/>
}
function ReviewedCount({target,exerciseName,candidate,close}) {
  const [reps,setReps]=useState(String(candidate)),[confirmed,setConfirmed]=useState(false),[message,setMessage]=useState('')
  const [applied,setApplied]=useState(false)
  const valid=/^\d+$/.test(reps)&&Number(reps)>=1&&Number(reps)<=200
  function apply() {
    const store=useStore.getState(), ui=useUI.getState(), running=!!useCircuit.getState().run
    if(!confirmed||!valid||applied||!sameCameraRepTarget(target,store.S,ui,running)){
      setMessage(t('Workout or set changed. Nothing was filled.'));return
    }
    let ok=false
    store.update(S=>{ok=prefillCameraReps(S,target,Number(reps),ui,running)})
    if(!ok){setMessage(t('Workout or set changed. Nothing was filled.'));return}
    setApplied(true);setMessage(t('Reps filled. Review weight and tap Done in the workout to log the set.'))
    ui.toast(t('Reps filled. Review weight and tap Done in the workout to log the set.'))
    close?.()
  }
  return <div className="vbp-field">
    <h4>{t('Fill current workout set')}</h4>
    <p>{exerciseName} · {t('Set')} {target.i+1} · {candidate} {t('candidate reps')}</p>
    <label className="vbp-label">{t('Reviewed repetitions')} <input aria-label={t('Reviewed repetitions')} type="number" min="1" max="200" step="1" className="input" value={reps} onChange={e=>{setReps(e.target.value);setConfirmed(false)}}/></label>
    <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> {t('This capture is of the displayed exercise and set, and I checked the repetition estimate.')}</label>
    <Button variant="primary" disabled={!valid||!confirmed||applied} onClick={apply}>{t('Use reviewed reps')}</Button>
    {message&&<p role="status">{message}</p>}
  </div>
}
