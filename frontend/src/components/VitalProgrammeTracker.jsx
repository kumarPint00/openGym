import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n.js'
import { fmtDate, fmtNum, fmtVol, todayISO } from '../lib/format.ts'
import { programmeTracking } from '../lib/vital-programme-tracking.js'
import Icon from './Icon.jsx'
import './vital-programme-tracker.css'

const stateLabel = state => ({ done: t('Completed'), missed: t('Missed'), today: t('Pending today'), next: t('Next in rotation'), upcoming: t('Upcoming') })[state]
const dateLabel = iso => iso ? fmtDate(iso) : ''
function Segments({ states, label }) {
  return <div className="vpt-segments" role="img" aria-label={label}>{states.map((state, i) =>
    <span key={i} className={'vpt-segment ' + state} title={stateLabel(state) || state} />
  )}</div>
}
function Tile({ icon, label, children, wide = false }) {
  return <div className={'vpt-tile' + (wide ? ' vpt-wide' : '')}>
    <div className="vpt-label"><Icon name={icon} /><span>{label}</span></div>
    {children}
  </div>
}

export default function VitalProgrammeTracker({ S, today = todayISO(), programmePage = false }) {
  const nav = useNavigate()
  const m = useMemo(() => programmeTracking(S, today), [S, today])
  const { status: st, progress: p, next, activity: a, scheduled } = m
  const partialWeek = m.from > m.week
  const inactive = st?.paused || st?.done
  const title = st ? st.programme.name || t('Programme') : t('Training programme')
  const manage = () => nav('/plan/programmes')
  const names = ids => ids.map(id => S.routines.find(r => r.id === id)?.name).filter(Boolean).join(' + ')
  const ongoing = S.active && next?.ids?.some(id => (Array.isArray(S.active.routineIds) ? S.active.routineIds : [S.active.routineId]).includes(id))
  const phase = st?.done ? t('Block ended') : st?.paused ? t('Paused') : st?.current?.deload ? t('Deload week') : t('In progress')
  const progressLabel = p?.type === 'rotation' ? t('Rotation segment') : t('Weekly adherence')
  return <section className="card vpt" aria-label={t('Programme tracker')}>
    <div className="vpt-header">
      <div className="vpt-head-copy"><div className="vpt-eyebrow">{t('Programme tracker')}</div><h2>{title}</h2></div>
      {!programmePage && <button type="button" className="vpt-link" onClick={manage}>{t('Manage')} <Icon name="chevronRight" /></button>}
    </div>
    {!m.hasPlan ? <div className="vpt-empty">
      <p>{t('Start a programme or set a weekly plan to see your progress here.')}</p>
      <button className="vpt-action" type="button" onClick={() => nav('/plan/programmes')}>{t('Explore programmes')} <Icon name="chevronRight" /></button>
    </div> : <>
      <div className="vpt-grid">
        {st && <Tile icon="calendar" label={t('Programme block')} wide>
          <div className="vpt-block-top"><strong>{t('Week {0} of {1}', st.week, st.weeks)}</strong><span className={'vpt-phase' + (inactive ? ' quiet' : '')}>{phase}</span></div>
          <Segments states={Array.from({length:st.weeks}, (_, i) => st.done || i < st.week - 1 ? 'elapsed' : i === st.week - 1 ? 'current' : 'upcoming')} label={t('Calendar week {0} of {1}', st.week, st.weeks)} />
          <div className="vpt-meta">{t('Calendar weeks, not completed workouts')}{st.cycle > 1 ? ' · ' + t('Cycle {0}', st.cycle) : ''}{!inactive && m.until ? ' · ' + t('Ends {0}', dateLabel(m.until)) : ''}</div>
          {!inactive && (st.current?.rpe || st.current?.deload) && <div className="vpt-target">{st.current.deload ? t('Deload') : t('Target RPE {0}', st.current.rpe)}</div>}
        </Tile>}
        {!inactive && (p?.total > 0 || next || st) && <>
          {p && <Tile icon="check" label={progressLabel}>
            <div className="vpt-number">{p.done}<span> / {p.total}</span></div>
            {p.total > 0 ? <>
              <div className="vpt-meta">{t('{0}% completed', Math.round(p.done / p.total * 100))}</div>
              <Segments states={p.sessions.map(s => s.state)} label={t('{0} completed, {1} missed, {2} pending', p.done, p.missed, p.pending)}/>
              <div className="vpt-meta vpt-status-line">{p.missed > 0 && <span className="vpt-missed">{t('{0} missed', p.missed)}</span>}<span>{p.pending ? t('{0} remaining', p.pending) : p.missed ? t('No pending sessions') : t('All planned sessions done')}</span></div>
            </> : <div className="vpt-meta">{t(p.type === 'rotation' ? 'No active rotation segment' : 'No sessions planned this week')}</div>}
          </Tile>}
          <Tile icon="calendar" label={t('Next session')}>
            <strong className="vpt-next">{ongoing ? t('In progress') : next ? names(next.ids) || t('Planned workout') : t('No upcoming session')}</strong>
            <div className="vpt-meta">{next?.iso ? next.iso === today ? t('Today') : dateLabel(next.iso) : next?.rotation ? t('Next in rotation') : t('Check your plan')}</div>
            <button className="vpt-inline" type="button" onClick={() => nav(next ? '/workout' + (next.iso && next.iso !== today ? '?date=' + next.iso : '') : '/plan')}>{next ? next.iso && next.iso !== today ? t('View session') : t('Open workout') : t('Open plan')} <Icon name="chevronRight" /></button>
          </Tile>
          <Tile icon="chart" label={t('Matching workout logs')} wide>
            <div className="vpt-activity"><div><strong>{fmtNum(a.count)}</strong><span>{t('Workouts')}</span></div><div><strong>{a.count && !a.timed ? '—' : fmtNum(Math.round(a.ms / 60000))}</strong><span>{t('Minutes logged')}</span></div><div><strong>{fmtVol(Math.round(a.volume), S.unit === 'lb' ? 'lb' : 'kg')}</strong><span>{t('Total volume')}</span></div></div>
            <div className="vpt-meta">{t('This week · logs matching plan routines')}{a.timed < a.count ? ' · ' + t('Some durations missing') : ''}</div>
          </Tile>
          {p?.type === 'week' && p.total > 0 && <div className="vpt-note">{partialWeek ? t('Tracking from {0}, the programme start week.', dateLabel(m.from)) + ' ' : ''}{t('Adherence uses your current plan and matching routine logs. Unrelated workouts do not count.')}</div>}
        </>}
        {inactive && <div className="vpt-note vpt-wide">{st.paused ? t('Your programme is paused. Resume it to track upcoming sessions.') : t('The scheduled block has ended. Review, repeat or finish it in Programmes.')}</div>}
        {scheduled && <Tile icon="calendar" label={t('Scheduled programme')} wide>
          <strong className="vpt-next">{scheduled.programme.name || t('Programme')}</strong>
          <div className="vpt-meta">{t('Start date: {0}', dateLabel(scheduled.on))}</div>
          <button type="button" className="vpt-inline" onClick={() => nav('/plan/prog/' + scheduled.programme.id)}>{t('Review programme')} <Icon name="chevronRight" /></button>
        </Tile>}
      </div>
    </>}
  </section>
}
