import { useMemo, useState } from 'react'
import VitalMesocycle from './VitalMesocycle.jsx'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, exerciseNameFor } from '../lib/i18n.js'
import { EXIDX } from '../lib/exercises.ts'
import { fmtDate, todayISO } from '../lib/format.ts'
import { confirmSheet } from '../sheets.jsx'
import { feedbackDates, feedbackOf, saveVolumeFeedback, weeklyVolumeAdvice, volumeReviewOptions, applyVolumeReview, undoVolumeReview, plateauHints } from '../lib/vital-volume-review.js'

const exName=(S,id)=>exerciseNameFor(EXIDX[id] || S.customEx?.find(e=>e.id===id) || {id,n:id})
const EMPTY={pump:0,sore:0,jointPain:0}

function FeedbackForm({S,d,today,owner}) {
  const [ratings,setRatings]=useState(()=>feedbackOf(S,d)||EMPTY)
  const valid=Object.values(ratings).every(n=>n>=1&&n<=5)
  const fields=[
    ['pump',t('Muscle pump'),t('None'),t('Strong')],
    ['sore',t('Soreness'),t('None'),t('Severe')],
    ['jointPain',t('Joint discomfort'),t('None'),t('Severe')],
  ]
  return <div>
    {fields.map(([key,label,lo,hi])=><label key={key} style={{display:'block',marginBottom:12}}>
      <span className="small">{label}</span>
      <select aria-label={label} value={ratings[key]} onChange={e=>setRatings(x=>({...x,[key]:Number(e.target.value)}))} style={{width:'100%',marginTop:4}}>
        <option value="0">{t('Not rated')}</option>
        {[1,2,3,4,5].map(n=><option key={n} value={n}>{n}{n===1?' — '+lo:n===5?' — '+hi:''}</option>)}
      </select>
    </label>)}
    <button type="button" className="btn tinted" disabled={!valid} onClick={()=>{
      const store=useStore.getState()
      if(store.user?.id!==owner) return
      let saved=false
      store.update(state=>{saved=saveVolumeFeedback(state,d,ratings,todayISO())})
      useUI.getState().toast(saved?t('Training feedback saved.'):t('That workout is no longer in this review window.'))
    }}>{t('Save training feedback')}</button>
  </div>
}
export default function VitalTrainingReview({S,today}){
  const owner=useStore(s=>s.user?.id)
  const days=feedbackDates(S,today)
  const [day,setDay]=useState('')
  const chosen=days.includes(day)?day:days[0]
  const advice=weeklyVolumeAdvice(S,today)
  const options=useMemo(()=>volumeReviewOptions(S,today),[S,today])
  const hints=useMemo(()=>plateauHints(S),[S])
  const [index,setIndex]=useState(0)
  const current=options[index]||options[0]
  const review=()=>confirmSheet({
    title:t('Apply a one-week volume reduction?'),
    message:t('{0}: {1} → {2} work sets for {3}. Only those upcoming dated sessions change. No routine, past workout or other session changes. These reduced sets do not count toward progression.',exName(S,current.exercise),current.from,current.to,current.days.map(d=>fmtDate(d,true)).join(', ')),
    confirmText:t('Apply reviewed sessions'),
    onConfirm:()=>{
      const store=useStore.getState()
      if(store.user?.id!==owner)return
      let changes
      store.update(s=>{changes=applyVolumeReview(s,current,todayISO())})
      const toast=useUI.getState().toast
      if(!changes){toast(t('The plan changed. Review it again.'));return}
      toast(t('Volume review applied'),{action:t('Undo'),onAction:()=>{
        const latest=useStore.getState()
        if(latest.user?.id!==owner)return
        let undone
        latest.update(s=>{undone=undoVolumeReview(s,changes)})
        if(!undone)toast(t('A reviewed session changed; undo was not applied.'))
      }})
    }
  })
  return <><section className="card vital-you-overview" aria-labelledby="vital-volume-heading">
    <h2 id="vital-volume-heading">{t('Weekly training review')}</h2>
    <p>{t('Optional post-workout feedback. No medical assessment; it never increases your workout automatically.')}</p>
    {chosen ? <>
      <label className="small">{t('Workout day')}<select aria-label={t('Workout day')} value={chosen} onChange={e=>setDay(e.target.value)} style={{display:'block',width:'100%',margin:'6px 0 12px'}}>
        {days.map(d=><option key={d} value={d}>{fmtDate(d,true)}{feedbackOf(S,d)?' ✓':''}</option>)}
      </select></label>
      <FeedbackForm key={chosen} S={S} d={chosen} today={today} owner={owner} />
    </> : <p className="small dim">{t('Log a completed workout to review how training felt.')}</p>}
    <p className="small dim">{t('Past 7 days: {0} of {1} training days rated.',advice.ratedDays,advice.workoutDays)}</p>
    {advice.roughDays>=2 && <p className="small dim">{t('Repeated low readiness in {0} daily check-ins. Review sleep, stress, soreness and energy before progressing.',advice.roughDays)}</p>}
    <p role="status">{
      {pain:t('High joint discomfort reported. Stop aggravating movements; consider professional assessment if symptoms persist or are severe. No change is recommended automatically.'),
      insufficient:t('Rate at least two training days for a useful weekly review.'),
      reduce:t('Repeated soreness, moderate joint discomfort or low readiness: consider fewer sets, or rest if symptoms warrant it.'),
      review:t('Low pump with low soreness and discomfort: review exercise choice and technique first. Pump alone is not a reason to add load or sets.'),
      maintain:t('No repeated high-soreness pattern in the ratings. Maintain the plan for now.')}[advice.kind]
    }</p>
    {!current && advice.kind==='reduce' && <p className="small dim">{t('No unoccupied eligible upcoming routine is available for a safe dated reduction. Review your plan manually.')}</p>}
    {current && <>
      <label>{t('Review an exercise')}<select aria-label={t('Review an exercise')} style={{display:'block',width:'100%',margin:'6px 0'}} value={options.indexOf(current)} onChange={e=>setIndex(Number(e.target.value))}>
        {options.map((o,i)=><option key={o.rid+':'+o.slot} value={i}>{o.name} · {exName(S,o.exercise)}</option>)}
      </select></label>
      <p>{t('For {0} scheduled session(s) in the next seven days: {1} → {2} working sets.',current.days.length,current.from,current.to)}</p>
      <p className="small dim">{current.days.map(d=>fmtDate(d,true)).join(', ')} · {t('Remaining rows from the current prescription:')} {current.target.ex[0].rows.filter(r=>!r.warmup).map(r=>r.w+' '+current.target.unit+' × '+r.r).join(', ')}</p>
      <button type="button" className="btn tinted" onClick={review}>{t('Preview and confirm reduction')}</button>
    </>}
    {!!hints.length && <div>
      <h3>{t('Plateau and deload review')}</h3>
      {hints.map((h,i)=><p key={i} className="small">{h.routine} · {exName(S,h.id)}: {t('{0} stalled sessions',h.stalls)} · {h.kind==='deload'?t('Existing progression proposes a deload.'):t('Consider reviewing the load and recovery.')}</p>)}
    </div>}
  </section><VitalMesocycle S={S} today={today} key={owner}/></>
}
