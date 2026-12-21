import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../lib/i18n.js'
import { weekKey, weekStartOf } from '../lib/format.ts'
import { workoutDay } from '../lib/history.ts'
import { activityStimuli } from '../lib/activities.js'
import { fatigueOf, LB_TO_KG } from '../lib/recovery.ts'
import { loadOfWorkouts, MUSCLE_NAME } from '../lib/muscles.ts'
import { fmtRecoveryShort, recoveryEtas } from '../lib/recovery-view.js'
import { shiftDay } from '../lib/vital-week-preview.js'

export default function VitalRecoveryOverview({ S, today }) {
  const hour = Math.floor(Date.now()/3600000)
  const overview = useMemo(()=>{
    const now=Date.now()
    const workouts=(S.workouts||[]).filter(w=>Array.isArray(w?.entries) && workoutDay(w) && workoutDay(w)<=today)
    const start=weekKey(today,weekStartOf(S))
    const week=loadOfWorkouts(workouts.filter(w=>workoutDay(w)>=start))
    const recent=loadOfWorkouts(workouts.filter(w=>workoutDay(w)>=shiftDay(today,-6)))
    const bw=[...(S.bodyweight||[])].filter(b=>b?.d<=today).sort((a,b)=>a.d.localeCompare(b.d)).at(-1)?.w
    const bodyweightKg=bw>0 ? bw*(S.unit==='lb'?LB_TO_KG:1) : null
    const activities=activityStimuli(S,now)
    return {
      hasEvidence:!!activities.length || Object.values(recent).some(v=>v>0),
      etas:recoveryEtas(fatigueOf(workouts,now,{bodyweightKg,unit:S.unit,activities}),now),
      focus:Object.entries(week).filter(([m,v])=>v>0 && MUSCLE_NAME[m]).sort((a,b)=>b[1]-a[1]).slice(0,3),
    }
  },[S,today,hour])
  return <>
    {overview.hasEvidence ? overview.etas.length ? <ul className="vital-recovery-details">
      {overview.etas.slice(0,4).map(({slug,ms,state})=>
        <li key={slug}><strong>{t(MUSCLE_NAME[slug]||slug)}</strong> · {state==='fatigued'?t('Higher estimated fatigue'):t('Recovering')} · {t('{0} to lower estimated fatigue',fmtRecoveryShort(ms))}</li>)}
    </ul> : <p>{t('No elevated fatigue estimated from recent entries.')}</p>
      : <p>{t('Not enough recent training data for a muscle recovery summary.')}</p>}
    {overview.focus.length>0 && <p>{t('Most trained this week: {0}',overview.focus.map(([m])=>t(MUSCLE_NAME[m])).join(', '))}</p>}
    <p className="small dim">{t('Estimated from logged training and time since activity, not a health measurement or advice to train.')}</p>
    <Link className="btn ghost" to="/stats?section=lifts">{t('Muscle recovery in Stats')}</Link>
  </>
}
