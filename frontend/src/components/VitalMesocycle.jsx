import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { confirmSheet } from '../sheets.jsx'
import { t, exerciseNameFor } from '../lib/i18n.js'
import { EXIDX } from '../lib/exercises.ts'
import { MUSCLES, MUSCLE_NAME } from '../lib/muscles.ts'
import { todayISO, fmtDate } from '../lib/format.ts'
import { configureMesocycle, mesocyclePolicy, mesocycleReview, mesocyclePreview, mesocycleProposal, applyMesocycle, latestMesocycleChange, undoMesocycle, muscleFeedbackDates, muscleFeedbackOf, saveMuscleFeedback } from '../lib/vital-mesocycle.js'
const defaults={enabled:false,groups:{chest:{min:8,max:16}},weeks:4}
const muscle=m=>t(MUSCLE_NAME[m]||m)
const exercise=id=>exerciseNameFor(EXIDX[id]||{id,n:id})
function Feedback({S,m,today,owner}){
 const days=muscleFeedbackDates(S,today,m),[day,setDay]=useState('')
 const chosen=days.includes(day)?day:days[0]
 return chosen?<MuscleRating key={m+chosen} {...{S,m,chosen,days,setDay,owner}}/>:<p className="small dim">{t('No logged work for this muscle in the last seven days.')}</p>
}
function MuscleRating({S,m,chosen,days,setDay,owner}){
 const [rating,setRating]=useState(()=>muscleFeedbackOf(S,chosen,m)||{pump:0,sore:0,jointPain:0})
 return <>
  <label>{t('Workout day')}<select aria-label={muscle(m)+' '+t('Workout day')} value={chosen} onChange={e=>setDay(e.target.value)} style={{width:'100%'}}>{days.map(d=><option key={d} value={d}>{fmtDate(d,true)}{muscleFeedbackOf(S,d,m)?' ✓':''}</option>)}</select></label>
  <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:5,margin:'8px 0'}}>
  {['pump','sore','jointPain'].map((k,i)=><label key={k}>{[t('Muscle pump'),t('Soreness'),t('Joint discomfort')][i]}<select style={{width:'100%'}} aria-label={muscle(m)+' '+[t('Muscle pump'),t('Soreness'),t('Joint discomfort')][i]} value={rating[k]} onChange={e=>setRating(v=>({...v,[k]:Number(e.target.value)}))}><option value={0}>{t('Not rated')}</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>)}
  </div>
  <button type="button" className="btn tinted" disabled={Object.values(rating).some(n=>n<1||n>5)} onClick={()=>{const store=useStore.getState();if(store.user?.id!==owner)return;let ok;store.update(s=>{ok=saveMuscleFeedback(s,chosen,m,rating,todayISO())});useUI.getState().toast(ok?t('Training feedback saved.'):t('That workout is no longer in this review window.'))}}>{t('Save training feedback')} · {muscle(m)}</button>
 </>
}
function Adjustments({items}){
 return <ul>{items.map(c=><li key={c.rid+'|'+c.d+'|'+c.slot}>{c.name} · {exercise(c.exercise)} · {fmtDate(c.d,true)}: {c.from} → {c.to} {t('sets')} · {Object.entries(c.impacts||{}).map(([m,v])=>muscle(m)+' '+(v>0?'+':'')+v).join(', ')}</li>)}</ul>
}
const reason=kind=>({wait:t('Complete the first training week to review your block.'),pain:t('High joint discomfort: no automatic adjustment. Stop aggravating movements and seek assessment if needed.'),insufficient:t('Complete feedback for at least two training days in the full week.'),reduce:t('Fatigue, plateau, upper landmark or scheduled deload week: reduce volume conservatively.'),increase:t('Two low-pump, low-fatigue weeks below your minimum landmark: consider one additional set.'),maintain:t('Keep the planned volume; current evidence does not warrant a change.')})[kind]
export default function VitalMesocycle({S,today}){
 const owner=useStore(s=>s.user?.id),[draft,setDraft]=useState(()=>mesocyclePolicy(S)||defaults),[add,setAdd]=useState('')
 const review=mesocycleReview(S,today), change=latestMesocycleChange(S), proposed=mesocycleProposal(S,today),preview=mesocyclePreview(S,today)
 const toast=useUI.getState().toast
 const valid=Object.keys(draft.groups).length>0&&Object.values(draft.groups).every(b=>Number.isInteger(b.min)&&b.min>=1&&b.min<=20&&Number.isInteger(b.max)&&b.max>=b.min&&b.max<=30)
 const edit=(m,k,n)=>setDraft(d=>({...d,groups:{...d.groups,[m]:{...d.groups[m],[k]:n}}}))
 const surprise=JSON.stringify(proposed?.changes||[])
 useEffect(()=>{
  if(!proposed)return
  const store=useStore.getState();if(store.user?.id!==owner)return
  let applied;store.update(s=>{applied=applyMesocycle(s,proposed,todayISO())})
  if(applied)toast(t('Mesocycle adjustment saved. Review or undo it below.'))
 },[proposed?.end,surprise,owner])
 const save=enabled=>{
  const apply=()=>{const store=useStore.getState();if(store.user?.id!==owner)return;store.update(s=>configureMesocycle(s,{...draft,enabled},todayISO()));setDraft(d=>({...d,enabled}));toast(t('Mesocycle policy saved'))}
  if(enabled){
   const hypothetical=structuredClone(S);configureMesocycle(hypothetical,{...draft,enabled:true},today)
   const changes=mesocycleProposal(hypothetical,today)?.changes||[]
   confirmSheet({title:t('Enable automatic mesocycle adjustment?'),message:t('On opening this review, VITAL can apply one conservative set change per muscle per completed week, prioritizing fatigue reductions and respecting overlap. Two fully rated low-fatigue weeks are needed to increase. You can disable or undo the batch.')+' '+(changes.length?changes.map(c=>exercise(c.exercise)+' '+fmtDate(c.d,true)+': '+c.from+' → '+c.to).join('; '):t('No immediate change is eligible.')),confirmText:t('Enable automatic adjustment'),onConfirm:apply})
  }else apply()
 }
 return <section className="card" aria-label={t('Mesocycle regulation')}>
  <h3>{t('Mesocycle regulation')}</h3>
  <p className="small dim">{t('Personal weekly effective-set landmarks, not medical recommendations. Set independent muscle targets and feedback; overlaps are resolved conservatively.')}</p>
  {Object.entries(draft.groups).map(([m,b])=><div key={m} className="card" aria-label={muscle(m)+' '+t('landmarks')}>
   <h4>{muscle(m)}</h4>
   <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,margin:'8px 0'}}>
    {['min','max'].map(k=><label key={k}>{k==='min'?t('Minimum weekly sets'):t('Maximum weekly sets')}<input aria-label={muscle(m)+' '+(k==='min'?t('Minimum weekly sets'):t('Maximum weekly sets'))} type="number" min={1} max={k==='min'?20:30} value={b[k]} onChange={e=>edit(m,k,Number(e.target.value))} style={{width:'100%'}}/></label>)}
   </div>
   <button type="button" className="btn ghost" onClick={()=>setDraft(d=>{const groups={...d.groups};delete groups[m];return {...d,groups}})}>{t('Remove muscle focus')} · {muscle(m)}</button>
  </div>)}
  <label>{t('Add muscle focus')}<select aria-label={t('Add muscle focus')} value={add} onChange={e=>setAdd(e.target.value)} style={{width:'100%'}}><option value="">{t('Select muscle')}</option>{MUSCLES.filter(m=>!draft.groups[m]).map(m=><option key={m} value={m}>{muscle(m)}</option>)}</select></label>
  <button type="button" className="btn tinted" disabled={!add||!!draft.groups[add]} onClick={()=>{setDraft(d=>({...d,groups:{...d.groups,[add]:{min:8,max:16}}}));setAdd('')}}>{t('Add muscle')}</button>
  <label>{t('Block length (weeks)')}<select aria-label={t('Block length (weeks)')} value={draft.weeks} onChange={e=>setDraft(d=>({...d,weeks:Number(e.target.value)}))} style={{width:'100%'}}>{[3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>
  <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}>
   <button className="btn tinted" type="button" disabled={!valid} onClick={()=>save(true)}>{t('Save and enable automatic adjustment')}</button>
   <button className="btn ghost" type="button" disabled={!valid} onClick={()=>save(false)}>{t('Save with automatic adjustment off')}</button>
  </div>
  {review&&<>
   <p className="small">{review.p.enabled?t('Automatic adjustment enabled'):t('Automatic adjustment off')} · {t('{0} completed weeks',review.completed)}</p>
   {Object.entries(review.groups).map(([m,g])=><details key={m} open><summary>{muscle(m)} · {g.min}–{g.max} {t('effective sets')}</summary>
    <Feedback key={m} {...{S,m,today,owner}}/>
    {g.weeks.map((w,i)=><p className="small" key={w.end}>{fmtDate(w.start,true)} – {fmtDate(w.end,true)}: {w.volume} {t('effective sets')} · {w.rated}/{w.days} {t('rated days')}{i===0?' · '+t('Latest completed week'):''}</p>)}
    <p role="status">{reason(g.kind)}</p>
    {preview?.planned&&<p>{t('Upcoming weekly effective sets')}: {preview.planned[m]} → {preview.after[m]}</p>}
   </details>)}
   {!!preview?.changes.length&&<><h4>{t('Proposed adjustment batch')}</h4><Adjustments items={preview.changes}/></>}
   {!!preview?.blockers.length&&<details><summary>{t('Blocked or protected changes')} ({preview.blockers.length})</summary><ul>{preview.blockers.map((b,i)=><li key={i}>{typeof b==='string'?t(b):[b.muscle&&muscle(b.muscle),b.routine,b.exercise&&exercise(b.exercise),b.d&&fmtDate(b.d,true),t(b.reason)].filter(Boolean).join(' · ')}</li>)}</ul></details>}
  </>}
  {change&&<div><h4>{t('Latest automatic change')}</h4>
   {change.adjustments?<Adjustments items={change.adjustments}/>:<p>{change.name} · {exercise(change.exercise)} · {fmtDate(change.d,true)}: {change.from} → {change.to} {t('sets')}</p>}
   {!change.undone?<button type="button" className="btn tinted" onClick={()=>{const store=useStore.getState();if(store.user?.id!==owner)return;let ok;store.update(s=>{ok=undoMesocycle(s,change)});toast(ok?t('Mesocycle change undone'):t('A reviewed session changed; undo was not applied.'))}}>{t('Undo mesocycle change')}</button>:<p>{t('Mesocycle change undone')}</p>}
  </div>}
 </section>
}
