import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { confirmSheet } from '../sheets.jsx'
import { t, exerciseNameFor } from '../lib/i18n.js'
import { EXIDX } from '../lib/exercises.ts'
import { MUSCLES, MUSCLE_NAME } from '../lib/muscles.ts'
import { todayISO, fmtDate } from '../lib/format.ts'
import { configureMesocycle, mesocyclePolicy, mesocycleReview, mesocycleProposal, applyMesocycle, latestMesocycleChange, undoMesocycle } from '../lib/vital-mesocycle.js'
const defaults={enabled:false,muscle:'chest',min:8,max:16,weeks:4}
export default function VitalMesocycle({S,today}){
  const owner=useStore(s=>s.user?.id)
  const [draft,setDraft]=useState(()=>mesocyclePolicy(S)||defaults)
  const review=mesocycleReview(S,today), change=latestMesocycleChange(S)
  const proposed=mesocycleProposal(S,today)
  const toast=useUI.getState().toast
  const valid=Number.isInteger(draft.min)&&draft.min>=1&&draft.min<=20&&Number.isInteger(draft.max)&&draft.max>=draft.min&&draft.max<=30
  // Re-validate inside update against the actual state; same completed week is idempotent.
  useEffect(()=>{
    if(!proposed)return
    const store=useStore.getState()
    if(store.user?.id!==owner)return
    let applied
    store.update(s=>{applied=applyMesocycle(s,proposed,todayISO())})
    if(applied)toast(t('Mesocycle adjustment saved. Review or undo it below.'))
  },[proposed?.end,proposed?.d,proposed?.kind,owner])
  const save=enabled=>{
    const apply=()=>{
      const store=useStore.getState();if(store.user?.id!==owner)return
      store.update(s=>configureMesocycle(s,{...draft,enabled},todayISO()))
      setDraft(d=>({...d,enabled}));toast(t('Mesocycle policy saved'))
    }
    if(enabled)confirmSheet({title:t('Enable automatic mesocycle adjustment?'),message:t('On opening this review, VITAL can add or remove one set in an upcoming dated workout per completed week. Two fully rated low-fatigue weeks are needed to increase; high discomfort stops adjustments. You can disable or undo changes. Set your own volume landmarks.'),confirmText:t('Enable automatic adjustment'),onConfirm:apply})
    else apply()
  }
  const muscle=m=>t(MUSCLE_NAME[m]||m)
  return <section className="card" aria-label={t('Mesocycle regulation')}>
    <h3>{t('Mesocycle regulation')}</h3>
    <p className="small dim">{t('Personal weekly effective-set landmarks, not medical recommendations. Review one muscle focus per block. Completed weeks use logged work sets and post-workout ratings.')}</p>
    <label>{t('Muscle focus')}<select aria-label={t('Muscle focus')} value={draft.muscle} onChange={e=>setDraft(d=>({...d,muscle:e.target.value}))} style={{width:'100%'}}>{MUSCLES.map(m=><option key={m} value={m}>{muscle(m)}</option>)}</select></label>
    <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,margin:'8px 0'}}>
      {['min','max'].map(k=><label key={k}>{k==='min'?t('Minimum weekly sets'):t('Maximum weekly sets')}<input type="number" min={1} max={k==='min'?20:30} value={draft[k]} onChange={e=>setDraft(d=>({...d,[k]:Number(e.target.value)}))} style={{width:'100%'}}/></label>)}
    </div>
    <label>{t('Block length (weeks)')}<select aria-label={t('Block length (weeks)')} value={draft.weeks} onChange={e=>setDraft(d=>({...d,weeks:Number(e.target.value)}))} style={{width:'100%'}}>{[3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>
    <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}>
      <button className="btn tinted" type="button" disabled={!valid} onClick={()=>save(true)}>{t('Save and enable automatic adjustment')}</button>
      <button className="btn ghost" type="button" disabled={!valid} onClick={()=>save(false)}>{t('Save with automatic adjustment off')}</button>
    </div>
    {review&&<>
      <p className="small">{review.p.enabled?t('Automatic adjustment enabled'):t('Automatic adjustment off')} · {muscle(review.p.muscle)} · {t('{0} completed weeks',review.completed)}</p>
      {review.weeks.map((w,i)=><p className="small" key={w.end}>{fmtDate(w.start,true)} – {fmtDate(w.end,true)}: {w.volume} {t('effective sets')} · {w.rated}/{w.days} {t('rated days')}{i===0?' · '+t('Latest completed week'):''}</p>)}
      <p role="status">{{wait:t('Complete the first training week to review your block.'),pain:t('High joint discomfort: no automatic adjustment. Stop aggravating movements and seek assessment if needed.'),insufficient:t('Complete feedback for at least two training days in the full week.'),reduce:t('Fatigue, plateau, upper landmark or scheduled deload week: reduce volume conservatively.'),increase:t('Two low-pump, low-fatigue weeks below your minimum landmark: consider one additional set.'),maintain:t('Keep the planned volume; current evidence does not warrant a change.')}[review.kind]}</p>
    </>}
    {change&&<div><h4>{t('Latest automatic change')}</h4><p>{change.name} · {exerciseNameFor(EXIDX[change.exercise]||{id:change.exercise,n:change.exercise})} · {fmtDate(change.d,true)}: {change.from} → {change.to} {t('sets')} ({change.planned} → {change.after} {t('weekly effective sets')})</p>
      {!change.undone?<button type="button" className="btn tinted" onClick={()=>{const store=useStore.getState();if(store.user?.id!==owner)return;let ok;store.update(s=>{ok=undoMesocycle(s,change)});toast(ok?t('Mesocycle change undone'):t('A reviewed session changed; undo was not applied.'))}}>{t('Undo mesocycle change')}</button>:<p>{t('Mesocycle change undone')}</p>}
    </div>}
  </section>
}
