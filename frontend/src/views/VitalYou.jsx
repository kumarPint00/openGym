import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { fmtDateRange, fmtDur, fmtNum, fmtVol, todayISO } from '../lib/format.ts'
import { t, tn } from '../lib/i18n.js'
import { isOn } from '../lib/modules.js'
import { recoverySheet } from '../components/RecoverySheet.jsx'
import { calendarSheet } from '../sheets.jsx'
import { StreakCard } from '../components/Streak.jsx'
import { ChallengesStatsCard } from '../components/Challenges.jsx'
import { streakInfo } from '../lib/streak.ts'
import VitalProgressTrend from '../components/VitalProgressTrend.jsx'
import VitalChallenge from '../components/VitalChallenge.jsx'
import VitalSharing from '../components/VitalSharing.jsx'
import { vitalProgressSummary } from '../lib/vital-progress-summary.js'
import { vitalPlanSuggestion } from '../lib/vital-plan-suggestions.js'
import './vital-you.css'

function Metric({ name, first, second, coverage }) {
  return <div className="vital-you-metric"><dt>{name}</dt><dd><strong>{first}</strong><small>{t('Previous period: {0}', second)}</small>{coverage && <small>{coverage}</small>}</dd></div>
}

function PlanSuggestion({ S, today }) {
  const advice = vitalPlanSuggestion(S, today)
  const message = {
    managed: t('Keep your current rotation or programme. Review its schedule in Plan.'),
    insufficient: t('Not enough logged workouts or dated plans yet. Log a few sessions to see a useful suggestion.'),
    lighter: t('Try {0} training days next week instead of {1}. Keep your routines and put the hardest-to-attend session on pause.', advice.suggestedDays, advice.targetDays),
    review: t('Your recent workout frequency is below the current weekly template. If the schedule no longer fits, consider moving a session to a day you can make.'),
    start: t('Consider starting with {0} training days a week, close to what you have logged recently.', advice.suggestedDays),
    keep: t('Keep your current schedule for now. Check it again after another week of logging.'),
  }[advice.kind]
  return <section className="card vital-you-overview" aria-labelledby="vital-you-planning">
    <h2 id="vital-you-planning">{t('Planning suggestion')}</h2>
    <p>{message}</p>
    <p className="small dim">{t('Past 14 days, excluding today: {0} workout days; {1} dated plans with no workout logged.', advice.completedDays, advice.unlogged)} {t('A missing log does not mean you did not train. No changes have been made.')}</p>
    <Link className="btn ghost" to="/plan">{t('Review plan')}</Link>
  </section>
}

export default function VitalYou() {
  const S = useStore(state => state.S)
  const [period, setPeriod] = useState(7)
  const today = todayISO()
  const {days,current,previous} = vitalProgressSummary(S, today, period)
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
        {[7,28,84].map(d => <button type="button" key={d} className={'btn ' + (period === d ? 'primary' : 'ghost')} aria-pressed={period === d} onClick={() => setPeriod(d)}>{t('{0} days', d)}</button>)}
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
    <VitalProgressTrend S={S} today={today} days={days} />
    <PlanSuggestion S={S} today={today} />
    {isOn(S,'motivation') && <section aria-label={t('Streak and training challenges')}>
      <StreakCard info={streakInfo(S,today)} onHelp={() => calendarSheet(undefined,{help:true})} />
      <button type="button" className="btn ghost" onClick={() => calendarSheet()}>{t('Open streak calendar')}</button>
      {!!S.workouts?.length && <ChallengesStatsCard S={S} />}
    </section>}
    <VitalChallenge S={S} today={today} />
    <VitalSharing />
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
