import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { t, tn } from '../lib/i18n.js'
import { DAYN, DAYS, fmtDate, fmtDateRange, fmtNum, fmtVol, fmtDur, todayISO, exerciseNameText } from '../lib/format.ts'
import { exOr } from '../lib/exercises.ts'
import { daySessionsStatus, nextSessionIds } from '../lib/day-sessions.js'
import { previewWeek, shiftDay } from '../lib/vital-week-preview.js'
import { matchedWeekSummary, workoutFeedback } from '../lib/vital-training-hub.js'
import { streakWeeks } from '../lib/streak.ts'
import { workoutDuration, workSetsDone, sessionVolume } from '../lib/history.ts'
import { isOn } from '../lib/modules.js'
import { dayOverrideSheet, workoutDetailSheet, logPastWorkoutSheet } from '../sheets.jsx'
import { startOrPreview, startPickerSheet } from '../components/StartSheets.jsx'
import { Button } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import VitalRecoveryOverview from '../components/VitalRecoveryOverview.jsx'
import { workoutReviewSheet } from '../components/VitalWorkoutReview.jsx'
import './vital-training-hub.css'

const statusText = (status) => ({
  completed: t('Completed'), skipped: t('Skipped / moved'), missed: t('Missed'), planned: t('Planned'), rest: t('Rest day'),
})[status]
const minutes = ms => Math.round(ms / 60000)
const signed = n => n > 0 ? '+' + fmtNum(n) : fmtNum(n)

export function VitalWeeklySummary({ S, today = todayISO(), action, title = t('This week’s training') }) {
  const model = useMemo(() => matchedWeekSummary(S, today), [S, today])
  const { current, previous } = model
  const unit = S.unit === 'lb' ? 'lb' : 'kg'
  const durationClipped = current.timed !== current.count || previous.timed !== previous.count
  const figures = [
    [t('Workouts'), fmtNum(current.count), signed(current.count - previous.count)],
    [t('Duration'), current.count && !current.timed ? t('Not logged') : t('{0} min', minutes(current.ms)),
      durationClipped ? null : t('{0} min', signed(minutes(current.ms) - minutes(previous.ms)))],
    [t('Volume'), fmtVol(Math.round(current.volume), unit),
      signed(Math.round(current.volume - previous.volume)) + ' ' + unit],
  ]
  return <section className="card vth-summary" aria-label={title}>
    <div className="vth-title"><h2>{title}</h2>{action}</div>
    <div className="vth-metrics">
      {figures.map(([label, value, delta]) => <div key={label} className="vth-metric">
        <span className="small muted">{label}</span>
        <strong>{value}</strong>
        {delta != null && <span className="small dim">{delta} <span className="vth-sr">{t('versus the same days last week')}</span></span>}
      </div>)}
    </div>
    <p className="small dim">{fmtDateRange(model.from, model.to)} · {t('Compared with the same days last week')}</p>
    {durationClipped && <p className="small dim">{t('Some workouts have no recorded duration. Duration comparisons are hidden.')}</p>}
  </section>
}

