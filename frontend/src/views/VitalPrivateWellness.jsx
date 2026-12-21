import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { api, appBase, remoteAuth } from '../lib/api.js'
import { readWellnessAuto, setWellnessAuto } from '../lib/vital-wellness-auto.js'
import { confirmSheet } from '../sheets.jsx'
import { t } from '../lib/i18n.js'

const serverKey = () => remoteAuth()?.base || appBase()

// A manual, per-date exchange. No requests happen on mount, and nothing the
// user typed is sent until an explicit confirmation after fetching the revision.
export default function VitalPrivateWellness({ owner, day, savedDay, onRestore }) {
  const enabled = useStore(s => s.config?.vital_wellness_sync === true && s.user?.id === owner)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const base = serverKey()
  const scope = JSON.stringify([owner,base,day])
  const [auto, setAuto] = useState(() => readWellnessAuto(owner,base))
  const active = useRef(null)
  const current = preview?.scope === scope ? preview : null
  useEffect(() => { active.current = scope; setPreview(null); setMessage(''); return () => { active.current = null } }, [scope])
  if (!enabled) return null
  const path = '/api/vital/wellness-day?date=' + encodeURIComponent(day)
  const headers = { 'x-opengym-account': owner }
  const stillOwns = () => active.current === scope && useStore.getState().user?.id === owner && serverKey() === base
    && useStore.getState().config?.vital_wellness_sync === true
  const run = async fn => {
    if (!stillOwns()) return
    setBusy(true)
    try { await fn() }
    catch (e) {
      if (e.status === 409) setPreview(null)
      if (stillOwns()) setMessage(e.message || t('The private server request did not finish.'))
    } finally { setBusy(false) }
  }
  const toggleAuto = () => {
    const change = active => {
      if (!stillOwns()) return
      try { setWellnessAuto(owner,base,active); setAuto(active) }
      catch { setMessage(t('Could not update the backup preference on this device.')) }
    }
    if (auto) return change(false)
    confirmSheet({
      title: t('Back up future saves to this private server?'),
      message: t('Whenever you save a wellness day on this device, its sleep, mood, water, food, supplements and notes can be backed up to this server. Old entries are not sent now. A conflicting server copy will not be replaced. You can turn this off anytime.'),
      confirmText: t('Enable backup on save'),
      onConfirm: () => change(true),
    })
  }
  const read = () => run(async () => {
    const result = await api(path, { headers })
    if (!stillOwns()) return
    setPreview({ ...result, scope })
    setMessage(result.entry ? t('Server copy ready to review.') : t('There is no server copy for this date.'))
  })
  const push = () => confirmSheet({
    title: t('Send {0} to your private server?', day),
    message: t('Sends the locally saved sleep, mood, water, food, supplements and notes for this date. It does not send your other dates or unsaved edits.'),
    confirmText: t('Send saved day'),
    onConfirm: () => run(async () => {
      const result = await api(path, { method:'PUT', headers, body:JSON.stringify({ rev:current.rev, entry:savedDay }) })
      if (!stillOwns()) return
      setPreview({ ...result, scope })
      setMessage(t('This date was saved on your private server.'))
    }),
  })
  const useCopy = () => confirmSheet({
    title: t('Use the server copy for {0} on this device?', day),
    message: t('Replaces the local entry for this date only. Nothing is uploaded.'),
    confirmText: t('Use server copy'),
    onConfirm: () => {
      if (!stillOwns() || current.entry?.day !== day) return
      try { onRestore(current.entry); setMessage(t('Server copy saved on this device.')) }
      catch (e) { setMessage(e.message || t('Could not save the server copy on this device.')) }
    },
  })
  const remove = () => confirmSheet({
    title: t('Delete the server copy of {0}?', day),
    message: t('The local saved day stays on this device.'),
    confirmText: t('Delete server copy'),
    onConfirm: () => run(async () => {
      const result = await api(path, { method:'PUT', headers, body:JSON.stringify({ rev:current.rev, entry:null }) })
      if (!stillOwns()) return
      setPreview({ ...result, scope })
      setMessage(t('Server copy deleted. The local day is unchanged.'))
    }),
  })
  return <section className="card" aria-label={t('Your private wellness server')}>
    <h2>{t('Your private wellness server')}</h2>
    <p className="small muted">{t('Private backup is separate from training and coach sharing. The server owner controls device access and can read the server copy.')}</p>
    <p className="small muted">{auto ? t('Backup on save is on for this device.') : t('Backup on save is off. Manual transfer is available.')}</p>
    <button type="button" disabled={busy} onClick={toggleAuto}>{auto ? t('Turn off backup on save') : t('Enable backup on save')}</button>
    <button type="button" disabled={busy} onClick={read}>{t('Check server copy')}</button>
    {current?.entry && <details>
      <summary>{t('Review server copy')}</summary>
      <p>{t('Sleep: {0} min · Water: {1} ml · Foods: {2}', current.entry.sleep_minutes ?? '–', current.entry.water ?? '–', current.entry.foods.length)}</p>
      <p>{t('Mood: {0} · Energy: {1}', current.entry.mood ?? '–', current.entry.energy ?? '–')}</p>
      {current.entry.foods.length > 0 && <ul>{current.entry.foods.map((f,i) => <li key={i}>{f.name} ({f.kcal ?? '–'} kcal)</li>)}</ul>}
      {current.entry.note && <p>{current.entry.note}</p>}
      {current.entry.supplements && <p>{current.entry.supplements}</p>}
    </details>}
    {current && <div className="vital-actions">
      {savedDay && <button type="button" disabled={busy} onClick={push}>{t('Send saved day')}</button>}
      {current.entry && <><button type="button" disabled={busy} onClick={useCopy}>{t('Use server copy')}</button>
        <button type="button" disabled={busy} onClick={remove}>{t('Delete server copy')}</button></>}
    </div>}
    {message && <p role="status">{message}</p>}
  </section>
}
