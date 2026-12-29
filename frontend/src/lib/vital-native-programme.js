// The programme cards use the exact same read-only model as Home. Only compact, display-ready
// text and a validated schedule date leave the web view; no new accounts, permission or database.
import { programmeTracking } from './vital-programme-tracking.js'
import { fmtDate, fmtNum } from './format.ts'
import { t, tn } from './i18n.js'

export const PROGRAMME_WIDGET_KINDS = ['programme', 'programmeAdherence', 'programmeNext', 'programmeActivity']
export const programmeWidgetLabels = () => ({
  programme: t('Programme progress'), programmeAdherence: t('Programme adherence'),
  programmeNext: t('Next programme session'), programmeActivity: t('Programme activity'),
})
const join = (...values) => values.filter(Boolean).join(' · ')
const fmt = v => fmtNum(v)
const compact = n => n >= 10000 ? fmt(Math.round(n / 100) / 10) + 'k' : fmt(Math.round(n))

// Exposed separately to test card rendering without platform/native dependencies.
export function buildProgrammeWidgetCards(S, m) {
  const labels = programmeWidgetLabels()
  const st = m.status, p = m.progress, a = m.activity
  const paused = st?.paused, ended = st?.done
  const inactive = paused || ended
  const stopped = paused ? t('Programme paused') : ended ? t('Block ended') : null
  const noProgramme = t('Open VITAL to choose a programme')
  const block = (kind, value, caption, more = {}) => ({ title: labels[kind], value, short: value, caption, ...more })
  const status = st ? block('programme', `${st.week}/${st.weeks}`, join(
    st.programme.name || t('Programme'), stopped || (st.current?.deload ? t('Deload week') : st.current?.rpe ? t('Target RPE {0}', st.current.rpe) : t('Calendar weeks'))
    ), { fraction: st.done ? 1 : Math.max(0, st.week - 1) / st.weeks })
    : block('programme', m.scheduled ? t('Scheduled') : p?.total ? t('Weekly plan') : '–', m.scheduled ? join(m.scheduled.programme.name, fmtDate(m.scheduled.on)) : p?.total ? t('No active programme block') : noProgramme)
  const adherence = inactive ? block('programmeAdherence', '–', stopped) : p?.total
    ? block('programmeAdherence', `${p.done}/${p.total}`, join(
      p.type === 'rotation' ? t('Rotation segment') : t('This week'), p.missed ? t('{0} missed', p.missed) : null, t('{0} remaining', p.pending)
    ), { fraction: Math.min(1, p.done / p.total), short: `${Math.round(p.done / p.total * 100)}%` })
    : block('programmeAdherence', '–', m.hasPlan ? t('No planned sessions') : noProgramme)
  const next = inactive ? block('programmeNext', '–', stopped) : m.next
    ? block('programmeNext', m.next.ids.map(id => S.routines.find(r => r.id === id)?.name).filter(Boolean).join(' + ') || t('Planned workout'),
      m.next.iso === m.today ? t('Today') : m.next.iso ? fmtDate(m.next.iso) : t('Next in rotation'),
      { date: m.next.iso || null, short: m.next.iso === m.today ? t('Today') : m.next.iso ? fmtDate(m.next.iso) : t('Next') })
    : block('programmeNext', '–', t('No upcoming session'))
  const unit = S.unit === 'lb' ? 'lb' : 'kg'
  const activity = inactive ? block('programmeActivity', '–', stopped) : (!m.hasPlan ? block('programmeActivity', '–', noProgramme) :
    block('programmeActivity', fmt(a.count), join(tn('{0} workout log', '{0} workout logs', a.count), a.count && !a.timed ? t('Duration not logged') : t('{0} min', fmt(Math.round(a.ms / 60000))), `${compact(a.volume)} ${unit}`)))
  return { asOf: m.today, stale: t('Updated {0} · Open VITAL to refresh', fmtDate(m.today)),
    refresh: t('Open VITAL to refresh'), programme: status, programmeAdherence: adherence, programmeNext: next, programmeActivity: activity }
}

export function buildProgrammeWidgets(S, today) {
  try { return buildProgrammeWidgetCards(S, programmeTracking(S, today)) } catch { return null }
}
