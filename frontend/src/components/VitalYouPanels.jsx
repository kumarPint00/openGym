import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { t,tn } from '../lib/i18n.js'
import { exerciseNameText,fmtDate,fmtDur,fmtNum,fmtVol,fmtWeight,weekKey,weekStartOf } from '../lib/format.ts'
import { EXIDX,allExercises } from '../lib/exercises.ts'
import { performedExercises,weighDays } from '../lib/vital-personal-hub.js'
import { e1rmSeries } from '../lib/onerm.ts'
import { workoutDay,workoutDuration,sessionVolume,workSetsDone } from '../lib/history.ts'
import { exerciseHistorySheet,workoutDetailSheet,bwSheet,goalSheet,weighInsSheet,calendarSheet,logPastWorkoutSheet } from '../sheets.jsx'
import { measurementLogSheet,manageMeasurementsSheet } from '../views/Measurements.jsx'
import { measurementSeries,measurementUnit,measurementUnitLabel,lengthUnitOf,MEASUREMENT_FIELDS } from '../lib/measurements.js'
import { isOn } from '../lib/modules.js'
import { readJournal } from '../lib/vital-wellness.js'
import { activityStimuli } from '../lib/activities.js'
import { fatigueOf,LB_TO_KG } from '../lib/recovery.ts'
import { fatigueStateOf, recoveryEtas,fmtRecoveryShort } from '../lib/recovery-view.js'
import { loadOfWorkouts,MUSCLES,MUSCLE_NAME,rankOf } from '../lib/muscles.ts'
import { shiftDay } from '../lib/vital-week-preview.js'
import { Thumb } from './Media.jsx'
import BodyMap,{BodyMapLegend} from './BodyMap.jsx'
import LineChart from './LineChart.jsx'
import Icon from './Icon.jsx'

