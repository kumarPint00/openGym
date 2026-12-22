import { t } from '../lib/i18n.js'
const num = (n,d=2)=>Number.isFinite(n)?n.toFixed(d):'–'
export default function VitalBarMetrics({summary,busy,reviewed,setReviewed}) {
  if(!summary)return null
  const guided=summary.guided===true
  const out=guided?'Outbound':'Up',back=guided?'Return':'Down'
  return <div className="vbp-results">
    <h4>{t('Observed path')}</h4>
    <label><input type="checkbox" disabled={busy} checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> {t('I checked that the recorded points follow the same bar marker.')}</label>
    <p>{summary.samples} {t('points')} · {num(summary.seconds)} s<br/>
      {t('Horizontal range')}: {num(summary.horizontal,1)} px{summary.metric?' ('+num(summary.metric.horizontal*100,1)+' cm)':''}<br/>
      {t('Vertical range')}: {num(summary.vertical,1)} px{summary.metric?' ('+num(summary.metric.vertical*100,1)+' cm)':''}{guided&&<><br/>{t('Projected stroke range')}: {num(summary.motion,1)} px{summary.metric?' ('+num(summary.metric.motion*100,1)+' cm)':''}</>}</p>
    {summary.matchQuality&&<p className="small muted">{t('Automatic match diagnostics')}: {summary.matchQuality.samples} {t('accepted points')} · {t('minimum correlation')} {num(summary.matchQuality.minScore)} · {t('minimum competing-match margin')} {num(summary.matchQuality.minMargin)}. {t('These are image-match diagnostics, not accuracy percentages.')}</p>}
    <h4>{t('Detected repetition cycles')}</h4>
    {guided&&!summary.strokeValid?<p>{t('Capture left the marked straight stroke or did not begin near its start; repetition estimate withheld.')}</p>:summary.contiguous?<p data-testid="vbp-reps"><b>{summary.cycles.length}</b> {t('candidate reps')}{!reviewed?' · '+t('Not reviewed'):''}</p>:<p>{t('Repetition count withheld because samples are discontinuous.')}</p>}
    <p className="small muted">{t(guided?'Full outbound and return strokes must stay near the marked guide and reach the expected turn. Incomplete or ambiguous movement is excluded.':'Closed up/down excursions with substantial movement and return to the starting height. Incomplete or ambiguous movement is excluded. Confirm against the exercise; nothing is logged automatically.')}</p>
    {summary.cycles.length>0 && <table className="vbp-table"><thead><tr><th>{t('Rep')}</th><th>{t(out)}</th><th>{t(back)}</th><th>{t('Turn pause')}</th><th>{t('Total')}</th></tr></thead><tbody>
      {summary.cycles.map((r,i)=><tr key={i}><th scope="row">{i+1}</th><td>{r.exact?'':'≈'}{num(r.up)} s</td><td>{r.exact?'':'≈'}{num(r.down)} s</td><td>{r.exact?'':'≈'}{num(r.pause)} s</td><td>{r.exact?'':'≈'}{num(r.seconds)} s</td></tr>)}
    </tbody></table>}
    <h4>{t(guided?'Observed stroke phases':'Observed up/down movement phases')}</h4>
    <p className="small muted">{t(guided?'Speed is projected along the marked stroke, divided by actual frame time, with reviewed points and known scale.':'Clip edges can be partial movements. Speed is average projected vertical displacement divided by actual frame time, only with reviewed points, known scale and adequate timestamps.')}</p>
    {summary.phases.length?<table className="vbp-table"><thead><tr><th>{t('Direction')}</th><th>{t('Time')}</th><th>{t(guided?'Avg stroke speed':'Avg vertical speed')}</th></tr></thead><tbody>
      {summary.phases.map((p,i)=><tr key={i}><td>{t(p.direction==='up'?out:back)}{p.edge?' *':''}</td><td>{p.exact?'':'≈'}{num(p.seconds)} s</td><td>{p.speed==null?'–':num(p.speed)+' m/s'}</td></tr>)}
    </tbody></table>:<p className="small muted">{t(guided?'Not enough valid stroke movement to identify phases.':'Not enough vertical movement to identify phases.')}</p>}
    <p className="small dim">{t('* May be a partial phase at the edge of the selected clip.')}</p>
    {summary.peakWindowSpeed!=null&&<p>{t(guided?'Peak sampled stroke speed':'Peak sampled vertical speed')}: <b>{num(summary.peakWindowSpeed)} m/s</b><br/><span className="small muted">{t('Largest three-frame average over 0.2–0.5 seconds, not instantaneous speed.')}</span></p>}
  </div>
}
