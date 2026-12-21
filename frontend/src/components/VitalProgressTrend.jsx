import { useMemo, useState } from 'react'
import { fmtDateRange, fmtDur, fmtNum, fmtVol } from '../lib/format.ts'
import { t } from '../lib/i18n.js'
import { vitalProgressTrend } from '../lib/vital-progress-summary.js'

export default function VitalProgressTrend({ S, today, days }) {
  const [metric, setMetric] = useState('count')
  const buckets = useMemo(() => vitalProgressTrend(S,today,days),[S,today,days])
  const unit = S.unit === 'lb' ? 'lb' : 'kg'
  const options = { count:t('Workouts'), duration:t('Duration'), volume:t('Volume') }
  const coverageField = metric === 'duration' ? 'timed' : 'measured'
  const values = buckets.map(b => metric !== 'count' && b.count > 0 && b[coverageField] === 0 ? null : b[metric])
  const max = Math.max(1,...values)
  const render = value => value === null ? t('Not tracked') : metric === 'duration'
    ? value > 0 && value < 60000 ? t('Under a minute') : (value ? fmtDur(value) : t('0 min'))
    : metric === 'volume' ? fmtVol(Math.round(value*10)/10,unit) : fmtNum(value)
  return <figure className="vital-progress-trend" aria-labelledby="vital-trends-title">
    <figcaption id="vital-trends-title">{t('Training trend')}</figcaption>
    <div role="group" aria-label={t('Trend metric')} className="vital-you-period">
      {Object.entries(options).map(([key,label]) =>
        <button type="button" className={'btn ' + (key === metric ? 'primary' : 'ghost')} key={key}
          aria-pressed={key === metric} onClick={() => setMetric(key)}>{label}</button>
      )}
    </div>
    <div className="vital-trend-columns" aria-hidden="true">
      {values.map((value,i) => <div key={buckets[i].from} data-missing={value===null} title={fmtDateRange(buckets[i].from,buckets[i].to) + ': ' + render(value)}>
        {value !== null && <span style={{height:Math.max(value/max*100,1)+'%'}} />}
      </div>)}
    </div>
    <p className="small dim">{fmtDateRange(buckets[0].from,buckets.at(-1).to)} · {days===7 ? t('Daily totals') : t('Seven-day totals')}</p>
    {!buckets.some(b=>b.count) && <p>{t('Log a workout to start seeing a trend.')}</p>}
    {metric !== 'count' && buckets.some(b=>b.count > b[coverageField]) && <p className="small dim">{t('Some workouts lack this measurement. Totals show only recorded values; dashed bars are unknown.')}</p>}
    <details><summary>{t('View trend data')}</summary>
      <dl className="vital-trend-values">
        {buckets.map((b,i)=><div key={b.from}><dt>{fmtDateRange(b.from,b.to)}</dt><dd>{render(values[i])}
          {metric !== 'count' && b.count > b[coverageField] && <small> · {t('{0} of {1} recorded',b[coverageField],b.count)}</small>}</dd></div>)}
      </dl>
    </details>
  </figure>
}
