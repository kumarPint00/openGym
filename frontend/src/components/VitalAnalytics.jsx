import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { fmtDate, fmtNum } from '../lib/format.ts'
import { loadedExposures, wellnessTrainingDays } from '../lib/vital-analytics.js'
import { weeklyMuscleSets } from '../lib/muscle-targets.js'
import { readJournal } from '../lib/vital-wellness.js'
import { MOBILE } from '../lib/mobile.js'
import { isOn } from '../lib/modules.js'
import { loadHealth, onHealthChange, healthCaps } from '../lib/health-sync.js'
import { vitalsReadable } from '../lib/health-caps.ts'
import './VitalAnalytics.css'

const rounded = n => fmtNum(Math.round(n*10)/10)
const exp = (v, suffix) => v.sets ? rounded(v.total)+' '+suffix : t('Not tracked')
function ExposureCard({ S, current, previous }) {
  const [a,b] = useMemo(() => [loadedExposures(S,current.from,current.to),loadedExposures(S,previous.from,previous.to)], [S.workouts,S.unit,current.from,current.to,previous.from,previous.to])
  return <section className="card vital-analytics" aria-labelledby="vital-loaded-exposure">
    <h2 id="vital-loaded-exposure">{t('Carry and hold exposure')}</h2>
    <p className="small dim">{t('Completed loaded sets only, in metric units. These are separate from rep-based training volume, not work or calories.')}</p>
    <dl className="vital-you-metrics">
      {[[t('Load × distance'),'distance','kg·m'],[t('Load × time'),'time','kg·s']].map(([name,key,unit])=>
        <div className="vital-you-metric" key={key}><dt>{name}</dt>
          <dd><strong>{exp(a[key],unit)}</strong><small>{t('{0} completed loaded sets',a[key].sets)}</small>
            <small>{t('Previous period: {0}',exp(b[key],unit))}</small></dd>
        </div>)}
    </dl>
  </section>
}

