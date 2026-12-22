import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { fmtDate, fmtNum } from '../lib/format.ts'
import { loadedExposures, wellnessTrainingDays, wellnessAssociations, wellnessCoverage, wellnessRange } from '../lib/vital-analytics.js'
import { weeklyMuscleSets } from '../lib/muscle-targets.js'
import { shiftDay } from '../lib/vital-week-preview.js'
import { readJournal } from '../lib/vital-wellness.js'
import { MOBILE } from '../lib/mobile.js'
import { isOn } from '../lib/modules.js'
import { loadHealth, onHealthChange, healthCaps, healthStatus } from '../lib/health-sync.js'
import { canRead, nutritionReadable } from '../lib/health-caps.ts'
import { SamsungHealthDashboardView, useSamsungHealth } from './SamsungHealth.jsx'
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
  const prior=useMemo(()=>weeklyMuscleSets(S,shiftDay(today,-7)),[S.workouts,S.muscleTargets,S.weekStart,today])
  const cap = Math.max(1,...rows.flatMap(r=>[r.hi,r.sets]))
  const point = (i, r) => { const angle = i*Math.PI*2/rows.length-Math.PI/2; return [170+100*r*Math.cos(angle),170+100*r*Math.sin(angle)] }
  const points = (fn)=>rows.map((row,i)=>point(i,fn(row)).join(',')).join(' ')
  return <section className="card vital-analytics" aria-labelledby="vital-muscle-radar">
    <h2 id="vital-muscle-radar">{t('Weekly muscle-volume radar')}</h2>
    <p className="small dim">{t('Current calendar week to date. Completed muscle-weighted work sets versus configured weekly landmarks; measured against the last full week in the table. Targets are planning estimates, not a medical recommendation.')}</p>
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
      <div className="vital-analytics-scroll"><table className="vital-analytics-table"><thead><tr><th scope="col">{t('Muscle')}</th><th scope="col">{t('Sets')}</th><th scope="col">{t('Last week')}</th><th scope="col">{t('Target')}</th><th scope="col">{t('Status')}</th></tr></thead>
        <tbody>{rows.map((r,i)=><tr key={r.slug}><th scope="row">{i+1}. {t(r.name || r.slug)}</th><td>{rounded(r.sets)}</td><td>{rounded(prior[i].sets)}</td><td>{r.lo}–{r.hi}</td><td>{t({below:'Below',in:'In range',above:'Above'}[r.status])}</td></tr>)}</tbody>
      </table></div>
    </details>
  </section>
}

