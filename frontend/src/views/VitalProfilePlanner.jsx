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
import { toCoachIntake } from '../lib/vital-profile-ai.js'
import { useCoachGate } from '../lib/use-coach-gate.js'
import { MOBILE } from '../lib/mobile.js'
import { isOn } from '../lib/modules.js'
import './vital-profile-planner.css'

const groupNames = () => ({
  squat: t('Squats & lunges'), hinge: t('Hip hinges & bridges'), push: t('Pressing'),
  pull: t('Pulling & upper back'), core: t('Core work'), bonus: t('Accessory exercises'),
})

function ProfileSelect({ label, value, onChange, options, optional = false }) {
  return <label className="vp-field">{label}
    <select className="input" value={value} onChange={e => onChange(e.target.value)} required={!optional}>
      <option value="" disabled={!optional}>{optional ? t('Not specified') : t('Choose one')}</option>
      {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
    </select>
  </label>
}

const emptyProfile = () => ({ goal: '', level: '', equipment: '', days: [], minutes: '', avoid: [],
  age: '', height: '', weight: '', diet: '', workActivity: '', workSchedule: '', sleep: '', recovery: '' })
const kindName = kind => ({ upper: t('Upper body'), lower: t('Lower body'), full: t('Full body'),
  push: t('Push'), pull: t('Pull'), legs: t('Legs'), light: t('Light technique day') })[kind] || t('Full body')
function OptionalNumber({ label, value, onChange, min, max, step = 1 }) {
  return <label className="vp-field">{label}<input className="input" type="number" inputMode="decimal" min={min} max={max} step={step}
    value={value} onChange={e => onChange(e.target.value)} /></label>
}

// Separate from workout sync/backup. Personal answers are stored only by opt-in and
// isolated to the current local guest or signed-in account.
function localProfileKey(userId, guest) {
  return userId ? 'vital-planner-profile-v2:' + encodeURIComponent(userId) : guest ? 'vital-planner-profile-v2:guest' : null
}
function readProfile(key) {
  if (!key) return null
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null')
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null
    const clean = emptyProfile()
    for (const key of Object.keys(clean)) {
      if (key === 'days') clean.days = Array.isArray(data.days) ? [...new Set(data.days.filter(v => Number.isInteger(v) && v >= 0 && v <= 6))] : []
      else if (key === 'avoid') clean.avoid = Array.isArray(data.avoid) ? data.avoid.filter(v => PROFILE_GROUPS.includes(v)) : []
      else if (typeof data[key] === 'string') clean[key] = data[key].slice(0, 100)
    }
    return clean
  } catch { return null }
}
export default function VitalProfilePlanner() {
  const userId = useStore(s => s.user?.id)
  const guest = useStore(s => s.isGuest())
  const key = localProfileKey(userId, guest)
  return <ProfilePlanner key={key || 'unremembered'} storageKey={key}/>
}

