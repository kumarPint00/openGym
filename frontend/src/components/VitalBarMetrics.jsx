import { t } from '../lib/i18n.js'
const num = (n,d=2)=>Number.isFinite(n)?n.toFixed(d):'–'
export default function VitalBarMetrics({summary,busy,reviewed,setReviewed}) {
  if(!summary)return null
  return <div className="vbp-results">
    <h4>{t('Observed path')}</h4>
    <label><input type="checkbox" disabled={busy} checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> {t('I checked that the recorded points follow the same bar marker.')}</label>
    <p>{summary.samples} {t('points')} · {num(summary.seconds)} s<br/>
      {t('Horizontal range')}: {num(summary.horizontal,1)} px{summary.metric?' ('+num(summary.metric.horizontal*100,1)+' cm)':''}<br/>
      {t('Vertical range')}: {num(summary.vertical,1)} px{summary.metric?' ('+num(summary.metric.vertical*100,1)+' cm)':''}</p>
    {summary.matchQuality&&<p className="small muted">{t('Automatic match diagnostics')}: {summary.matchQuality.samples} {t('accepted points')} · {t('minimum correlation')} {num(summary.matchQuality.minScore)} · {t('minimum competing-match margin')} {num(summary.matchQuality.minMargin)}. {t('These are image-match diagnostics, not accuracy percentages.')}</p>}
    <h4>{t('Detected repetition cycles')}</h4>
    {summary.contiguous?<p data-testid="vbp-reps"><b>{summary.cycles.length}</b> {t('candidate reps')}{!reviewed?' · '+t('Not reviewed'):''}</p>:<p>{t('Repetition count withheld because samples are discontinuous.')}</p>}
    <p className="small muted">{t('Closed up/down excursions with substantial movement and return to the starting height. Incomplete or ambiguous movement is excluded. Confirm against the exercise; nothing is logged automatically.')}</p>
    {summary.cycles.length>0 && <table className="vbp-table"><thead><tr><th>{t('Rep')}</th><th>{t('Up')}</th><th>{t('Down')}</th><th>{t('Turn pause')}</th><th>{t('Total')}</th></tr></thead><tbody>
      {summary.cycles.map((r,i)=><tr key={i}><th scope="row">{i+1}</th><td>{r.exact?'':'≈'}{num(r.up)} s</td><td>{r.exact?'':'≈'}{num(r.down)} s</td><td>{r.exact?'':'≈'}{num(r.pause)} s</td><td>{r.exact?'':'≈'}{num(r.seconds)} s</td></tr>)}
    </tbody></table>}
    <h4>{t('Observed up/down movement phases')}</h4>
    <p className="small muted">{t('Clip edges can be partial movements. Speed is average projected vertical displacement divided by actual frame time, only with reviewed points, known scale and adequate timestamps.')}</p>
    {summary.phases.length?<table className="vbp-table"><thead><tr><th>{t('Direction')}</th><th>{t('Time')}</th><th>{t('Avg vertical speed')}</th></tr></thead><tbody>
      {summary.phases.map((p,i)=><tr key={i}><td>{t(p.direction==='up'?'Up':'Down')}{p.edge?' *':''}</td><td>{p.exact?'':'≈'}{num(p.seconds)} s</td><td>{p.speed==null?'–':num(p.speed)+' m/s'}</td></tr>)}
    </tbody></table>:<p className="small muted">{t('Not enough vertical movement to identify phases.')}</p>}
    <p className="small dim">{t('* May be a partial phase at the edge of the selected clip.')}</p>
    {summary.peakWindowSpeed!=null&&<p>{t('Peak sampled vertical speed')}: <b>{num(summary.peakWindowSpeed)} m/s</b><br/><span className="small muted">{t('Largest three-frame average over 0.2–0.5 seconds, not instantaneous speed.')}</span></p>}
  </div>
}