function WellnessOverlay({ S, current, owner, samsung }) {
  const healthEnabled = isOn(S,'health')
  const [device,setDevice] = useState(null)
  const [selectedSource,setSource]=useState(null)
  const source=selectedSource || (samsung?'samsung':'health')
  const [includeDevice,setIncludeDevice] = useState(true)
  const [nutrition,setNutrition] = useState(null)
  const [unavailable,setUnavailable] = useState(false)
  const [horizon,setHorizon] = useState('selected')
  const [page,setPage] = useState(0)
  const {journal,failed} = useMemo(()=>{try {return {journal:readJournal(owner),failed:false}}catch {return {journal:{},failed:true}}},[owner,current.from,current.to,S])
  useEffect(()=>{
    if (!MOBILE || !includeDevice || !healthEnabled) return
    let gone=false, permitted=false, foodPermitted=false
    const update=h=>{
      if(gone)return
      setDevice(permitted && h?.readVitals ? h.vitals : null)
      setNutrition(foodPermitted && h?.readNutrition ? h.nutrition : null)
      setUnavailable(!(permitted&&h?.readVitals) && !(foodPermitted&&h?.readNutrition))
    }
    Promise.all([healthCaps(),healthStatus(),loadHealth()]).then(([c,status,h])=>{
      permitted=canRead(c,'sleep') && status.status==='available' && (status.platform==='ios'||status.read?.sleep!==false)
      foodPermitted=nutritionReadable(c) && status.status==='available' && (status.platform==='ios'||status.read?.nutrition===true)
      update(h)
    }).catch(()=>{if(!gone){setDevice(null);setNutrition(null);setUnavailable(true)}})
    const off=onHealthChange(update)
    return ()=>{gone=true;off()}
  },[includeDevice,healthEnabled,owner])
  const activeDevice=includeDevice && healthEnabled ? source==='samsung'?samsung:device : null
  const activeNutrition=includeDevice && healthEnabled ? source==='samsung'?samsung:nutrition : null
  const from=horizon==='selected'?current.from:wellnessRange(current.to,horizon,S.workouts,journal,{days:{...activeDevice?.days,...activeNutrition?.days}})
  const rows = useMemo(()=>wellnessTrainingDays(S,journal,from,current.to,activeDevice,activeNutrition),[S.workouts,journal,from,current.to,activeDevice,activeNutrition,S.unit,S.volumeWarmups,S.volumeBodyweight,S.bands,S.bodyweight])
  const dataCoverage=wellnessCoverage(rows)
  const associations=wellnessAssociations(rows)
  const windowPage=Math.min(page,Math.max(0,Math.ceil(rows.length/84)-1))
  const visibleRows=rows.slice(Math.max(0,rows.length-(windowPage+1)*84),rows.length-windowPage*84)
  const maxima = {
    volume:Math.max(1,...rows.map(r=>r.volume||0)),
    kcal:Math.max(1,...rows.map(r=>r.kcal?.value||0)),
    protein:Math.max(1,...rows.map(r=>r.protein?.value||0)),
    carbs:Math.max(1,...rows.map(r=>r.carbs?.value||0)),fat:Math.max(1,...rows.map(r=>r.fat?.value||0)),
    sleep:Math.max(1,...rows.map(r=>r.sleep?.minutes||0))
  }
  const cell = (metric,key) => metric ? <><span>{rounded(metric.value)}{metric.partial?'*':''}{metric.source==='device'&&<small> ({source==='samsung'?t('Samsung Health'):t('Device')})</small>}</span><i aria-hidden="true" style={{width:(100*metric.value/maxima[key])+'%'}} /></> : <span aria-label={t('Not recorded')}>—</span>
  return <section className="card vital-analytics" aria-labelledby="vital-wellness-overlay">
    <h2 id="vital-wellness-overlay">{t('Nutrition and sleep overlay')}</h2>
    <p className="small dim">{t('Compare daily recorded workouts, rep-based volume, food and sleep across the selected period. Bars scale within each column only. Missing values are not zero. No causal or medical conclusions are inferred.')}</p>
    <label>{t('Overlay period')}<select value={horizon} onChange={e=>{setHorizon(e.target.value);setPage(0)}}>{[['selected','Selected training period'],['7','7 days'],['28','28 days'],['365','365 days'],['all','All time']].map(([value,label])=><option value={value} key={value}>{t(label)}</option>)}</select></label>
    <p className="small dim">{fmtDate(from)} – {fmtDate(current.to)}</p>
    <p>{t('Coverage over {0} days: complete logged workout volume {1}; sleep {2}; calories {3}; protein {4}.',dataCoverage.days,dataCoverage.volume,dataCoverage.sleep,dataCoverage.kcal,dataCoverage.protein)}</p>
    <p>{t('Recorded carbohydrates')}: {dataCoverage.carbs} / {dataCoverage.days} · {t('Recorded fat')}: {dataCoverage.fat} / {dataCoverage.days}</p>
    <details><summary>{t('Recorded wellness associations')}</summary>
      <p className="small dim">{t('Pearson correlation of same-day logged volume with each wellness metric, only on workout days with complete recorded values (at least 10 paired days and nonconstant data). Complete means the entered records have values, not that all intake or activity was logged. Association does not establish causation.')}</p>
      <table className="vital-analytics-table"><thead><tr><th scope="col">{t('Metric')}</th><th scope="col">{t('Paired days')}</th><th scope="col">{t('Correlation')}</th></tr></thead><tbody>{associations.map(a=><tr key={a.key}><th scope="row">{t({sleep:'Sleep',kcal:'Calories',protein:'Protein',carbs:'Carbohydrates',fat:'Fat'}[a.key])}</th><td>{a.n}</td><td>{a.r===null?t('Insufficient data'):a.r.toFixed(2)}</td></tr>)}</tbody></table>
    </details>
    {failed && <p role="status">{t('Local wellness data could not be read. No records were changed.')}</p>}
    {MOBILE && healthEnabled && <label className="vital-device-sleep"><input type="checkbox" checked={includeDevice} onChange={e=>{setIncludeDevice(e.target.checked);if(!e.target.checked){setDevice(null);setNutrition(null)}}} />{t('Include sleep and nutrition from health apps enabled in Settings when journal entries are absent')}</label>}
    {includeDevice && samsung && <label>{t('Device data source')}<select value={source} onChange={e=>setSource(e.target.value)}><option value="health">{t('Health app totals')}</option><option value="samsung">{t('Samsung Health only')}</option></select></label>}
    {includeDevice && (source==='health'?unavailable:!samsung) && <p className="small dim" role="status">{t('Device sleep or nutrition reads are not enabled or available. Enable separately in Settings. Journal entries are unaffected.')}</p>}
    <details open={rows.length<=7}><summary>{t('Show daily nutrition, sleep and workout data')}</summary>
      <div className="vital-analytics-scroll" role="region" aria-label={t('Daily recorded values')} tabIndex={0}>
        <table className="vital-analytics-table vital-overlay-table"><thead><tr><th scope="col">{t('Day')}</th><th scope="col">{t('Logged workouts')}</th><th scope="col">{t('Volume')} ({S.unit==='lb'?'lb':'kg'})</th><th scope="col">kcal</th><th scope="col">{t('Protein (g)')}</th><th scope="col">{t('Carbs (g)')}</th><th scope="col">{t('Fat (g)')}</th><th scope="col">{t('Sleep (min)')}</th></tr></thead>
        <tbody>{visibleRows.map(r=><tr key={r.day}><th scope="row">{fmtDate(r.day)}</th><td>{r.workouts}</td><td>{cell(r.volume===null?null:{value:r.volume,partial:r.volumeCoverage<r.workouts},'volume')}</td><td>{cell(r.kcal,'kcal')}</td><td>{cell(r.protein,'protein')}</td><td>{cell(r.carbs,'carbs')}</td><td>{cell(r.fat,'fat')}</td><td>{r.sleep?<><span>{rounded(r.sleep.minutes)} <small>({r.sleep.source==='journal'?t('Journal'):source==='samsung'?t('Samsung Health'):t('Device')})</small></span><i aria-hidden="true" style={{width:(100*r.sleep.minutes/maxima.sleep)+'%'}}/></>:<span aria-label={t('Not recorded')}>—</span>}</td></tr>)}</tbody>
        </table>
      </div>
      {rows.length>84 && <div className="vital-you-period" role="group" aria-label={t('Daily data pages')}>
        <button type="button" className="btn ghost" disabled={windowPage+1>=Math.ceil(rows.length/84)} onClick={()=>setPage(windowPage+1)}>{t('Earlier days')}</button>
        <span>{t('Page {0} of {1}',windowPage+1,Math.ceil(rows.length/84))}</span>
        <button type="button" className="btn ghost" disabled={windowPage===0} onClick={()=>setPage(windowPage-1)}>{t('Later days')}</button>
      </div>}
      <p className="small dim">{t('* Partial totals: at least one workout lacks a volume measurement or at least one logged food lacks that nutrient. Unlogged foods are not estimated. Manual journal sleep and any logged food take precedence over device values for that day. Device nutrition is a health-store aggregate, not a complete intake guarantee; duplicate external vendor records may affect totals.')}</p>
    </details>
    <Link className="btn ghost" to="/wellness">{t('Open wellness journal')}</Link>
  </section>
}

export default function VitalAnalytics({ S, today, current, previous }) {
  const owner = useStore(s=>s.user?.id) || 'local'
  const samsung=useSamsungHealth()
  return <>
    <ExposureCard S={S} current={current} previous={previous}/>
    <MuscleRadar S={S} today={today}/>
    <WellnessOverlay key={owner} S={S} current={current} owner={owner} samsung={samsung.snapshot}/>
    <SamsungHealthDashboardView S={S} today={today} health={samsung}/>
  </>
}
