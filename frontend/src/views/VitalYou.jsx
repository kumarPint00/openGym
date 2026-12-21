import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { fmtDateRange, fmtDur, fmtNum, fmtVol, todayISO } from '../lib/format.ts'
import { t, tn } from '../lib/i18n.js'
import { isOn } from '../lib/modules.js'
import { recoverySheet } from '../components/RecoverySheet.jsx'
import { vitalProgressSummary } from '../lib/vital-progress-summary.js'
import './vital-you.css'

function Metric({ name, first, second, coverage }) {
  return <div className="vital-you-metric"><dt>{name}</dt><dd><strong>{first}</strong><small>{t('Previous period: {0}', second)}</small>{coverage && <small>{coverage}</small>}</dd></div>
}

export default function VitalYou() {
  const S = useStore(state => state.S)
  const [period, setPeriod] = useState(7)
  const {days,current,previous} = vitalProgressSummary(S, todayISO(), period)
  const unit = S.unit === 'lb' ? 'lb' : 'kg'
  const duration = p => p.timed ? (p.duration < 60000 ? t('Under a minute') : fmtDur(p.duration)) : t('Not tracked')
  const volume = p => p.measured ? fmtVol(Math.round(p.volume * 10)/10, unit) : t('Not tracked')
  const count = p => fmtNum(p.count)
  const coverage = (p, metric) => p.count && p[metric] < p.count ? t('Current coverage: {0} of {1} workouts', p[metric], p.count) : ''
  const links = [
    ['/history', t('Workout history'), t('Review sessions and log a workout from an earlier date.')],
    ['/stats?section=lifts', t('Exercise progress'), t('Open lift trends, set history and estimated strength.')],
    ['/stats', t('Detailed stats'), t('Explore training activity and your progress charts.')],
    ...(isOn(S, 'body') ? [
      ['/measurements', t('Body measurements'), t('View and log measurements.')],
      ['/progress-photos', t('Progress photos'), t('Review photos you chose to keep.')],
    ] : []),
    ['/wellness', t('Wellness journal'), t('Record food, water, sleep and mood in VITAL.')],
  ]

  return <main className="vital-you">
    <header className="hdr"><div><h1>{t('You')}</h1><div className="sub">{t('Your training and progress in one place.')}</div></div><Link className="btn ghost" to="/settings">{t('Settings')}</Link></header>
    <section className="card vital-you-overview" aria-labelledby="vital-you-overview">
      <h2 id="vital-you-overview">{t('Progress overview')}</h2>
      <div className="vital-you-period" role="group" aria-label={t('Training period')}>
        {[7,28].map(d => <button type="button" key={d} className={'btn ' + (period === d ? 'primary' : 'ghost')} aria-pressed={period === d} onClick={() => setPeriod(d)}>{t('{0} days', d)}</button>)}
      </div>
      <div className="small dim" aria-live="polite">{fmtDateRange(current.from,current.to)} · {t('vs {0}', fmtDateRange(previous.from,previous.to))}</div>
      {current.count ? <dl className="vital-you-metrics">
        <Metric name={t('Workouts')} first={count(current)} second={count(previous)} />
        <Metric name={t('Recorded duration')} first={duration(current)} second={duration(previous)} coverage={coverage(current,'timed')} />
        <Metric name={t('Training volume')} first={volume(current)} second={volume(previous)} coverage={coverage(current,'measured')} />
      </dl> : <div className="vital-you-empty">
        <p>{t('No workouts logged in the last {0} days.',days)}</p>
        {previous.count > 0 && <p className="small dim">{t('Previous period: {0}', tn('{0} workout', '{0} workouts',previous.count))}</p>}
        <Link className="btn tinted" to="/history">{t('Open workout history')}</Link>
      </div>}
      {current.count > 0 && <p className="small dim">{t('Duration and load use available workout records. Volume follows your training settings.')}</p>}
    </section>
    <section className="vital-you-links" aria-label={t('Progress tools')}>
      {links.map(([path,label,sub]) => <Link className="card vital-you-link" to={path} key={path}><strong>{label}</strong><span>{sub}</span></Link>)}
    </section>
    {isOn(S,'health') && <section className="card vital-you-overview" aria-labelledby="vital-you-recovery">
      <h2 id="vital-you-recovery">{t('Recovery')}</h2>
      <p className="small dim">{t('Muscle fatigue is a training estimate, not a health measurement.')}</p>
      <div className="vital-you-recovery-links">
        <Link className="btn ghost" to="/stats?section=lifts">{t('Muscle recovery in Stats')}</Link>
        <button type="button" className="btn ghost" onClick={() => recoverySheet()}>{t('Log recovery')}</button>
      </div>
    </section>}
  </main>
}
