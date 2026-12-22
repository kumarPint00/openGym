import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {useStore} from '../store/useStore.js'
import {MOBILE} from '../lib/mobile.js'
import './VitalAnalytics.css'
import {healthStatus,loadHealth,onHealthChange,openHealthConnect,setSamsungReads,refreshSamsung} from '../lib/health-sync.js'
import {SAMSUNG_READS,samsungReads,visibleSamsung,samsungTrend} from '../lib/samsung-health.js'
import {t} from '../lib/i18n.js'
import {fmtDate,fmtNum} from '../lib/format.ts'
import {isOn} from '../lib/modules.js'

const CATEGORY={steps:'Steps',heartRate:'Heart rate',sleep:'Sleep and stages',exercise:'Exercise duration',exerciseCalories:'Exercise calories',distance:'Exercise distance',nutrition:'Food calories and macronutrients'}
const getState=()=>useStore.getState().S
const metricList=[
  ['steps','Steps',''],['hrAvg','Average heart rate',' bpm'],['hrMin','Lowest recorded heart rate',' bpm'],['hrMax','Highest recorded heart rate',' bpm'],
  ['sleepMin','Sleep',' min'],['lightMin','Light sleep',' min'],['deepMin','Deep sleep',' min'],['remMin','REM sleep',' min'],['awakeMin','Awake during session',' min'],
  ['exerciseMin','Recorded exercise',' min'],['exerciseKcal','Recorded exercise energy',' kcal'],['distanceM','Recorded exercise distance',' m'],
  ['kcal','Logged food energy',' kcal'],['protein','Protein',' g'],['carbs','Carbohydrates',' g'],['fat','Fat',' g']
]
const CATEGORY_STATUS={ok:'Allowed · read completed',off:'Off',denied:'Not permitted',failed:'Could not read'}
export function useSamsungHealth(){
  const [file,setFile]=useState(null),[status,setStatus]=useState(null)
  useEffect(()=>{
    if(!MOBILE)return
    let stopped=false, generation=0
    const load=async f=>{
      const seq=++generation
      // Hide cached metrics until Android has confirmed current permissions, including on return
      // from the system permission page. No permission request happens here.
      if(!stopped)setStatus(null)
      try{
        const [st,h]=await Promise.all([healthStatus(),f?Promise.resolve(f):loadHealth()])
        if(!stopped&&seq===generation){setStatus(st?{...st,read:{...st.read}}:null);setFile(h)}
      }catch{if(!stopped&&seq===generation)setStatus(null)}
    }
    load()
    const off=onHealthChange(load)
    const visible=()=>{if(document.visibilityState==='visible')load();else setStatus(null)}
    document.addEventListener('visibilitychange',visible)
    let listener
    import('@capacitor/app').then(({App})=>App.addListener('appStateChange',({isActive})=>{if(!stopped){if(isActive)load();else setStatus(null)}})).then(x=>{if(stopped)x.remove();else listener=x}).catch(()=>{})
    return()=>{stopped=true;off();listener?.remove();document.removeEventListener('visibilitychange',visible)}
  },[])
  const snapshot=useMemo(()=>status?.platform==='android'&&status?.status==='available'?visibleSamsung(file,status.read):null,[file,status])
  return {file,status,snapshot,enabled:samsungReads(file?.samsungReads).length>0}
}

