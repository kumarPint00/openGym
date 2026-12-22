import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t, tn } from '../lib/i18n.js'
import { Button, NumberField } from './ui.jsx'
import DateField from './DateField.jsx'
import BodyMap from './BodyMap.jsx'
import Icon from './Icon.jsx'
import { fmtDur, fmtVol, todayISO } from '../lib/format.ts'
import { sessionVolume, workSetsDone, setsDoneActive, setUnitsTotal, NOTE_MAX } from '../lib/history.ts'
import { loadOfWorkouts, rankOf } from '../lib/muscles.ts'
import { backfillEnd } from '../lib/backfill.js'
import { buildCompletedWorkout, sessionEnd } from '../lib/finish-workout.ts'
import { applyFinishReview, reviewDraft, FINISH_TYPES, FINISH_EFFORTS, NAME_MAX, providerChoices } from '../lib/vital-finish-review.js'
import { nativePlatform, MOBILE } from '../lib/mobile.js'
import { loadHealth, healthStatus } from '../lib/health-sync.js'
import { api } from '../lib/api.js'
import { sessionType } from '../lib/health-connect.js'
import { DEMO } from '../lib/demo.js'
import { isOn } from '../lib/modules.js'
import { offlineBuild } from '../lib/build-caps.js'
import './VitalFinishReview.css'

const noTargets = { health: false, strava: null, fitbit: null }
const snapshot = (active, tapAt) => buildCompletedWorkout(active, { end: active?.backfill ? backfillEnd(active) : sessionEnd(active, tapAt) })

