import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { confirmSheet, dayOverrideSheet, logPastWorkoutSheet } from '../sheets.jsx'
import { fmtDate, fmtDateRange, todayISO } from '../lib/format.ts'
import { t } from '../lib/i18n.js'
import { moveOptions, movePlannedSession, previewWeek, skipPlannedSession, snapshotPick, swapOptions, swapPlannedDates, undoPicks } from '../lib/vital-week-preview.js'
import './vital-week-preview.css'

const statusLabel = status => ({
  completed: t('Completed'), skipped: t('Skipped / moved'), missed: t('Missed'), planned: t('Planned'), rest: t('Rest day'),
})[status]

export default function VitalWeekPreview({ S, update }) {
  const [offset, setOffset] = useState(0)
  const [moving, chooseMove] = useState(null)
  const [destination, selectDestination] = useState('')
  const today = todayISO()
  const days = previewWeek(S, today, offset)
  const destinations = moving ? moveOptions(S, moving, today) : []
  const swaps = moving ? swapOptions(S, moving, today) : []
  const names = ({ ids, workouts }) => (
    workouts.length ? workouts.map(w => w.name).filter(Boolean) : ids.map(id => S.routines.find(r => r.id === id)?.name).filter(Boolean)
  ).join(' + ')

  const change = (from, to = null, swap = false) => {
    const toast = useUI.getState().toast
    let before, after, changed
    update(next => {
      const dates = to ? [from, to] : [from]
      before = Object.fromEntries(dates.map(iso => [iso, snapshotPick(next, iso)]))
      changed = swap ? swapPlannedDates(next, from, to, todayISO())
        : to ? movePlannedSession(next, from, to, todayISO()) : skipPlannedSession(next, from, todayISO())
      after = Object.fromEntries(dates.map(iso => [iso, snapshotPick(next, iso)]))
    })
    if (!changed) { toast(t('The schedule changed. Pick the date again.')); return }
    chooseMove(null)
    selectDestination('')
    toast(swap ? t('Workout dates swapped') : to ? t('Workout moved to {0}', fmtDate(to, true)) : t('Session skipped for this date'), {
      action: t('Undo'), onAction: () => {
        let undone
        useStore.getState().update(next => { undone = undoPicks(next, before, after) })
        if (!undone) toast(t('The schedule changed and could not be undone.'))
      },
    })
  }

  return <section className="vital-week-preview" aria-labelledby="vital-week-title">
    <h4 className="sec" id="vital-week-title">{t('Calendar preview')}</h4>
    <p className="sect-f">{t('Changes here apply to individual dates. Other dates show the current repeating week.')}</p>
    <div className="vital-week-nav">
      <button type="button" className="btn ghost" aria-label={t('Previous week')} onClick={() => { setOffset(x => x - 1); chooseMove(null) }}>‹</button>
      <span aria-live="polite">{fmtDateRange(days[0].iso, days.at(-1).iso)}</span>
      <button type="button" className="btn ghost" aria-label={t('Next week')} onClick={() => { setOffset(x => x + 1); chooseMove(null) }}>›</button>
    </div>
    {offset !== 0 && <button type="button" className="btn ghost" onClick={() => { setOffset(0); chooseMove(null) }}>{t('Back to this week')}</button>}
    <ul className="list vital-week-days">
      {days.map(day => {
        const name = names(day)
        const actionable = !S.queue && S.active?.d !== day.iso && ['planned','missed'].includes(day.status)
        return <li className="item vital-week-day" key={day.iso} data-vital-date={day.iso}>
          <div className="vital-week-day-main">
            <button type="button" className="btn ghost" aria-label={t('Open schedule for {0}', fmtDate(day.iso, true))} onClick={() => dayOverrideSheet(day.iso)}>{fmtDate(day.iso, true)}</button>
            <span className="tag" data-vital-status={day.status}>{statusLabel(day.status)}</span>
            {name && <span className="tt">{name}</span>}
          </div>
          {(actionable || day.iso < today) && <div className="vital-week-actions">
            {actionable && <>
              <button type="button" className="btn ghost" onClick={() => { chooseMove(day.iso); selectDestination('') }}>{t('Move')}</button>
              <button type="button" className="btn ghost" onClick={() => change(day.iso)}>{t('Skip')}</button>
            </>}
            {day.iso < today && <button type="button" className="btn ghost" onClick={() => logPastWorkoutSheet({ iso: day.iso, routineIds: day.status === 'missed' ? day.ids : [] })}>{t('Log past workout')}</button>}
          </div>}
          {moving === day.iso && <form className="vital-week-move" onSubmit={e => {
            e.preventDefault()
            if (swaps.includes(destination)) confirmSheet({
              title: t('Swap these workout dates?'),
              message: t('Both workouts stay in your calendar and trade dates. Your repeating schedule stays the same.'),
              confirmText: t('Swap dates'), onConfirm: () => change(day.iso, destination, true),
            })
            else if (destination) change(day.iso, destination)
          }}>
            {destinations.length || swaps.length ? <>
              <label>{t('Move to a free day')} <select required value={destination} onChange={e => selectDestination(e.target.value)}>
                <option value="">{t('Choose a date')}</option>
                <optgroup label={t('Free dates')}>{destinations.map(iso => <option key={iso} value={iso}>{fmtDate(iso, true)}</option>)}</optgroup>
                {swaps.length > 0 && <optgroup label={t('Swap with a scheduled workout')}>
                  {swaps.map(iso => <option key={iso} value={iso}>{t('{0} · swap', fmtDate(iso, true))}</option>)}
                </optgroup>}
              </select></label>
              <button type="submit" className="btn primary" disabled={!destination}>{swaps.includes(destination) ? t('Review date swap') : t('Move workout')}</button>
            </> : <p>{t('No free dates are available in this date range.')}</p>}
            <button type="button" className="btn ghost" onClick={() => chooseMove(null)}>{t('Cancel')}</button>
          </form>}
        </li>
      })}
    </ul>
  </section>
}
