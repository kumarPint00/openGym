import { useState,useMemo } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { Button } from './ui.jsx'
import { activeProfile } from '../lib/equipment.js'
import { equipmentPlan,applyEquipmentPlan } from '../lib/vital-equipment-review.js'
import { exOr } from '../lib/exercises.ts'
import { exerciseNameText } from '../lib/format.ts'
import { t } from '../lib/i18n.js'
export default function EquipmentPlanReview({S}){
 const [preview,setPreview]=useState(null)
 const profile=activeProfile(S)
 const plan=useMemo(()=>equipmentPlan(S),[S])
 if(!profile||(!plan.swaps.length&&!plan.unresolved.length&&!preview))return null
 const finish=()=>{
  const rows=preview.swaps
  let ok=false;useStore.getState().update(s=>{ok=applyEquipmentPlan(s,rows)})
  setPreview(null)
  const toast=useUI.getState().toast
  if(!ok){toast(t('Plan or gym changed. Review again.'));return}
  toast(t('Equipment adaptations saved'),{action:t('Undo'),onAction:()=>{let restored=false;useStore.getState().update(s=>{restored=applyEquipmentPlan(s,rows,true)});useUI.getState().toast(restored?t('Original movements restored'):t('A planned movement changed. Undo was not applied.'))}})
 }
 return <div className="card"><strong>{t('Adapt routines to your equipment')}</strong>
 <p>{profile.name} · {plan.swaps.length} {t('eligible swaps')} · {plan.unresolved.length} {t('need manual review')}</p>
 {!preview?<Button onClick={()=>setPreview(plan)}>{t('Preview equipment adaptations')}</Button>:<>
 <p className="small dim">{t('Review proposed alternatives for all saved routines. No past workouts or active session will be edited. Replacement loads are their own; confirm technique and available setup.')}</p>
 {preview.swaps.map(row=><div className="card" key={`${row.routineId}:${row.index}`}><strong>{row.routineName}</strong><p>{exerciseNameText(exOr(row.before.id))} → {exerciseNameText(exOr(row.after.id))}</p></div>)}
 {preview.unresolved.map(row=><p className="small" key={`${row.routineId}:${row.index}`}>{row.routineName}: {exerciseNameText(exOr(row.before.id))} · {t('No safe equivalent established')}</p>)}
 <Button disabled={!preview.swaps.length} onClick={finish}>{t('Apply equipment adaptations')}</Button><Button variant="ghost" onClick={()=>setPreview(null)}>{t('Cancel')}</Button>
 </>}
 </div>
}