const round=n=>Math.round(n*10)/10
const duration=w=>workoutDuration(w)>0?(workoutDuration(w)<60000?t('Under a minute'):fmtDur(workoutDuration(w))):t('Not tracked')
const realVol=w=>Array.isArray(w.entries)||w.vol!=null&&Number.isFinite(+w.vol)
function MiniTrend({values}) {
  if(!values.length)return <span className="small dim">{t('No estimate yet')}</span>
  // A single estimate is a single point, not an invented improving line.
  const lo=Math.min(...values),hi=Math.max(...values),dy=hi-lo||1
  const xy=values.map((v,i)=>[(values.length===1?50:4+i*92/(values.length-1)),35-(v-lo)*30/dy])
  return <svg className="vital-mini-trend" viewBox="0 0 100 40" role="img" aria-label={t('Recorded trend')}>
    {xy.length>1&&<polyline points={xy.map(p=>p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}
    <circle cx={xy.at(-1)[0]} cy={xy.at(-1)[1]} r="3" fill="currentColor"/>
  </svg>
}
export function VitalExerciseProgress({S,compact=false}) {
  const [query,setQuery]=useState(''),[sort,setSort]=useState('recent'),[limit,setLimit]=useState(24)
  const rows=useMemo(()=>performedExercises(S),[S.workouts])
  const known=useMemo(()=>new Map(allExercises(S).map(e=>[e.id,e])),[S.customEx,S.exMerged])
  const filtered=rows.map(r=>({...r,ex:known.get(r.id)||EXIDX[r.id]||r.source})).filter(r=>exerciseNameText(r.ex).toLowerCase().includes(query.trim().toLowerCase()))
  if(sort==='name')filtered.sort((a,b)=>exerciseNameText(a.ex).localeCompare(exerciseNameText(b.ex)))
  if(sort==='sets')filtered.sort((a,b)=>b.sets-a.sets||b.date.localeCompare(a.date))
  const visible=filtered.slice(0,compact?3:limit)
  return <section className="card vital-you-overview" aria-label={t('Exercise progress')}>
    <h2>{compact?t('Recent personal records'):t('Exercise progress')}</h2>
    {!compact&&<div className="vital-hub-actions"><label>{t('Search exercises')}<input className="input" value={query} onChange={e=>{setQuery(e.target.value);setLimit(24)}} placeholder={t('Search exercises')}/></label><label>{t('Sort')}<select className="input" value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">{t('Recently performed')}</option><option value="name">{t('Name')}</option><option value="sets">{t('Completed sets')}</option></select></label></div>}
    {visible.map(r=>{
      const series=e1rmSeries(S,r.id).filter(p=>Number.isFinite(p.y)&&p.y>0).sort((a,b)=>a.t-b.t)
      const latest=series.at(-1),prev=series.at(-2),shown=compact&&series.length?series.reduce((a,b)=>a.y>=b.y?a:b):latest
      return <button key={r.id} className="vital-exercise-progress-row" type="button" onClick={()=>exerciseHistorySheet(r.id)}>
        <Thumb ex={r.ex}/><span className="vital-exercise-progress-title"><strong>{exerciseNameText(r.ex)}</strong>
          <small>{fmtDate(r.date,true)} · {tn('{0} completed set','{0} completed sets',r.sets)}</small>
          {shown&&<small>{compact?t('Best estimated 1RM'):t('Estimated 1RM')}: {fmtWeight(round(shown.y),S.unit||'kg')}{!compact&&prev&&latest.y!==prev.y&&' · '+(latest.y>prev.y?'+':'')+fmtWeight(round(latest.y-prev.y),S.unit||'kg')}</small>}</span>
        <MiniTrend values={series.slice(-12).map(p=>p.y)}/>
      </button>
    })}
    {!visible.length&&<p>{query?t('No matching logged exercises.'):t('Log your first exercise to see its history here.')}</p>}
    {!compact&&visible.length<filtered.length&&<button className="btn ghost" onClick={()=>setLimit(n=>n+24)}>{t('Show more')}</button>}
    <Link className="btn ghost" to="/stats?section=lifts">{t('Detailed exercise statistics')}</Link>
  </section>
}
export function VitalMeasurePane({S,today,owner}){
  const weights=(S.bodyweight||[]).filter(b=>Number(b.w)>0&&b.d<=today).sort((a,b)=>a.d.localeCompare(b.d))
  const [range,setRange]=useState(90),[expanded,setExpanded]=useState(false)
  const last=weights.at(-1),prev=weights.at(-2)
  const cutoff=shiftDay(today,-(range-1)),points=weights.filter(b=>range===0||b.d>=cutoff).map(b=>({t:new Date(b.d+'T12:00:00').getTime(),d:b.d,y:+b.w}))
  const days=weighDays(S,today)
  const fields=[...MEASUREMENT_FIELDS.filter(f=>['waist','chest','bodyFat','hips','neck','upperArmLeft','upperArmRight'].includes(f.key)),...(S.customMeasurements||[]).map(f=>({key:'other:'+f.id,label:f.name,unit:f.unit}))]
  const listed=expanded?fields:fields.slice(0,3)
  let kcal=null
  try{const foods=readJournal(owner)?.[today]?.foods||[];const recorded=foods.filter(f=>f.kcal!==null&&f.kcal!==''&&Number.isFinite(Number(f.kcal)));if(recorded.length&&recorded.length===foods.length)kcal=recorded.reduce((sum,f)=>sum+Number(f.kcal),0)}catch{}
  if(!isOn(S,'body'))return <section className="card"><h2>{t('Measurements')}</h2><p>{t('Turn on body measurements in Settings to track your measurements.')}</p><Link to="/settings/modules" className="btn tinted">{t('Settings')}</Link></section>
  return <>
    <section className="card vital-you-overview"><h2>{t('Weight and weigh-ins')}</h2>
      <div className="vital-measure-grid"><article className="vital-mini-card"><h3>{t('Current weight')}</h3><strong className="vital-measure-number">{last?fmtWeight(+last.w,S.unit||'kg'):'—'}</strong>
        {S.targetW>0&&<small>{t('Goal')}: {fmtWeight(S.targetW,S.unit||'kg')}</small>}
        <button type="button" className="btn tinted" onClick={()=>goalSheet()}>{t('Set goal')}</button></article>
        <article className="vital-mini-card"><h3>{t('Weigh-in')}</h3><small>{t('Last 30 days')} · {days.filter(x=>x.logged).length}/30</small><div className="vital-weigh-days" aria-label={t('Weigh-in activity in the last 30 days')}>{days.map(d=><span key={d.date} className={d.logged?'logged':''} title={fmtDate(d.date)+': '+(d.logged?t('Logged'):t('Not logged'))}/>)}</div><button type="button" className="btn tinted" onClick={()=>bwSheet()}>{t('Log weight')}</button></article></div>
      <h3>{t('Weight progress')}</h3><div className="vital-you-period" role="group" aria-label={t('Weight progress range')}>{[30,90,365].map(x=><button className={'btn '+(range===x?'primary':'ghost')} key={x} type="button" aria-pressed={range===x} onClick={()=>setRange(x)}>{t('{0} days',x)}</button>)}</div>
      <LineChart points={points} h={145} goal={S.targetW>0?S.targetW:null} unit={S.unit||'kg'} ariaLabel={t('Weight progress')}/>
      {last&&prev&&<p>{t('Since previous weigh-in')}: {last.w>prev.w?'+':''}{fmtWeight(round(last.w-prev.w),S.unit||'kg')}</p>}
      <button type="button" className="btn ghost" onClick={()=>weighInsSheet()}>{t('Weigh-in history')}</button>
    </section>
    <section className="card vital-you-overview"><h2>{t('Body measurements')}</h2>
      <div className="vital-measure-grid">{listed.map(f=>{const samples=measurementSeries(S,f.key).sort((a,b)=>a.t-b.t),latest=samples.at(-1),unit=measurementUnitLabel(measurementUnit(lengthUnitOf(S),f));return <article className="vital-mini-card" key={f.key}><h3>{t(f.label)}</h3><strong className="vital-measure-number">{latest?fmtNum(latest.y)+' '+unit:'—'}</strong>{latest&&<small>{fmtDate(latest.d)}</small>}<MiniTrend values={samples.slice(-12).map(p=>p.y)}/><button type="button" className="btn tinted" onClick={()=>measurementLogSheet()}>{t('Add measurement')}</button></article>})}</div>
      <div className="vital-hub-actions"><button type="button" className="btn ghost" onClick={()=>setExpanded(x=>!x)}>{expanded?t('Show less'):t('See all')}</button><button type="button" className="btn tinted" onClick={()=>manageMeasurementsSheet()}>{t('Custom measurements')}</button></div>
      <Link className="btn ghost" to="/measurements">{t('Full measurement history')}</Link>
      <Link className="btn ghost" to="/progress-photos">{t('Progress photos')}</Link>
    </section>
    {isOn(S,'health')&&<section className="card vital-you-overview"><h2>{t('Calories and wellness')}</h2><p>{kcal==null?t('Review your recorded nutrition, sleep and health data.'):fmtNum(kcal)+' kcal'}</p><Link className="btn tinted" to="/wellness">{t('Open wellness journal')}</Link></section>}
  </>
}
export function VitalHistoryPane({S,compact=false}){
  const [limit,setLimit]=useState(12)
  const sessions=[...(S.workouts||[])].sort((a,b)=>String(workoutDay(b)||'').localeCompare(String(workoutDay(a)||''))||(Number(b.start)||0)-(Number(a.start)||0))
  const shown=sessions.slice(0,compact?3:limit)
  return <section className="card vital-you-overview" aria-label={t('Workout history')}>
    <h2>{compact?t('Recent workouts'):t('Workout history')}</h2>
    {!shown.length&&<p>{t('No workouts yet. Your first one will land here.')}</p>}
    {shown.map((w,i)=><button type="button" className="vital-hub-workout" key={w.id||i} onClick={()=>workoutDetailSheet(w)}>
      <div className="vital-hub-workout-head"><strong>{w.name||t('Workout')}</strong><small>{workoutDay(w)?fmtDate(workoutDay(w),true):t('Unknown date')}</small></div>
      <div className="vital-hub-workout-stats"><span><small>{t('Duration')}</small><b>{duration(w)}</b></span><span><small>{t('Volume')}</small><b>{realVol(w)?fmtVol(sessionVolume(w,S),S.unit||'kg'):t('Not tracked')}</b></span><span><small>{t('Records')}</small><b>{Array.isArray(w.prs)?w.prs.length:'—'}</b></span></div>
      {w.entries?.length>0&&<div className="vital-hub-workout-exercises">{w.entries.slice(0,3).map((e,index)=>{const ex=EXIDX[e.id]||e.exercise||e.ex;return <div key={e.id+':'+index}>{ex&&<Thumb ex={ex}/>}<span>{ex?exerciseNameText(ex):e.name||e.id}</span></div>})}</div>}
    </button>)}
    {!compact&&shown.length<sessions.length&&<button className="btn ghost" onClick={()=>setLimit(n=>n+12)}>{t('Show more')}</button>}
    <div className="vital-hub-actions"><Link className="btn tinted" to="/history">{t('Full workout history')}</Link>{!compact&&<button type="button" className="btn ghost" onClick={()=>logPastWorkoutSheet()}>{t('Log a past workout')}</button>}</div>
  </section>
}
export function VitalMuscleSnapshot({S,today}){
  const [more,setMore]=useState(false),[chosen,setChosen]=useState(null)
  const now=Date.now()
  const summary=useMemo(()=>{
    const workouts=(S.workouts||[]).filter(w=>workoutDay(w)&&workoutDay(w)<=today)
    const current=loadOfWorkouts(workouts.filter(w=>workoutDay(w)>=weekKey(today,weekStartOf(S))))
    const recent=loadOfWorkouts(workouts.filter(w=>workoutDay(w)>=shiftDay(today,-6)))
    const activities=activityStimuli(S,now),bw=[...(S.bodyweight||[])].filter(b=>b.d<=today).sort((a,b)=>a.d.localeCompare(b.d)).at(-1)?.w
    const fatigue=fatigueOf(workouts,now,{bodyweightKg:bw>0?bw*(S.unit==='lb'?LB_TO_KG:1):null,unit:S.unit,activities})
    const eta=new Map(recoveryEtas(fatigue,now).map(x=>[x.slug,x]))
    const rows=MUSCLES.map(slug=>({slug,value:fatigue[slug]||0,evidence:(recent[slug]||0)>0||(fatigue[slug]||0)>0,eta:eta.get(slug)})).sort((a,b)=>b.value-a.value)
    return {current,rows,has:rows.some(r=>r.evidence)}
  },[S,today,Math.floor(now/3600000)])
  return <section className="card vital-you-overview" aria-label={t('Muscle recovery and training balance')}>
    <h2>{t('Muscle recovery')}</h2><p className="small dim">{t('Estimated from logged training. Not a measured recovery score or a recommendation to train.')}</p>
    {!summary.has&&<p>{t('Not enough recent training data for a muscle recovery summary.')}</p>}
    <div className="vital-recovery-cards">{(more?summary.rows:summary.rows.slice(0,6)).map(r=><button type="button" className={'vital-recovery-cell '+fatigueStateOf(r.value)} key={r.slug} aria-pressed={chosen===r.slug} onClick={()=>setChosen(r.slug)}>
      <strong>{t(MUSCLE_NAME[r.slug]||r.slug)}</strong><span>{r.evidence?t('Model estimate: {0}%',Math.round(100*(1-r.value))):t('No recent data')}</span>{r.eta&&<small>{t('{0} to lower estimated fatigue',fmtRecoveryShort(r.eta.ms))}</small>}</button>)}</div>
    <button type="button" className="btn ghost" onClick={()=>setMore(v=>!v)}>{more?t('Show less'):t('View all muscles')}</button>
    <h3>{t('This week')}</h3><p>{t('Explore the muscles you trained this week.')}</p>
    <BodyMap load={summary.current} hits={rankOf(summary.current).worked} body={S.body} selected={chosen} onMuscle={setChosen}/>
    <BodyMapLegend/>{chosen&&<p role="status">{t(MUSCLE_NAME[chosen]||chosen)} · {t('{0} weighted sets',round(summary.current[chosen]||0))}</p>}
    <Link className="btn ghost" to="/stats?section=lifts">{t('Detailed muscle statistics')}</Link>
    <button type="button" className="btn tinted" onClick={()=>calendarSheet()}>{t('Open workout calendar')}</button>
  </section>
}