function MuscleRadar({ S, today }) {
  const rows = useMemo(()=>weeklyMuscleSets(S,today),[S.workouts,S.muscleTargets,S.weekStart,today])
  const cap = Math.max(1,...rows.flatMap(r=>[r.hi,r.sets]))
  const point = (i, r) => { const angle = i*Math.PI*2/rows.length-Math.PI/2; return [170+100*r*Math.cos(angle),170+100*r*Math.sin(angle)] }
  const points = (fn)=>rows.map((row,i)=>point(i,fn(row)).join(',')).join(' ')
  return <section className="card vital-analytics" aria-labelledby="vital-muscle-radar">
    <h2 id="vital-muscle-radar">{t('Weekly muscle-volume radar')}</h2>
    <p className="small dim">{t('Current calendar week. Completed muscle-weighted work sets versus your configured weekly landmarks. The targets are planning estimates, not a medical recommendation.')}</p>
    <figure className="vital-radar">
      <svg viewBox="0 0 340 340" role="img" aria-label={t('Radar of weekly muscle sets, exact values in the table below')}>
        {[.25,.5,.75,1].map(v=><polygon key={v} points={points(()=>v)} className="vital-radar-grid"/>)}
        {rows.map((row,i)=>{const [x,y]=point(i,1),[tx,ty]=point(i,1.29);return <g key={row.slug}><line x1="170" y1="170" x2={x} y2={y} className="vital-radar-grid"/><text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle" fontSize="8"><title>{t(row.name || row.slug)}</title>{i+1}. {t(row.name || row.slug)}</text></g>})}
        <polygon points={points(r=>r.hi/cap)} className="vital-radar-high"/>
        <polygon points={points(r=>r.lo/cap)} className="vital-radar-low"/>
        <polygon points={points(r=>r.sets/cap)} className="vital-radar-actual"/>
      </svg>
      <figcaption><span className="vital-radar-key">{t('Logged sets')}</span> · {t('Dotted lower target')} · {t('Dashed upper target')} · {t('Scale: {0} sets',rounded(cap))}</figcaption>
    </figure>
    <details><summary>{t('Show muscle landmarks table')}</summary>
      <table className="vital-analytics-table"><thead><tr><th scope="col">{t('Muscle')}</th><th scope="col">{t('Sets')}</th><th scope="col">{t('Target')}</th></tr></thead>
        <tbody>{rows.map((r,i)=><tr key={r.slug}><th scope="row">{i+1}. {t(r.name || r.slug)}</th><td>{rounded(r.sets)}</td><td>{r.lo}–{r.hi}</td></tr>)}</tbody>
      </table>
    </details>
  </section>
}

function WellnessOverlay({ S, current, owner }) {
  const healthEnabled = isOn(S,'health')
  const [device,setDevice] = useState(null)
  const [includeDevice,setIncludeDevice] = useState(false)
  const [unavailable,setUnavailable] = useState(false)
  const {journal,failed} = useMemo(()=>{try {return {journal:readJournal(owner),failed:false}}catch {return {journal:{},failed:true}}},[owner,current.from,current.to,S])
  useEffect(()=>{
    if (!MOBILE || !includeDevice || !healthEnabled) return
    let gone=false, permitted=false
    healthCaps().then(async c=>{
      permitted=vitalsReadable(c)
      const h=await loadHealth()
      if (!gone) { setDevice(permitted && h?.readVitals ? h.vitals : null); setUnavailable(!permitted || !h?.readVitals) }
    }).catch(()=>{if (!gone) {setDevice(null);setUnavailable(true)}})
    const off=onHealthChange(h=>{if (!gone) {setDevice(permitted && h?.readVitals ? h.vitals:null);setUnavailable(!permitted || !h?.readVitals)}})
    return ()=>{gone=true;off()}
  },[includeDevice,healthEnabled,owner])
  const rows = useMemo(()=>wellnessTrainingDays(S,journal,current.from,current.to,includeDevice && healthEnabled ? device : null),[S.workouts,journal,current.from,current.to,includeDevice,device,healthEnabled,S.unit,S.volumeWarmups,S.volumeBodyweight,S.bands,S.bodyweight])
  const maxima = {
    volume:Math.max(1,...rows.map(r=>r.volume||0)),
    kcal:Math.max(1,...rows.map(r=>r.kcal?.value||0)),
    protein:Math.max(1,...rows.map(r=>r.protein?.value||0)),
    sleep:Math.max(1,...rows.map(r=>r.sleep?.minutes||0))
  }
  const cell = (metric,key) => metric ? <><span>{rounded(metric.value)}{metric.partial?'*':''}</span><i aria-hidden="true" style={{width:(100*metric.value/maxima[key])+'%'}} /></> : <span aria-label={t('Not recorded')}>—</span>
  return <section className="card vital-analytics" aria-labelledby="vital-wellness-overlay">
    <h2 id="vital-wellness-overlay">{t('Nutrition and sleep overlay')}</h2>
    <p className="small dim">{t('Compare daily recorded workouts, rep-based volume, food and sleep across the selected period. Bars scale within each column only. Missing values are not zero. No causal or medical conclusions are inferred.')}</p>
    {failed && <p role="status">{t('Local wellness data could not be read. No records were changed.')}</p>}
    {MOBILE && healthEnabled && <label className="vital-device-sleep"><input type="checkbox" checked={includeDevice} onChange={e=>{setIncludeDevice(e.target.checked);if(!e.target.checked)setDevice(null)}} />{t('Include previously permitted sleep data from this device when journal sleep is missing')}</label>}
    {includeDevice && unavailable && <p className="small dim" role="status">{t('Device sleep is not available or enabled in this build. Journal entries are unaffected.')}</p>}
    <details open={rows.length<=7}><summary>{t('Show daily nutrition, sleep and workout data')}</summary>
      <div className="vital-analytics-scroll" role="region" aria-label={t('Daily recorded values')} tabIndex={0}>
        <table className="vital-analytics-table vital-overlay-table"><thead><tr><th scope="col">{t('Day')}</th><th scope="col">{t('Logged workouts')}</th><th scope="col">{t('Volume')} ({S.unit==='lb'?'lb':'kg'})</th><th scope="col">kcal</th><th scope="col">{t('Protein (g)')}</th><th scope="col">{t('Sleep (min)')}</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.day}><th scope="row">{fmtDate(r.day)}</th><td>{r.workouts}</td><td>{cell(r.volume===null?null:{value:r.volume,partial:r.volumeCoverage<r.workouts},'volume')}</td><td>{cell(r.kcal,'kcal')}</td><td>{cell(r.protein,'protein')}</td><td>{r.sleep?<><span>{rounded(r.sleep.minutes)} <small>({r.sleep.source==='journal'?t('Journal'):t('Device')})</small></span><i aria-hidden="true" style={{width:(100*r.sleep.minutes/maxima.sleep)+'%'}}/></>:<span aria-label={t('Not recorded')}>—</span>}</td></tr>)}</tbody>
        </table>
      </div><p className="small dim">{t('* Partial totals: at least one workout lacks a volume measurement or at least one logged food lacks that nutrient. Unlogged foods are not estimated. Manual journal sleep overrides device data, never added to it.')}</p>
    </details>
    <Link className="btn ghost" to="/wellness">{t('Open wellness journal')}</Link>
  </section>
}

export default function VitalAnalytics({ S, today, current, previous }) {
  const owner = useStore(s=>s.user?.id) || 'local'
  return <>
    <ExposureCard S={S} current={current} previous={previous}/>
    <MuscleRadar S={S} today={today}/>
    <WellnessOverlay key={owner} S={S} current={current} owner={owner}/>
  </>
}
