import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useNavigate } from 'react-router-dom'
import { todayISO, exerciseNameText } from '../lib/format.ts'
import { exOr } from '../lib/exercises.ts'
import { t } from '../lib/i18n.js'
import { buildProfileDraft, estimateProfileSession, profileSessionConfig, PROFILE_DURATIONS } from '../lib/vital-profile-planner.js'
import { startFlow } from '../sheets.jsx'
import { Button } from './ui.jsx'

const labels = () => ({squat:t('Squat / knee'),hinge:t('Hip hinge'),push:t('Push'),pull:t('Pull'),core:t('Core'),bonus:t('Accessory work')})

function VitalWorkoutWizard({ owner, close }) {
  const [profile, setProfile] = useState({equipment:'bodyweight',goal:'basics',level:'beginner',minutes:20,avoid:[]})
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const set = (k,v) => { setProfile(p=>({...p,[k]:v})); setPreview(null); setError('') }
  const generate = event => {
    event.preventDefault()
    const day = new Date(todayISO()+'T12:00:00').getDay()
    const session = buildProfileDraft({...profile,days:[day]})?.sessions[0]
    if (!session?.ex.length || estimateProfileSession(session.ex)>profile.minutes) {
      setError(t('No workout fits those choices. Allow another movement or more time.'))
      return
    }
    setPreview(session)
    setError('')
  }
  const start = () => {
    const st = useStore.getState()
    if ((st.user?.id ?? null)!==owner) return close()
    if (st.S.active) { setError(t('Finish or resume your active workout first.')); return }
    startFlow([], {oneOff:{ owner, name:t('One-time workout'), ex:preview.ex.map(profileSessionConfig) }})
  }
  return <main className="narrow">
    <h1>{t('Build a one-time workout')}</h1>
    <p className="muted small">{t('Generates one session offline. It will not create a saved routine or change your calendar.')}</p>
    <form onSubmit={generate} className="vital-wizard">
      <label>{t('Available equipment')}<select value={profile.equipment} onChange={e=>set('equipment',e.target.value)}>
        <option value="bodyweight">{t('No equipment')}</option><option value="dumbbells">{t('Dumbbells')}</option><option value="gym">{t('Full gym')}</option>
      </select></label>
      <label>{t('Training focus')}<select value={profile.goal} onChange={e=>set('goal',e.target.value)}>
        <option value="basics">{t('General fitness')}</option><option value="strength">{t('Strength')}</option><option value="muscle">{t('Build muscle')}</option>
      </select></label>
      <label>{t('Experience')}<select value={profile.level} onChange={e=>set('level',e.target.value)}>
        <option value="beginner">{t('Beginner')}</option><option value="intermediate">{t('Intermediate')}</option>
      </select></label>
      <label>{t('Available time')}<select value={profile.minutes} onChange={e=>set('minutes',Number(e.target.value))}>
        {PROFILE_DURATIONS.map(n=><option key={n} value={n}>{t('{0} min',n)}</option>)}
      </select></label>
      <fieldset><legend>{t('Skip movements (optional)')}</legend>
        {Object.entries(labels()).map(([key,label])=><label key={key} className="vital-wizard-check">
          <input type="checkbox" checked={profile.avoid.includes(key)} onChange={e=>set('avoid',e.target.checked?[...profile.avoid,key]:profile.avoid.filter(x=>x!==key))} />{label}
        </label>)}
      </fieldset>
      <button type="submit" className="btn tinted">{t('Preview one-time workout')}</button>
    </form>
    {error && <p role="status">{error}</p>}
    {preview && <section aria-label={t('One-time workout preview')}>
      <p>{t('About {0} minutes. Use a manageable effort; weights are not prescribed.',estimateProfileSession(preview.ex))}</p>
      <ul>{preview.ex.map(row=><li key={row.id}>{exerciseNameText(exOr(row.id))} · {row.sec
        ? t('{0} × {1} sec',row.sets,row.sec) : t('{0} × {1} reps',row.sets,row.reps)} · {t('{0} sec rest',row.restSec)}</li>)}</ul>
      <Button onClick={start} variant="primary">{t('Start one-time workout')}</Button>
    </section>}
    <Button onClick={close} variant="ghost">{t('Cancel')}</Button>
  </main>
}

export default function VitalWorkoutWizardPage() {
  const owner = useStore(s=>s.user?.id ?? null)
  const nav=useNavigate()
  return <VitalWorkoutWizard key={owner??'guest'} owner={owner} close={()=>nav('/workout',{replace:true})} />
}