export function SamsungHealthSettings(){
  const {file,status,snapshot,enabled}=useSamsungHealth()
  const [selected,setSelected]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
  if(status?.platform!=='android')return null
  const available=SAMSUNG_READS.filter(k=>!Array.isArray(status.available)||status.available.includes(k))
  const stored=samsungReads(file?.samsungReads).filter(k=>available.includes(k))
  const checked=selected??(enabled?stored:available)
  const toggle=k=>setSelected(checked.includes(k)?checked.filter(x=>x!==k):[...checked,k])
  const run=async fn=>{setBusy(true);setMessage('');try{await fn()}catch{setMessage(t('Could not refresh Samsung Health. Try again.'))}finally{setBusy(false)}}
  return <section className="card vital-analytics" aria-labelledby="fit3-settings">
    <h2 id="fit3-settings">{t('Galaxy Fit3 / Samsung Health')}</h2>
    <p>{t('Fit3 syncs through Galaxy Wearable and Samsung Health, not a VITAL watch app. VITAL reads the records Samsung Health actually shares with Android Health Connect. Samsung Health may include phone or other device data.')}</p>
    <ol className="small">
      <li>{t('Pair your Fit3 in Galaxy Wearable, then open Samsung Health and sync the band.')}</li>
      <li>{t('In Samsung Health > Settings > Health Connect, allow it to write the data you want.')}</li>
      <li>{t('Select exactly what VITAL can read below, then allow the system permissions. Open Samsung Health again if records have not appeared.')}</li>
    </ol>
    {status.status!=='available'?<p role="status">{t('Install or update Health Connect before connecting.')}</p>:<>
      <fieldset disabled={busy} className="vital-fit3-permissions"><legend>{t('Read-only access')}</legend>
        {available.map(k=><label key={k}><input type="checkbox" checked={checked.includes(k)} onChange={()=>toggle(k)}/>{t(CATEGORY[k])}
          {enabled&&<small> · {t(CATEGORY_STATUS[snapshot?.states?.[k]]||'Not checked')}</small>}</label>)}
      </fieldset>
      <p className="small dim">{t('Only on-device, foreground reads of the last 30 days. Never uploaded, backed up or added to workout and food logs. Food data is logged in Samsung Health, not measured by Fit3. All-day calories and live band sensors are not available through this connection.')}</p>
      <div className="vital-fit3-actions">
        <button type="button" className="btn primary" disabled={busy||!checked.length} onClick={()=>run(async()=>{const res=await setSamsungReads(checked,getState);setSelected(null);setMessage(res.ok?t('Permission selection saved. Check the latest data below.'):t('No selected permissions granted or connection unavailable.'))})}>{t(enabled?'Update selected access':'Connect Samsung Health')}</button>
        {enabled&&<><button type="button" className="btn ghost" disabled={busy} onClick={()=>run(async()=>{await refreshSamsung(getState);setMessage(t('Read completed. Check per-category status and latest records.'))})}>{t('Refresh now')}</button>
        <button type="button" className="btn ghost" disabled={busy} onClick={()=>run(async()=>{const res=await setSamsungReads([],getState);setSelected([]);setMessage(res.ok?t('Disconnected and local Samsung Health cache cleared.'):t('Could not persist the change. Try again.'))})}>{t('Disconnect and clear local data')}</button></>}
      </div>
    </>}
    <button className="btn ghost" type="button" onClick={()=>run(openHealthConnect)} disabled={busy}>{t('Manage Android Health Connect permissions')}</button>
    {message&&<p role="status">{message}</p>}
    {snapshot&&<p className="small dim">{t('Last read attempt')}: {new Date(snapshot.at).toLocaleString()} · {Object.keys(snapshot.days).length} {t('days with records')}</p>}
    <p className="small dim">{t('For workout heart-rate enrichment and external session import, use their separate Health Connect switches above. Disconnecting this view does not turn those switches off.')}</p>
  </section>
}

export function SamsungHealthDashboard(props){
  const health=useSamsungHealth()
  return <SamsungHealthDashboardView {...props} health={health}/>
}
export function SamsungHealthDashboardView({S,today,health}){
  const {snapshot,status,enabled}=health
  const [period,setPeriod]=useState(7)
  if(status?.platform!=='android'||!isOn(S,'health'))return null
  if(!enabled)return <section className="card vital-analytics"><h2>{t('Galaxy Fit3 / Samsung Health')}</h2><p className="dim">{t('See recorded activity, heart rate, sleep stages and nutrition here after connecting Samsung Health.')}</p><Link to="/settings/health-connect" className="btn ghost">{t('Connect Samsung Health')}</Link></section>
  const {days={},states={},at}=snapshot||{}
  return <section className="card vital-analytics" aria-labelledby="fit3-summary">
    <h2 id="fit3-summary">{t('Galaxy Fit3 / Samsung Health')}</h2>
    <p className="small dim">{t('Source: Samsung Health via Health Connect. Exact wearable unspecified. No real-time data, diagnoses or estimated daily calorie burn.')}</p>
    {at&&<p className="small dim">{t('Last read attempt')}: {new Date(at).toLocaleString()} {Date.now()-at>3600000&&<strong> · {t('Stale — refresh')}</strong>}</p>}
    {(!snapshot||!Object.keys(days).length)&&<p role="status">{t('No available records. Confirm both apps have permission and sync Samsung Health. Missing is not zero.')}</p>}
    {Object.entries(states).some(([,v])=>v==='denied'||v==='failed')&&<p className="small" role="status">{t('Some selected metrics are unavailable or permission was denied.')} <Link to="/settings/health-connect">{t('Manage access')}</Link></p>}
    <dl className="vital-you-metrics">
      {metricList.map(([key,label,unit])=>{
        const trend=samsungTrend(snapshot,key,today,30),x=trend.at(-1)
        return x?<div className="vital-you-metric" key={key}><dt>{t(label)}</dt><dd><strong>{fmtNum(x.v)}{unit}</strong><small>{fmtDate(x.d)}</small></dd></div>:null
      })}
    </dl>
    <div role="group" aria-label={t('Samsung Health trend period')} className="vital-you-period">{[7,30].map(n=><button className={'btn '+(period===n?'primary':'ghost')} key={n} type="button" aria-pressed={period===n} onClick={()=>setPeriod(n)}>{n} {t('days')}</button>)}</div>
    <details><summary>{t('View recorded trends')}</summary>
      {metricList.map(([key,label,unit])=>{
        const values=samsungTrend(snapshot,key,today,period)
        if(!values.length)return null
        const max=Math.max(1,...values.map(x=>x.v))
        return <section key={key}><h3>{t(label)} <small>· {values.length}/{period} {t('days')}</small></h3>
          <ul className="vital-fit3-trend">{values.map(({d,v})=><li key={d}><span>{fmtDate(d)}</span><span>{fmtNum(v)}{unit}</span><progress value={v} max={max} aria-label={fmtDate(d)+' '+v+unit}/></li>)}</ul>
        </section>
      })}
    </details>
    <Link className="btn ghost" to="/settings/health-connect">{t('Manage Samsung Health')}</Link>
  </section>
}
