import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { DAYS, DAYN, exerciseNameText, weekOrder, weekStartOf } from '../lib/format.ts'
import { exOr } from '../lib/exercises.ts'
import { Button } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import {
  buildProfileDraft, estimateProfileSession, saveProfileDraft, swapProfileMove, changeProfileSets,
  PROFILE_GROUPS, PROFILE_DURATIONS, PROFILE_MAX_DAYS,
} from '../lib/vital-profile-planner.js'
import { profileTextPrefill } from '../lib/vital-profile-text.js'
import './vital-profile-planner.css'

const groupNames = () => ({
  squat: t('Squats & lunges'), hinge: t('Hip hinges & bridges'), push: t('Pressing'),
  pull: t('Pulling & upper back'), core: t('Core work'), bonus: t('Accessory exercises'),
})

function ProfileSelect({ label, value, onChange, options }) {
  return <label className="vp-field">{label}
    <select className="input" value={value} onChange={e => onChange(e.target.value)} required>
      <option value="" disabled>{t('Choose one')}</option>
      {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
    </select>
  </label>
}

export default function VitalProfilePlanner() {
  const navigate = useNavigate()
  const ws = useStore(s => weekStartOf(s.S))
  const order = weekOrder(ws)
  const update = useStore(s => s.update)
  const [profile, setProfile] = useState({ goal: '', level: '', equipment: '', days: [], minutes: '', avoid: [] })
  const [draft, setDraft] = useState(null)
  const [description, setDescription] = useState('')
  const [prefillStatus,setPrefillStatus] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const title = useRef(null)
  const labels = groupNames()
  const goals = { basics: t('Build a training habit'), strength: t('Gain strength'), muscle: t('Build muscle') }
  const gear = { bodyweight: t('Bodyweight only'), dumbbells: t('Dumbbells and floor space'), gym: t('Full gym with machines and free weights') }
  const experience = { beginner: t('New or returning'), intermediate: t('Training regularly') }
  const set = (key, value) => { setProfile(p => ({ ...p, [key]: value })); setError('') }
  const switchStep = (next) => {
    setDraft(next)
    setError('')
    title.current?.focus()
    title.current?.scrollIntoView({ block: 'start' })
  }
  const generate = e => {
    e.preventDefault()
    if (!profile.days.length) { setError(t('Choose at least one training day.')); return }
    const result = buildProfileDraft({ ...profile, minutes: Number(profile.minutes) }, order)
    if (!result?.sessions.length || result.sessions.some(s => !s.ex.length)) {
      setError(t('No workouts fit these choices. Allow a movement or change your schedule.'))
      return
    }
    if (!name.trim()) setName(t('My 4-week plan'))
    switchStep(result)
  }
  const editSession = (index, fn) => setDraft(prev => ({ ...prev, sessions: prev.sessions.map((s, i) => i === index ? fn(s) : s) }))
  const save = e => {
    e.preventDefault()
    if (saved || !draft || !name.trim()) return
    let p
    update(s => {
      p = saveProfileDraft(s, draft, name, (session, i) =>
        session.kind === 'upper' ? t('Upper body · {0}', t(DAYS[session.day]))
          : session.kind === 'lower' ? t('Lower body · {0}', t(DAYS[session.day]))
            : t('Full body · Session {0}', i + 1))
    })
    if (!p) { setError(t('Could not save this plan. Check the sessions and try again.')); return }
    setSaved(true)
    navigate('/plan/prog/' + p.id, { replace: true })
  }

  return <main className="narrow vp">
    <div className="hdr vp-head">
      <button type="button" className="iconbtn" data-back="/plan" onClick={() => navigate('/plan')} aria-label={t('Back to Plan')}><Icon name="chevronLeft" /></button>
      <div><p className="vp-kicker">{t('VITAL PLAN BUILDER')}</p><h1 ref={title} tabIndex={-1}>{draft ? t('Your 4-week plan') : t('Build my plan')}</h1></div>
    </div>
    {!draft ? <form className="vp-form" onSubmit={generate}>
      <p className="vp-lead">{t('Start with your goal, your equipment and the days you can actually train. Preview your plan before saving anything.')}</p>
      <section className="card vp-text-prefill" aria-label={t('Describe your training preferences')}>
        <h2>{t('Describe your plan (optional)')}</h2>
        <p className="small muted">{t('Quick offline prefill using English phrases, not a cloud AI service. You still choose and review every field.')}</p>
        <label className="vp-field">{t('Training preferences')}<textarea className="input" rows={3} maxLength={500} value={description} onChange={e=>{setDescription(e.target.value);setPrefillStatus('')}} placeholder={t('Beginner, build muscle, dumbbells only, 30 minutes, Monday and Thursday')} /></label>
        <Button type="button" variant="tinted" disabled={!description.trim()} onClick={()=>{
          const result=profileTextPrefill(description)
          setProfile(p=>({...p,...result.values})); setError('')
          setPrefillStatus(result.medical?t('A health or injury concern needs individual advice. No fields were filled.'):Object.keys(result.values).length?t('Recognized preferences filled. Review every field and select any missing values.'):t('No unambiguous preferences recognized. Fill the form manually.'))
        }}>{t('Fill recognized preferences')}</Button>
        {prefillStatus&&<p className="small muted" role="status">{prefillStatus}</p>}
      </section>
      <div className="card vp-grid">
        <ProfileSelect label={t('What’s your goal?')} value={profile.goal} onChange={v => set('goal', v)} options={Object.entries(goals)} />
        <ProfileSelect label={t('Training experience')} value={profile.level} onChange={v => set('level', v)} options={Object.entries(experience)} />
        <ProfileSelect label={t('Equipment available')} value={profile.equipment} onChange={v => set('equipment', v)} options={Object.entries(gear)} />
        <ProfileSelect label={t('Time per workout')} value={profile.minutes} onChange={v => set('minutes', v)} options={PROFILE_DURATIONS.map(n => [n, t('{0} minutes', n)])} />
      </div>
      <fieldset className="card vp-options">
        <legend>{t('Which days work for you?')}</legend>
        <p className="small dim">{t('Pick between 1 and 4 days.')}</p>
        <div className="vp-days">{order.map(day => <button key={day} type="button" className={'chip' + (profile.days.includes(day) ? ' on' : '')}
          aria-label={t(DAYN[day])} aria-pressed={profile.days.includes(day)} disabled={profile.days.length >= PROFILE_MAX_DAYS && !profile.days.includes(day)}
          onClick={() => set('days', profile.days.includes(day) ? profile.days.filter(d => d !== day) : [...profile.days, day])}>{t(DAYS[day])}</button>)}</div>
      </fieldset>
      <fieldset className="card vp-options">
        <legend>{t('Movements to leave out (optional)')}</legend>
        <p className="small dim">{t('These are exercise preferences, not an injury or rehabilitation assessment.')}</p>
        <div className="vp-days">{PROFILE_GROUPS.map(group => <button key={group} type="button" className={'chip' + (profile.avoid.includes(group) ? ' on' : '')} aria-pressed={profile.avoid.includes(group)}
          onClick={() => set('avoid', profile.avoid.includes(group) ? profile.avoid.filter(g => g !== group) : [...profile.avoid, group])}>{labels[group]}</button>)}</div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="vp-actions">
        <Button type="submit" variant="primary" icon="sparkles">{t('Generate my plan')}</Button>
        <Button type="button" onClick={() => navigate('/plan/programmes')}>{t('Browse starter programmes instead')}</Button>
      </div>
      <p className="small dim">{t('Generated on this device. No account, cloud AI or subscription required.')}</p>
    </form> : <form className="vp-form" onSubmit={save}>
      <p className="vp-lead">{goals[profile.goal]} · {gear[profile.equipment]} · {t('Up to {0} minutes per session', draft.minutes)}</p>
      <div className="card vp-overview">
        <h2>{t('Why this plan')}</h2>
        <p>{draft.split ? t('Alternating upper- and lower-body days limits repeating the same movements back to back.')
          : t('Full-body sessions give you several movement patterns in the days you chose.')}</p>
        {draft.hasAdjacent && !draft.split && <p className="small">{t('You picked back-to-back days. Keep the effort comfortable or spread out the days if you need more recovery.')}</p>}
        {profile.equipment === 'bodyweight' && !profile.avoid.includes('pull') && <p className="small">{t('Without pulling equipment, upper-back floor work replaces rows and pulldowns.')}</p>}
        {profile.avoid.length > 0 && <p className="small">{t('Left out: {0}', profile.avoid.map(g => labels[g]).join(', '))}</p>}
        <ol className="vp-weeks">
          {[t('Learn the movements'), t('Repeat with clean reps'), t('Increase effort only if comfortable'), t('Back off and review')].map((label, i) =>
            <li key={label}><strong>{t('Week {0}', i + 1)}</strong><span>{label}</span></li>)}
        </ol>
        <p className="small dim">{t('Start with a load you control and finish sets with reps to spare. In week 4, use lighter weights or stop earlier on bodyweight sets. Nothing here requires testing a maximum.')}</p>
      </div>
      {draft.sessions.map((session, index) => <section className="card vp-session" key={session.day}>
        <header><h2>{t(DAYN[session.day])} · {session.kind === 'upper' ? t('Upper body') : session.kind === 'lower' ? t('Lower body') : t('Full body')}</h2>
          <span className="tag acc">{t('About {0} min', estimateProfileSession(session.ex))}</span></header>
        <ul>{session.ex.map((row, j) => {
          const exercise = exerciseNameText(exOr(row.id))
          return <li key={row.group} className="vp-move">
            <div>
              {row.options.length > 1 ? <select className="input" aria-label={t('{0} exercise on {1}', labels[row.group], t(DAYN[session.day]))}
                value={row.id} onChange={e => {
                  const id = e.target.value
                  editSession(index, s => ({ ...s, ex: s.ex.map((r, i) => i === j ? swapProfileMove(r, id) : r) }))
                }}>{row.options.map(id => <option key={id} value={id}>{exerciseNameText(exOr(id))}</option>)}</select> : <strong>{exercise}</strong>}
              <div className="small dim">{row.sec ? t('{0} × {1} sec', row.sets, row.sec) : t('{0} × {1} reps', row.sets, row.reps)} · {t('{0} sec rest', row.restSec)}</div>
            </div>
            <div className="vp-set">
              <button type="button" className="chip" disabled={row.sets <= 1} aria-label={t('Remove one set of {0} on {1}', exercise, t(DAYN[session.day]))}
                onClick={() => editSession(index, s => changeProfileSets(s, j, -1, draft.minutes))}>−</button>
              <button type="button" className="chip" disabled={changeProfileSets(session, j, 1, draft.minutes) === session} aria-label={t('Add one set of {0} on {1}', exercise, t(DAYN[session.day]))}
                onClick={() => editSession(index, s => changeProfileSets(s, j, 1, draft.minutes))}>+</button>
            </div>
          </li>
        })}</ul>
      </section>)}
      <label className="vp-field">{t('Name your plan')}<input className="input" required maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
      <p className="small dim">{t('Saving adds a programme and new routines. It leaves your current schedule and workout history as they are. You choose when to start it. Week 1 begins in the calendar week you start.')}</p>
      {error && <p role="alert">{error}</p>}
      <div className="vp-actions">
        <Button type="submit" variant="primary" disabled={saved || !name.trim()}>{t('Save to my programmes')}</Button>
        <Button type="button" onClick={() => switchStep(null)}>{t('Change my answers')}</Button>
      </div>
    </form>}
  </main>
}