function ProfilePlanner({storageKey}) {
  const navigate = useNavigate()
  const coachGate=useCoachGate()
  const coachOn=useStore(s=>isOn(s.S,'coach'))
  const ws = useStore(s => weekStartOf(s.S))
  const order = weekOrder(ws)
  const update = useStore(s => s.update)
  const [profile, setProfile] = useState(() => readProfile(storageKey) || emptyProfile())
  const [remember, setRemember] = useState(() => !!readProfile(storageKey))
  const [rememberStatus, setRememberStatus] = useState('')
  const forgetProfile = () => {
    try { if (storageKey) localStorage.removeItem(storageKey) } catch { setRememberStatus(t('Could not clear saved answers.')); return }
    setRemember(false); setRememberStatus(t('Saved answers cleared from this device.'))
  }
  const [draft, setDraft] = useState(null)
  const [description, setDescription] = useState('')
  const [prefillStatus,setPrefillStatus] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const title = useRef(null)
  const labels = groupNames()
  const goals = { basics: t('Build a training habit'), strength: t('Gain strength'), muscle: t('Build muscle'), fitness: t('General fitness'), 'fat-loss': t('Fat loss') }
  const gear = { bodyweight: t('Bodyweight only'), dumbbells: t('Dumbbells and floor space'), gym: t('Full gym with machines and free weights') }
  const experience = { beginner: t('New or returning'), intermediate: t('Intermediate — training regularly'), advanced: t('Advanced — experienced resistance training') }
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
    if (remember && storageKey) {
      try { localStorage.setItem(storageKey, JSON.stringify(profile)); setRememberStatus('') }
      catch { setRememberStatus(t('Could not remember answers on this device.')) }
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
        session.kind === 'full' ? t('Full body · Session {0}', i + 1)
          : kindName(session.kind) + ' · ' + t(DAYS[session.day]))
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
      <section className="card vp-personal">
        <h2>{t('About you (optional)')}</h2>
        <p className="small dim">{t('Use your own current information. Body measurements do not determine your starting load or medical risk. Answers stay on this device; remembering them is optional.')}</p>
        <div className="vp-grid">
          <OptionalNumber label={t('Age (years, adults only)')} value={profile.age} onChange={v => set('age', v)} min={18} max={100} />
          <OptionalNumber label={t('Height (cm)')} value={profile.height} onChange={v => set('height', v)} min={100} max={250} step={0.1}/>
          <OptionalNumber label={t('Body weight (kg)')} value={profile.weight} onChange={v => set('weight', v)} min={30} max={300} step={0.1}/>
          <ProfileSelect optional label={t('Diet preference')} value={profile.diet} onChange={v => set('diet', v)} options={[
            ['mixed',t('Mixed diet')],['vegetarian',t('Vegetarian')],['vegan',t('Vegan')],['other',t('Other')]]}/>
          <ProfileSelect optional label={t('Daily work and activity')} value={profile.workActivity} onChange={v => set('workActivity', v)} options={[
            ['desk',t('Mostly sitting')],['active',t('Standing or walking')],['physical',t('Physically demanding work')]]}/>
          <ProfileSelect optional label={t('Work schedule')} value={profile.workSchedule} onChange={v => set('workSchedule', v)} options={[
            ['regular',t('Regular daytime hours')],['night',t('Night shifts')],['rotating',t('Rotating or irregular shifts')]]}/>
          <ProfileSelect optional label={t('Typical sleep')} value={profile.sleep} onChange={v => set('sleep', v)} options={[
            ['short',t('Less than 6 hours')],['moderate',t('6–7 hours')],['adequate',t('7 or more hours')]]}/>
          <ProfileSelect optional label={t('Current recovery')} value={profile.recovery} onChange={v => set('recovery', v)} options={[
            ['low',t('Often tired or under-recovered')],['normal',t('Usually feel recovered')]]}/>
        </div>
        {storageKey && <div className="vp-personal-memory">
          <label><input type="checkbox" checked={remember} onChange={e=>{if(e.target.checked){setRemember(true);setRememberStatus('')}else forgetProfile()}} /> {t('Remember my answers on this device')}</label>
          <p className="small dim">{t('Not synced or included in your training backup. Avoid remembering personal answers on a shared device.')}</p>
          <Button type="button" variant="ghost" onClick={forgetProfile}>{t('Forget saved answers')}</Button>
          {rememberStatus && <p role="status" className="small">{rememberStatus}</p>}
        </div>}
      </section>
      <fieldset className="card vp-options">
        <legend>{t('Which days work for you?')}</legend>
        <p className="small dim">{t('Pick between 1 and 7 days. Longer schedules can include light days.')}</p>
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
      {coachOn&&<section className="card vp-ai">
        <h2>Generate with AI Coach</h2>
        <p className="small muted">Your configured language model selects exercises and effort using your answers and preferences. VITAL enforces selected days, available equipment, movement exclusions, recovery limits and session duration. Use your own local model (Ollama or LM Studio) for no provider subscription. Use the movement exclusion buttons for firm restrictions. Nothing is sent until you approve.</p>
        <Button type="button" variant="tinted" disabled={!toCoachIntake(profile,description)||(!coachGate.ok&&!MOBILE)} onClick={()=>{
          const vitalIntake=toCoachIntake(profile,description)
          if(!vitalIntake)return
          navigate(coachGate.ok?'/coach/intake':'/coach/setup',{state:{vitalIntake}})
        }}>{coachGate.ok?'Review answers and generate with AI':MOBILE?'Configure local AI Coach':'Connect a self-hosted AI Coach first'}</Button>
      </section>}
        <Button type="button" onClick={() => navigate('/plan/programmes')}>{t('Browse starter programmes instead')}</Button>
      </div>
      <p className="small dim">{t('Generated on this device. No account, cloud AI or subscription required.')}</p>
    </form> : <form className="vp-form" onSubmit={save}>
      <p className="vp-lead">{goals[profile.goal]} · {gear[profile.equipment]} · {t('Up to {0} minutes per session', draft.minutes)}</p>
      <div className="card vp-overview">
        <h2>{t('Why this plan')}</h2>
        <p>{draft.ppl ? t('Push, pull and legs alternate to spread work across muscle groups.')
          : draft.highFrequency ? t('Your available days include planned light technique sessions to limit weekly lifting volume.')
          : draft.split ? t('Alternating upper- and lower-body days limits repeating the same movements back to back.')
          : t('Full-body sessions give you several movement patterns in the days you chose.')}</p>
        {draft.sessions.some(s => s.kind === 'light') && <p className="small">{t('Keep light sessions easy. Rest instead if you need recovery; light days are not extra hard workouts.')}</p>}
        {draft.reduced && <p className="small">{t('Your work activity, sleep or recovery answers suggest starting with fewer sets and lower effort.')}</p>}
        {profile.level === 'advanced' && !draft.reduced && <p className="small">{t('Advanced training uses a higher planned effort for strength and muscle goals, while keeping a lighter fourth week.')}</p>}
        {profile.workSchedule && profile.workSchedule !== 'regular' && <p className="small">{t('With irregular or night shifts, place workouts after sufficient rest rather than forcing a fixed time.')}</p>}
        {(profile.age || profile.height || profile.weight) && <p className="small">{t('Your baseline: {0}', [profile.age && t('{0} years',profile.age),profile.height && t('{0} cm',profile.height),profile.weight && t('{0} kg',profile.weight)].filter(Boolean).join(' · '))} · {t('Choose starting loads by controlled movement, not body size.')}</p>}
        {profile.diet && <p className="small">{profile.diet === 'vegan' || profile.diet === 'vegetarian' ? t('Plan regular meals with protein-rich foods such as beans, lentils or tofu, and drink water.') : t('Plan regular meals with protein-rich foods, and drink water.')}</p>}
        {profile.goal === 'fat-loss' && <p className="small">{t('This plan focuses on sustainable activity and resistance training, not a calorie prescription or a promised weight change.')}</p>}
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
        <header><h2>{t(DAYN[session.day])} · {kindName(session.kind)}</h2>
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
