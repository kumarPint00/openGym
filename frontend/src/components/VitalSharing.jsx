import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { libraryOn } from '../lib/shared-api.js'
import { isOn, moduleBuilt } from '../lib/modules.js'
import { shareRoutineSheet } from './RoutineShare.jsx'
import { importPlanFile } from '../sheets.jsx'

export default function VitalSharing() {
  const routines = useStore(s => s.S.routines)
  const moduleOn = useStore(s => isOn(s.S, 'community'))
  const canBrowse = useStore(s => libraryOn(s.config, s.user))
  const [routineId, pick] = useState('')
  const choices = (routines || []).filter(r => r?.id && Array.isArray(r.ex) && r.ex.length)
  const current = choices.find(r => r.id === routineId) || choices[0]
  const hosted = import.meta.env.VITE_VITAL_HOSTED === '1'
  const selectFile = e => {
    const file = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (file) importPlanFile(file)
  }

  return <section className="card vital-you-overview" aria-labelledby="vital-you-sharing">
    <h2 id="vital-you-sharing">{t('Sharing')}</h2>
    <p className="small dim">{t('Send someone a routine directly, without posting to a feed. Choose the recipient in your device’s share sheet or paste the link yourself.')}</p>
    {current ? <div className="vital-share-picker">
      <label htmlFor="vital-share-routine">{t('Choose a routine')}</label>
      <select id="vital-share-routine" className="input" value={current.id} onChange={e => pick(e.target.value)}>
        {choices.map(r => <option key={r.id} value={r.id}>{r.name || t('Routine')}</option>)}
      </select>
      <button type="button" className="btn tinted" onClick={() => shareRoutineSheet(current)}>{t('Share with a friend')}</button>
    </div> : <p>{t('No routines to share yet. Create one in Plan, or start from a saved workout.')}</p>}
    <div className="vital-you-recovery-links">
      {!current && <Link className="btn tinted" to="/plan">{t('Open Plan')}</Link>}
      <Link className="btn ghost" to="/history">{t('Share a past workout')}</Link>
      <label className="btn ghost vital-share-file">
        {t('Import a friend’s plan file')}
        <input aria-label={t('Import a friend’s plan file')} type="file" accept=".json,application/json" onChange={selectFile} />
      </label>
    </div>
    <p className="small dim">{t('From History, open a workout and choose “Share with a friend” in its options. VITAL shares an editable routine, not a public workout post.')}</p>
    {moduleBuilt('community') && <details className="vital-share-library">
      <summary>{t('Server community')}</summary>
      <p className="small dim">{t('This library is for people on the same self-hosted server. An item is visible to everyone on that server, not only to one friend. Nothing is posted automatically.')}</p>
      {moduleOn && canBrowse ? <Link className="btn tinted" to="/community">{t('Open server community')}</Link>
        : !moduleOn ? <Link className="btn ghost" to="/settings/modules">{t('Community is off in Modules')}</Link>
        : hosted ? <p>{t('This hosted web version does not provide a community server. Direct routine sharing still works.')}</p>
        : <Link className="btn ghost" to="/settings/account">{t('Open account settings')}</Link>}
    </details>}
  </section>
}