function FinishReview({ expectedId, tapAt, close, onSave, onDiscard }) {
  const st = useStore(s => s.S)
  const user = useStore(s => s.user)
  const config = useStore(s => s.config)
  const A = st.active
  const preview = useMemo(() => A ? snapshot(A, tapAt) : null, [A, tapAt])
  const [initial] = useState(() => reviewDraft(preview))
  const [draft, setDraft] = useState(initial)
  const [targets, setTargets] = useState(noTargets)
  const [providerNotice, setProviderNotice] = useState('')
  const [healthName, setHealthName] = useState('Health Connect')
  const [saving, setSaving] = useState(false)
  const handled = useRef(false)
  const offered = config?.integrations?.providers || []
  const serverOffered = !!user && !DEMO && !offlineBuild() && isOn(st, 'integrations') && offered.some(x => x === 'strava' || x === 'fitbit')
  useEffect(() => {
    let live = true
    setTargets(noTargets); setProviderNotice('')
    if (MOBILE && isOn(st, 'health')) Promise.all([nativePlatform(), loadHealth(), healthStatus()]).then(([platform, settings, status]) => {
      if (!live) return
      setHealthName(platform === 'ios' ? 'Apple Health' : 'Health Connect')
      setTargets(p => ({ ...p, health: !!settings?.on && !!status?.granted && status?.status === 'available' }))
    }).catch(() => {})
    if (serverOffered) api('/api/integrations').then(data => {
      if (!live) return
      // A connected older server still has its global sharing policy. Do not suggest that this
      // client can alter it: per-workout safety needs the new server's outbox gate.
      if (data?.finishReviewSharing !== true) { setProviderNotice('Your server needs an update for per-workout sharing. Its existing integration preferences still apply.'); return }
      setTargets(p => ({ ...p, ...providerChoices(data, sessionType(preview)) }))
    }).catch(() => { if (live) setProviderNotice('Server sharing is unavailable. Your workout can still be saved on this device.') })
    return () => { live = false }
  }, [serverOffered, user?.id, isOn(st, 'health'), sessionType(preview)])
  const patch = (key, value) => setDraft(p => ({ ...p, [key]: value }))
  const share = (key, checked) => setDraft(p => ({ ...p, share: { ...p.share, [key]: checked ? targets[key] : key === 'health' ? false : null } }))
  if (!A || A.id !== expectedId || A.editingWorkoutId != null || !preview) return <><h3>{t('Workout saved')}</h3><Button onClick={close}>{t('Close')}</Button></>
  const done = setsDoneActive(A), total = setUnitsTotal(A.entries)
  const trained = loadOfWorkouts([preview])
  const checked = applyFinishReview(preview, draft, initial, { available: targets })
  const save = e => {
    e?.preventDefault()
    if (handled.current || checked.error) return
    handled.current = true; setSaving(true)
    // Save never issues an integration request; it persists exact consent for the existing,
    // permission-gated local sync or server outbox. A stale sheet cannot write to a new session.
    const ok = onSave({ draft, initial, available: targets, expectedId, end: tapAt })
    if (ok === false) { handled.current = false; setSaving(false) }
  }
  return <form className="vfinish" onSubmit={save} data-vital-finish-review>
    <div className="vfinish-kicker"><Icon name="flag" /> {t('SESSION REVIEW')}</div>
    <h3>{!done ? t('Nothing logged yet') : done < total ? t('Finish early?') : t('Finish workout?')}</h3>
    <p className="vfinish-lead">{!done ? t('You haven’t checked off any sets. Finish the workout anyway?') : done < total ? tn('{0} set still unchecked. Finish the workout now?', '{0} sets still unchecked. Finish the workout now?', total - done) : t('Review your session before saving. Nothing changes until you confirm.')}</p>
    <div className="vfinish-stats" aria-label={t('Session summary')}>
      <div><small>{t('Duration')}</small><strong data-vfinish-duration>{fmtDur(checked.workout ? checked.workout.end - checked.workout.start : preview.end - preview.start)}</strong></div>
      <div><small>{t('Volume')}</small><strong>{fmtVol(sessionVolume(preview, st), st.unit)}</strong></div>
      <div><small>{t('Sets')}</small><strong>{workSetsDone(preview)}<span>/{total}</span></strong></div>
    </div>
    <section className="vfinish-panel" aria-label={t('Workout details')}>
      <label className="vfinish-field"><span>{t('Workout name')}</span><input className="input" name="workout-name" autoComplete="off" value={draft.name} maxLength={NAME_MAX} onChange={e => patch('name', e.target.value)} required /></label>
      <div className="vfinish-fields">
        <div className="vfinish-field"><span>{t('Date')}</span><DateField value={draft.date} max={todayISO()} onChange={v => patch('date', v)} label={t('Date')} /></div>
        <label className="vfinish-field"><span>{t('Start time')}</span><input className="input" type="time" value={draft.time} onChange={e => patch('time', e.target.value)} required /></label>
        <label className="vfinish-field"><span>{t('Duration')} · {t('min')}</span><NumberField aria-label={t('Duration in minutes')} className="input" value={draft.duration} decimal={false} nullable onChange={v => setDraft(p => ({ ...p, duration: v, durationEdited: true }))} /></label>
        <label className="vfinish-field"><span>{t('Workout type')}</span><select className="input" value={draft.type} onChange={e => patch('type', e.target.value)}>{FINISH_TYPES.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}</select></label>
      </div>
      <p className="vfinish-help">{t('Duration is captured when you tap Finish. Edit it only if the logged time is wrong.')}</p>
    </section>
    <section className="vfinish-panel">
      <h4>{t('How did it feel?')}</h4>
      <div className="vfinish-efforts" role="group" aria-label={t('Perceived session effort')}>{FINISH_EFFORTS.map(([value, label]) => <button key={value} type="button" className={draft.effort === value ? 'selected' : ''} aria-pressed={draft.effort === value} aria-label={t(label)} onClick={() => patch('effort', draft.effort === value ? null : value)}><b>{value}</b><span>{t(label)}</span></button>)}</div>
      <label className="vfinish-field"><span>{t('Session note')}</span><textarea className="input" rows={3} maxLength={NOTE_MAX} placeholder={t('How the session went as a whole.')} value={draft.note} onChange={e => patch('note', e.target.value)} /></label>
    </section>
    {done > 0 && <section className="vfinish-panel vfinish-muscles"><h4>{t('What you just trained')}</h4><BodyMap load={trained} body={st.body} hits={rankOf(trained).worked} /></section>}
    <section className="vfinish-panel">
      <h4>{t('Share this workout')}</h4>
      <p className="vfinish-help">{t('Off by default. Only previously enabled integrations can receive this workout. No new connection or permissions are requested here.')}</p>
      {[['health', healthName], ['strava', 'Strava'], ['fitbit', 'Fitbit / Google Health']].map(([key, name]) => <label key={key} className="vfinish-sharing"><span><b>{t(name)}</b><small>{targets[key] ? t('Available') : t('Not connected')}</small></span><input type="checkbox" checked={!!draft.share[key] && !!targets[key]} disabled={!targets[key]} onChange={e => share(key, e.target.checked)} /></label>)}
      {providerNotice && <p className="vfinish-help" role="status">{t(providerNotice)}</p>}
    </section>
    <div className="vfinish-footer">
      {checked.error && <p className="vfinish-error" role="alert">{t(checked.error)}</p>}
      <Button type="submit" variant="primary" disabled={saving || !!checked.error} icon="checkCircle">{t('Finish and save')}</Button>
      <div className="vfinish-secondary"><Button type="button" onClick={close}>{t('Cancel')}</Button>{onDiscard && <Button type="button" variant="danger" onClick={() => { close(); onDiscard() }}>{t('Discard workout')}</Button>}</div>
    </div>
  </form>
}
export default FinishReview