export default function VitalTrainingDesk({ S, onFreestyle, children }) {
  const nav = useNavigate()
  const today = todayISO()
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState(today)
  const days = useMemo(() => previewWeek(S, today, offset), [S, today, offset])
  const day = days.find(d => d.iso === selected) || days[0]
  const date = new Date(day.iso + 'T12:00:00')
  const current = day.iso === today
  const past = day.iso < today
  const nextIds = current ? nextSessionIds(S, today) : null
  const todaySessions = current ? daySessionsStatus(S, today) : []
  const plannedNames = day.ids.map(id => (S.routines || []).find(r => r.id === id)?.name).filter(Boolean)
  const lastLogged = day.workouts.at(-1)
  const feedback = lastLogged ? workoutFeedback(lastLogged).slice(0, 3) : []
  const goWeek = delta => {
    setOffset(x => x + delta)
    setSelected(x => shiftDay(x, delta * 7))
  }
  const resetDate = () => { setOffset(0); setSelected(today) }
  return <div className="narrow vital-training-desk">
    <div className="hdr">
      <div><p className="vth-kicker">VITAL</p><h1>{t('Workout')}</h1><div className="sub">{t('Your training day')}</div></div>
      <Button size="sm" icon="calendar" onClick={() => nav('/plan')}>{t('Plan')}</Button>
    </div>
    <section className="card vth-calendar" aria-label={t('Workout calendar')}>
      <div className="vth-title">
        <button type="button" className="iconbtn" aria-label={t('Previous week')} onClick={() => goWeek(-1)}><Icon name="chevronLeft" /></button>
        <strong aria-live="polite">{fmtDateRange(days[0].iso, days.at(-1).iso)}</strong>
        <button type="button" className="iconbtn" aria-label={t('Next week')} onClick={() => goWeek(1)}><Icon name="chevronRight" /></button>
      </div>
      <div className="vth-dates">
        {days.map(d => {
          const time = new Date(d.iso + 'T12:00:00')
          return <button type="button" key={d.iso} aria-pressed={day.iso === d.iso} aria-label={fmtDate(d.iso, true) + ' · ' + statusText(d.status)}
            aria-current={d.iso === today ? 'date' : undefined} data-vth-date={d.iso} onClick={() => setSelected(d.iso)}>
            <span>{t(DAYS[time.getDay()])}</span><strong>{fmtNum(time.getDate())}</strong>
            <i aria-hidden="true" data-status={d.status} />
          </button>
        })}
      </div>
      {!current && <Button size="sm" variant="ghost" onClick={resetDate}>{t('Back to today')}</Button>}
    </section>
    <section className="card vth-day" aria-label={t('Selected training day')}>
      <div className="vth-title"><h2>{current ? t('Today') : t(DAYN[date.getDay()]) + ' · ' + fmtDate(day.iso, true)}</h2>
        <span className="tag acc">{statusText(day.status)}</span></div>
      {plannedNames.length > 0 && <p>{plannedNames.join(' + ')}</p>}
      {day.workouts.map((w, i) => {
        const duration = workoutDuration(w)
        const records = new Set(Array.isArray(w.prs) ? w.prs : []).size
        return <article key={w.id ?? i}><button type="button" className="vth-history-row" onClick={() => workoutDetailSheet(w)}>
          <span className="vth-completed-icon"><Icon name="checkCircle" aria-hidden="true" /></span>
          <span className="vth-history-content"><strong>{w.name || t('Workout')}</strong><span className="vth-history-metrics small dim">
            <span>{duration >= 60000 ? fmtDur(duration) : duration > 0 ? t('Under a minute') : t('Not logged')}</span>
            <span>{fmtVol(sessionVolume(w, S), S.unit === 'lb' ? 'lb' : 'kg')}</span>
            <span>{tn('{0} set','{0} sets',workSetsDone(w))}</span>
            {records > 0 && <span className="vth-record"><Icon name="trophy" aria-hidden="true" /> {t('PRs')} {fmtNum(records)}</span>}
          </span></span><span className="small dim vth-view-log">{t('View log')}</span><Icon name="chevronRight" aria-hidden="true" />
        </button><div className="vth-review-entry"><Button size="sm" variant="ghost" icon="chartLine" onClick={()=>workoutReviewSheet(w.id)}>{t('Workout analysis')}</Button></div></article>
      })}
      {current && !day.workouts.length && !nextIds && <p className="dim">{t('No workouts planned for today. Start empty or find a plan.')}</p>}
      <div className="vth-actions">
        {nextIds && <Button variant="primary" icon="play" onClick={() => startOrPreview(nextIds)}>{t('Start today’s workout')}</Button>}
        {current && <Button variant={!nextIds ? 'primary' : undefined} icon="plus" onClick={onFreestyle}>{day.workouts.length ? t('Start another session') : t('Start empty workout')}</Button>}
        {current && <Button icon="sparkles" onClick={() => nav('/one-time-workout')}>{t('Build a one-time workout')}</Button>}
        {current && (S.routines || []).length > 0 && <Button variant="ghost" icon="swap" onClick={startPickerSheet}>{t('Choose a saved routine')}</Button>}
        {past && <Button size="sm" onClick={() => logPastWorkoutSheet({ iso: day.iso, routineIds: day.status === 'missed' ? day.ids : [] })}>{t('Log past workout')}</Button>}
        {!past && <Button size="sm" variant="ghost" onClick={() => dayOverrideSheet(day.iso)}>{t('Edit this date')}</Button>}
        {current && !nextIds && <Button variant="tinted" icon="calendar" onClick={() => nav('/plan/programmes')}>{t('Find a plan')}</Button>}
      </div>
      {current && todaySessions.length > 1 && <p className="small dim">{t('{0} of {1} scheduled sessions completed', todaySessions.filter(s => s.done).length, todaySessions.length)}</p>}
    </section>
    {feedback.length > 0 && <section className="card vth-feedback" aria-label={t('From this workout')}>
      <h2>{t('From this workout')}</h2>
      {feedback.map((f, i) => <div key={f.id + ':' + i}>
        <strong>{exerciseNameText(exOr(f.id))}</strong>
        <p className="small">{t('{0}/{1} planned sets reached {2} reps.', f.reached, f.n, f.goal)} {f.holding
          ? t('Repeat the target at a manageable effort before adding load.')
          : t('Target met. Review the app’s progression suggestion next time.')}</p>
      </div>)}
      <p className="small dim">{t('Review only. Your programme has not changed.')}</p>
    </section>}
    <VitalWeeklySummary S={S} today={today} action={<Button size="sm" variant="ghost" onClick={() => nav('/you')}>{t('See progress')}</Button>} />
    <section className="card vth-insights" aria-label={t('Training insights')}>
      {isOn(S,'health') && <div><h2>{t('Muscle recovery')}</h2><VitalRecoveryOverview S={S} today={today} /></div>}
      <div className="vth-insight-links">
      <Button icon="figureStrength" variant="tinted" onClick={() => nav('/muscles', { state: { from: '/stats' } })}>{t('Muscle map & recovery')}</Button>
      {isOn(S, 'motivation') && <Button icon="calendar" variant="tinted" onClick={() => nav('/stats')}>{tn('{0}-week streak', '{0}-week streak', streakWeeks(S, today))}</Button>}
      {lastLogged && <Button icon="chartLine" variant="tinted" onClick={()=>workoutReviewSheet(lastLogged.id)}>{t('Workout analysis')}</Button>}
      {isOn(S, 'coach') && <Button icon="sparkles" variant="tinted" onClick={() => nav('/coach')}>{t('AI Coach')}</Button>}
      </div>
    </section>
    {children}
  </div>
}
