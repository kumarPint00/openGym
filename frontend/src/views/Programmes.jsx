// Plan → Programmes (#159): the list, a programme's weeks, and the running one's controls. The
// model is lib/programmes.js; this screen only ever writes through it.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, tn, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { DAYS, DAYN, exerciseNameText, fmtNum, todayISO, weekOrder, weekStartOf } from '../lib/format.ts'
import { confirmSheet, exportProgrammeFile } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import { Thumb } from '../components/Media.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { Button, NumberField, Row, Section, Stepper, Switch } from '../components/ui.jsx'
import { effortOf, modeOf, isBw } from '../lib/history.ts'
import { exOr } from '../lib/exercises.ts'
import { weightIncrement } from '../lib/progression.ts'
import { REST } from '../lib/rotation.js'
import { cancelProgrammeStart, isProgrammeStartDate, programmeStartConflict, programmeStartPreview,
  programmeStartReviewsMatch, scheduledStartOf, scheduleProgrammeStart } from '../lib/programme-start-date.js'
import { buildExploreProgramme, exploreProgrammeOptions } from '../lib/vital-programme-explore.js'
import './vital-programme-explore.css'
import PremiumProgrammeDiscovery from './PremiumProgrammeDiscovery.jsx'
import { exView, viewTarget, exUnitOf } from '../lib/ex-unit.js'
import { dbLoadOf } from '../lib/dumbbells.ts'
import {
  programmesOf, programmeById, programmeStatus, newProgramme, saveProgramme, deleteProgramme, resizeWeeks,
  stepWeek, cleanWeek, currentSchedule, startProgramme, pauseProgramme, resumeProgramme, endProgramme,
  repeatProgramme, programmeRoutineIds, pctWeight, rpeAs, cleanPct, programmeChip, MAX_WEEKS, REPEAT_BUMP,
} from '../lib/programmes.js'

// Names and blurbs as t() literals, for check-source-strings.mjs (see lib/starter.js).
const STARTER_COPY = {
  'vital-5x5-practice-6': () => ({name:t('5×5 upper/lower practice, 6 weeks'),about:t('Three distinct gym days; five by five main lifts with assistance work and lighter weeks. Rest between sets and use safe technique.')}),
  'vital-5x5-foundation-8': () => ({name:t('5×5 introduction, 8 weeks'),about:t('Three barbell days; five sets of five on primary lifts except deadlifts, with lighter weeks. Begin with technique loads and rack safeties.')}),
  'vital-cross-training-gym-6': () => ({name:t('CrossFit-style mixed gym conditioning, 6 weeks'),about:t('Original mixed strength and conditioning, not affiliated with CrossFit. Controlled sets with rest, not a timed race or high-intensity prescription.')}),
  'vital-cross-training-home-6': () => ({name:t('CrossFit-style home conditioning, 6 weeks'),about:t('Original functional fitness training, not affiliated with CrossFit. No racing or forced intensity; rest as needed. Stop painful movements.')}),
  'vital-weightlifting-practice-8': () => ({name:t('Olympic lifting practice, 8 weeks'),about:t('Three technical sessions weekly for experienced weightlifters with qualified coaching, suitable platform and light loads. No maximum attempts.')}),
  'vital-weightlifting-foundation-6': () => ({name:t('Olympic lift technique, 6 weeks'),about:t('Already trained weightlifters only, with qualified coach, light weights and suitable platform. Practice the hang clean and snatch; no unsupervised learning.')}),
  'vital-powerlifting-strength-8': () => ({name:t('Powerlifting strength practice, 8 weeks'),about:t('Four days for advanced lifters; low-rep technical practice, never a maximum attempt. Use appropriate safeties and coach supervision.')}),
  'vital-powerlifting-volume-8': () => ({name:t('Powerlifting base volume, 8 weeks'),about:t('Submaximal squat, bench and deadlift practice for experienced lifters. Use rack safeties and a spotter where needed; no max testing.')}),
  'vital-hypertrophy-home-6': () => ({name:t('Dumbbell full-body muscle, 6 weeks'),about:t('Three sessions using dumbbells and floor space. Start light and increase only when reps are controlled.')}),
  'vital-hypertrophy-ppl-6': () => ({name:t('Push/pull/legs hypertrophy, 6 weeks'),about:t('Three gym sessions emphasizing different muscle groups. Keep repetitions controlled, with lighter weeks.')}),
  'vital-hypertrophy-8': () => ({name:t('Upper/lower hypertrophy, 8 weeks'),about:t('Four gym days, two upper and two lower. Build effort gradually with two lighter weeks. Choose manageable loads.')}),
  'strength-4': () => ({ name: t('Strength block, 4 weeks'), about: t('Three days on the 5×5 routines, a little heavier every week, then a light week to bounce back.') }),
  'hypertrophy-6': () => ({ name: t('Upper / lower by effort, 6 weeks'), about: t('Four days. Your progression picks the weights, the effort climbs to RPE 9, then a deload.') }),
  'linear-12': () => ({ name: t('Linear 5×5 style, 12 weeks'), about: t('Three days of plain linear progression, with a deload every fourth week.') }),
  'vital-home-4': () => ({ name: t('At-home foundation'), about: t('Alternate two bodyweight routines. Inverted rows need a stable table that can support your weight.') }),
  'vital-dumbbell-4': () => ({ name: t('Dumbbell muscle builder'), about: t('Alternate two full-body sessions with dumbbells, then finish with a lighter week.') }),
  'vital-band-4': () => ({ name: t('Resistance band basics'), about: t('Alternate two sessions using bands. The kneeling pulldown needs a secure high anchor.') }),
  'vital-floor-4': () => ({ name:t('Two-day floor training'), about:t('Two short full-body workouts using floor space only. No table, bench, or pull-up bar.') }),
  'vital-db-split-5': () => ({ name:t('Dumbbell upper / lower'), about:t('Four sessions per week with dumbbells and floor space, no bench. A lighter fifth week follows the block.') }),
  'vital-machine-4': () => ({ name:t('Machine strength foundations'), about:t('Three beginner gym sessions per week using leg press, chest press and cable pulls.') }),
  'vital-powerlifting-6': () => ({ name:t('Powerlifting technique, 6 weeks'),about:t('Three submaximal practice sessions for lifters who already know squat, bench and deadlift. Use a rack, safeties or spotter, and a load you can control. No maximum attempts.') }),
  'vital-weightlifting-technique-4': () => ({ name:t('Olympic lifting technique, 4 weeks'),about:t('For experienced lifters with a qualified coach, suitable platform and light technical loads. Clean pulls, power snatch and overhead squat practice. Do not start unfamiliar Olympic lifts from this template alone.') }),
  'vital-functional-4': () => ({ name:t('Functional conditioning foundation'),about:t('Two bodyweight practice sessions a week, using floor space only. Move at a controlled pace, take rests as needed and stop any painful movement. No racing or scores.') }),
  'vital-full-body-4': () => ({ name: t('Gym foundations'), about: t('Train your full body three days a week. Begin at a comfortable effort while you learn the movement patterns.') }),
}

const RPES = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10]
const rpeText = (rpe, S) => { const r = rpeAs(rpe, effortOf(S)); return `${r.k} ${fmtNum(r.v)}` }

export function weekSummary(w, S) {
  const c = cleanWeek(w)
  const parts = []
  if (c.deload) parts.push(t('Deload week'))
  if (c.rpe != null) parts.push(rpeText(c.rpe, S))
  const n = Object.values(c.t || {}).filter(x => x.pct != null).length
  if (n) parts.push(tn('{0} lift at a %1RM', '{0} lifts at a %1RM', n))
  return parts.length ? parts.join(' · ') : t('Nothing set, progression as usual')
}

function scheduleSummary(S, p) {
  const name = id => (id === REST ? t('Rest day') : (S.routines || []).find(r => r.id === id)?.name)
  if (p.sequence) return p.sequence.map(name).filter(Boolean).join(' → ')
  return weekOrder(weekStartOf(S)).filter(d => p.days?.[d]?.length)
    .map(d => `${t(DAYS[d])} ${p.days[d].map(name).filter(Boolean).join(' + ')}`).join(' · ')
}

function confirmStart(p) {
  confirmSheet({
    title: t('Start “{0}”?', p.name || t('Programme')),
    message: programmeStatus(useStore.getState().S)
      ? t('Starting this programme ends the active one and switches your schedule. Your original plan returns when you end the new programme.')
      : t('Its schedule takes over your plan until you end it. Then your plan comes back as it was.'),
    confirmText: t('Start programme'),
    onConfirm: () => {
      let started = false
      useStore.getState().update(s => {
        started = startProgramme(s, p.id)
        if (started) cancelProgrammeStart(s, p.id)
      })
      if (started) useUI.getState().toast(t('Week 1 starts now. Have fun!'))
    },
  })
}
function confirmEnd(name) {
  confirmSheet({
    title: t('End “{0}”?', name || t('Programme')),
    message: t('Your plan from before it comes back.'),
    confirmText: t('End programme'),
    onConfirm: () => useStore.getState().update(s => { endProgramme(s) }),
  })
}

function futureConflictText(key, preview) {
  switch (key) {
    case 'noSchedule': return t('Add at least one available routine to this programme first.')
    case 'anotherScheduled': return t('Cancel the other scheduled programme before choosing a new start.')
    case 'managed': return t('End your current programme or switch your rotation to a weekly plan before scheduling this start.')
    case 'workout': return t('Finish or discard your open workout before this programme can start.')
    case 'dated': return t('Your dated plans are protected. Move those sessions to before the start, or choose a date after your last dated plan: {0}.', preview.datedConflicts.at(-1))
    default: return ''
  }
}

function ProgrammeStartDate({ S, p }) {
  const [open, setOpen] = useState(false)
  const [on, setOn] = useState('')
  const [result, setResult] = useState('')
  const nav = useNavigate()
  const today = todayISO()
  const pending = scheduledStartOf(p)
  const requested = pending && pending <= today ? today : pending || on
  const preview = programmeStartPreview(S, p.id, requested)
  const conflict = preview && programmeStartConflict(S, p.id, requested, preview, { due: !!pending && pending <= today })
  const changed = pending && !programmeStartReviewsMatch(p.plannedStart.review, preview?.review)
  const reason = conflict ? futureConflictText(conflict, preview)
    : changed ? t('The programme or weekly plan changed. Cancel this start and preview the updated schedule before scheduling again.') : ''
  const name = id => id === REST ? t('Rest day') : (S.routines || []).find(r => r.id === id)?.name
  if (pending) return <section className="card" aria-label={t('Scheduled programme start')}>
    <div className="lbl2">{t('Scheduled programme start')}</div>
    <p>{t('Start date: {0}', pending)}</p>
    <p className="small dim">{t('This programme starts when you open VITAL on or after that date, if your plan is still clear.')}</p>
    {reason && <p className="small" role="status">{reason}</p>}
    <div className="prog-actions">
      {conflict === 'dated' && <Button onClick={() => nav('/plan')}>{t('Review my plan')}</Button>}
      <Button variant="tinted" onClick={() => {
        useStore.getState().update(s => { cancelProgrammeStart(s, p.id) })
        setOpen(false); setResult(t('Scheduled start cancelled. Your plan is unchanged.'))
      }}>{t('Cancel scheduled start')}</Button>
    </div>
  </section>
  return <div>
    <Button variant="tinted" icon="calendar" aria-expanded={open} onClick={() => { setOpen(!open); setResult('') }}>{t('Choose a future start date')}</Button>
    {result && <p role="status" className="small">{result}</p>}
    {open && <section className="card" aria-label={t('Preview programme start')} style={{ marginTop: 8 }}>
      <label className="lbl2" htmlFor="programme-start-date">{t('Programme start date')}</label>
      <input id="programme-start-date" type="date" min={today} className="input" value={on} onChange={e => { setOn(e.target.value); setResult('') }} />
      <p className="small dim">{t('Your plan stays unchanged until you open VITAL on or after this date. The programme then replaces the repeating week, and ending it restores your previous plan. Dated sessions are never replaced by a scheduled start.')}</p>
      {on && (!isProgrammeStartDate(on) || on <= today) && <p className="small" role="status">{t('Choose a date after today. To start today, use Start programme.')}</p>}
      {preview && on > today && <>
        <h3>{t('Preview programme start')}</h3>
        <p className="small">{t('Start date: {0}', on)}</p>
        {preview.sequence ? <p className="small">{t('Rotation order: {0}', preview.sequence.map(name).filter(Boolean).join(' → '))}</p>
          : preview.dates.length ? <ul>{preview.dates.map(({ day, routines }) => <li key={day}>{day}: {routines.map(name).join(' + ')}</li>)}</ul>
            : <p className="small">{t('There are no sessions left in that calendar week. Choose an earlier day to use week 1 for training.')}</p>}
        <p className="small dim">{t('Week 1 uses the calendar week of the actual start. If you reopen VITAL later, week 1 begins then.')}</p>
        {reason && <p className="small" role="status">{reason}</p>}
        <div className="prog-actions">
          {conflict === 'dated' && <Button onClick={() => nav('/plan')}>{t('Review my plan')}</Button>}
          <Button variant="primary" disabled={!!reason} onClick={() => {
            let saved
            useStore.getState().update(s => { saved = scheduleProgrammeStart(s, p.id, on, preview.review) })
            if (!saved) setResult(t('Your plan changed. Review the preview before saving again.'))
            else setResult('')
          }}>{t('Confirm scheduled start')}</Button>
        </div>
      </>}
    </section>}
  </div>
}

/** The running programme's card: where it stands, and what to do with it. */
function RunningCard({ S, nav }) {
  const update = useStore(s => s.update)
  const st = programmeStatus(S)
  if (!st) return null
  const p = st.programme
  return <div className="card prog-run">
    <div className="row between" style={{ gap: 8 }}>
      <div style={{ minWidth: 0 }}>
        <div className="lbl2">{t('Running now')}</div>
        <div className="ttl prog-name">{p.name || t('Programme')}</div>
      </div>
      <span className="tag acc">{programmeChip(S)}</span>
    </div>
    {!st.done && <div className="prog-bar" aria-hidden="true"><span style={{ width: `${(st.week / st.weeks) * 100}%` }} /></div>}
    {!st.done && st.current && <div className="small dim" style={{ marginTop: 6 }}>{weekSummary(st.current, S)}</div>}
    {st.done ? <>
      <div className="small" style={{ margin: '8px 0' }}>{t('“{0}” is done. Nicely lifted. What next?', p.name || t('Programme'))}</div>
      <div className="prog-actions">
        <Button size="sm" variant="tinted" onClick={() => update(s => { repeatProgramme(s, todayISO(), REPEAT_BUMP) })}>{t('Again, a bit heavier')}</Button>
        <Button size="sm" variant="tinted" onClick={() => update(s => { repeatProgramme(s) })}>{t('Run it again')}</Button>
        <Button size="sm" onClick={() => update(s => { endProgramme(s) })}>{t('Back to my plan')}</Button>
      </div>
      <div className="small dim" style={{ marginTop: 6 }}>{t('Heavier means every %1RM goes up {0} points.', fmtNum(REPEAT_BUMP))}</div>
    </> : <div className="prog-actions">
      {st.paused
        ? <Button size="sm" variant="tinted" icon="play" onClick={() => update(s => { resumeProgramme(s) })}>{t('Resume')}</Button>
        : <Button size="sm" variant="tinted" icon="pause" onClick={() => update(s => { pauseProgramme(s) })}>{t('Pause')}</Button>}
      <Button size="sm" onClick={() => nav('/plan/prog/' + p.id)}>{t('Edit')}</Button>
      <Button size="sm" variant="danger" onClick={() => confirmEnd(p.name)}>{t('End programme')}</Button>
    </div>}
  </div>
}

export default function Programmes() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const list = programmesOf(S)
  const runningId = programmeStatus(S)?.programme.id

  const create = () => {
    const p = newProgramme(S, t('My programme'), 4)
    update(s => { saveProgramme(s, p) })
    nav('/plan/prog/' + p.id)
  }
  return <div className="narrow">
    <div className="hdr">
      <button className="iconbtn" data-back="/plan" onClick={() => nav('/plan')} aria-label={t('Plan')}><Icon name="chevronLeft" /></button>
      <div style={{ flex: 1, margin: '0 12px', minWidth: 0 }}><h1>{t('Programmes')}</h1>
        <div className="sub">{t('Your routines as a block of weeks, each week with its own %1RM or RPE.')}</div></div>
    </div>
    <div className="card">
      <h2>{t('A plan that fits you')}</h2>
      <p className="small dim">{t('Get an editable four-week plan based on your goal, equipment and schedule.')}</p>
      <Button variant="primary" icon="sparkles" onClick={() => nav('/plan/build')}>{t('Build my plan')}</Button>
    </div>
    <RunningCard S={S} nav={nav} />
    <Section title={t('Your programmes')}>
      {list.length ? list.map(p => <Row key={p.id} icon="calendar" title={p.name || t('Programme')} accessory="chevron"
        subtitle={tn('{0} week', '{0} weeks', p.weeks.length) + (p.id === runningId ? ' · ' + t('running') : scheduledStartOf(p) ? ' · ' + t('Start date: {0}', scheduledStartOf(p)) : '')}
        onClick={() => nav('/plan/prog/' + p.id)} />)
        : <EmptyState className="in-sect" text={t('No programmes yet. Make one from your plan, or grab a starter below.')}>
          <Button variant="tinted" icon="plus" onClick={create}>{t('New programme')}</Button>
        </EmptyState>}
    </Section>
    {list.length > 0 && <Button variant="tinted" icon="plus" onClick={create}>{t('New programme')}</Button>}
    <ExploreProgrammes />
  </div>
}

export function ExploreProgrammes({ premium = false } = {}) {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const [selected, setSelected] = useState(null)
  const [goal, setGoal] = useState('')
  const [level, setLevel] = useState('')
  const [equipment, setEquipment] = useState('')
  const options = exploreProgrammeOptions({ goal, level, equipment })
  const goalLabels = { strength: t('Gain strength'), muscle: t('Build muscle'), basics: t('Learn the basics'), powerlifting:t('Powerlifting'), weightlifting:t('Olympic weightlifting'), conditioning:t('Functional conditioning') }
  const levelLabels = { beginner: t('Beginner'), intermediate: t('Intermediate'), advanced:t('Advanced') }
  const equipmentLabels = { gym: t('Gym equipment'), dumbbells: t('Dumbbells'), bodyweight: t('Bodyweight only'), bands: t('Resistance bands') }
  const addStarter = id => {
    const built = buildExploreProgramme(id, STARTER_COPY[id]().name)
    if (!built) return
    update(s => {
      s.routines = [...(s.routines || []), ...built.routines]
      saveProgramme(s, built.programme)
    })
    useUI.getState().toast(tn('Added with {0} new routine.', 'Added with {0} new routines.', built.routines.length))
    nav('/plan/prog/' + built.programme.id)
  }

  if (premium) return <PremiumProgrammeDiscovery S={S} copy={STARTER_COPY} onAdd={addStarter} Preview={StarterPreview}
    labels={{ goal: goalLabels, level: levelLabels, equipment: equipmentLabels }} />
  const visiblePreview = selected && options.some(o => o.id === selected)
  return <section className="vital-explore" aria-labelledby="vital-explore-title">
      <h2 id="vital-explore-title">{t('Explore programmes')}</h2>
      <p className="small dim">{t('Find a starter programme by goal, level and equipment. Adding one does not change your schedule; review it and start when ready.')}</p>
      <div className="vital-explore-filters">
        <label>{t('Goal')}<select className="input" aria-label={t('Goal')} value={goal} onChange={e => setGoal(e.target.value)}>
          <option value="">{t('Any goal')}</option>
          {Object.entries(goalLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <label>{t('Experience level')}<select className="input" aria-label={t('Experience level')} value={level} onChange={e => setLevel(e.target.value)}>
          <option value="">{t('Any level')}</option>
          {Object.entries(levelLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <label>{t('Equipment')}<select className="input" aria-label={t('Equipment')} value={equipment} onChange={e => setEquipment(e.target.value)}>
          <option value="">{t('Any equipment')}</option>
          {Object.entries(equipmentLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
      </div>
      <p className="small dim" role="status">{tn('{0} programme found', '{0} programmes found', options.length)}</p>
      {options.length ? <ul className="vital-explore-results">{options.map(o => {
        const c = STARTER_COPY[o.id]()
        return <li className="card" key={o.id}>
          <h3>{c.name}</h3>
          <p className="small dim">{[goalLabels[o.goal], levelLabels[o.level], equipmentLabels[o.equipment]].join(' · ')}</p>
          <p className="small">{tn('{0} day a week', '{0} days a week', o.days)} · {tn('{0} week', '{0} weeks', o.weeks)}</p>
          <p className="small dim">{c.about}</p>
          <div className="vital-explore-actions">
            <Button variant="plain" aria-label={t('Preview {0}', c.name)} aria-expanded={visiblePreview && selected === o.id}
              onClick={() => setSelected(cur => cur === o.id ? null : o.id)}>{t('Preview')}</Button>
            <Button variant="tinted" icon="plus" aria-label={t('Add {0} to my programmes', c.name)} disabled={o.requiresPreview && selected!==o.id} onClick={() => addStarter(o.id)}>{t('Add to my programmes')}</Button>
          </div>
          {o.requiresPreview && selected!==o.id && <p className="small dim">{t('Review the training days and requirements before adding this programme.')}</p>}
          {visiblePreview && selected === o.id && <StarterPreview key={selected} templateId={selected} name={c.name} S={S} />}
        </li>
      })}</ul> : <EmptyState text={t('No programmes match these filters.')}>
        <Button variant="tinted" onClick={() => { setGoal(''); setLevel(''); setEquipment(''); setSelected(null) }}>{t('Clear filters')}</Button>
      </EmptyState>}
    </section>
}

function StarterPreview({ templateId, name, S }) {
  // These are ephemeral copies of the exact same data that Add uses. No store writes, no
  // schedule/active-workout changes, and no obligation to start.
  const preview = useMemo(() => buildExploreProgramme(templateId, name), [templateId, name])
  const [pickedDay, setDay] = useState(null)
  if (!preview) return null
  const { programme, routines } = preview
  const dayOrder = weekOrder(weekStartOf(S))
  const day = programme.days[pickedDay]?.length ? pickedDay : dayOrder.find(d => programme.days[d]?.length)
  const byId = new Map(routines.map(r => [r.id, r]))
  const sessions = (programme.days[day] || []).map(id => byId.get(id)).filter(Boolean)
  return <section className="card vital-preview" aria-labelledby="vital-preview-title">
    <div className="vital-preview-heading">
      <div><p className="vital-preview-kicker">{t('Programme preview')}</p><h3 id="vital-preview-title">{name}</h3></div>
      <span className="tag">{tn('{0} week', '{0} weeks', programme.weeks.length)}</span>
    </div>
    <p className="small dim">{t('Tap a training day to see its exercises. Previewing does not save or start anything.')}</p>
    <div className="vital-preview-week" role="group" aria-label={t('Typical training week')}>
      {dayOrder.map(d => programme.days[d]?.length
        ? <button key={d} type="button" className="vital-preview-day" aria-pressed={day === d}
            aria-label={t('{0}, training', t(DAYN[d]))} onClick={() => setDay(d)}>
            <span>{t(DAYS[d])}</span><Icon name="figureStrength" /></button>
        : <div key={d} className="vital-preview-day rest" aria-label={t('{0}, rest day', t(DAYN[d]))}>
            <span aria-hidden="true">{t(DAYS[d])}</span><span aria-hidden="true">·</span></div>)}
    </div>
    <div aria-live="polite" className="vital-preview-session">
      {sessions.map(r => <section key={r.id} aria-label={r.name}>
        <h4>{r.name}</h4>
        <ul>{r.ex.map((cfg, index) => {
          const exercise = exOr(cfg.id)
          return <li key={cfg.id + ':' + index}>
            <Thumb ex={exercise} />
            <div><strong className={exerciseNameClass(exercise)}>{exerciseNameFor(exercise)}</strong><span className="small dim">
              {modeOf(cfg) === 'time' ? t('{0} × {1} s', cfg.sets, cfg.sec) : t('{0} × {1} reps', cfg.sets, cfg.reps)}
            </span></div>
          </li>
        })}</ul>
      </section>)}
    </div>
    <details className="vital-preview-progression">
      <summary>{t('How the weeks change')}</summary>
      <ol>{programme.weeks.map((w, index) => <li key={index}><strong>{t('Week {0}', index + 1)}</strong>
        <span className="small dim">{weekSummary(w, S)}</span></li>)}</ol>
    </details>
  </section>
}

/** The exercises a programme can give a %1RM: loaded, rep-counted lifts of its routines, once each. */
function liftsOf(S, p) {
  const ids = programmeRoutineIds(S, p)
  const out = new Map()
  for (const r of S.routines || []) {
    if (!ids.includes(r.id)) continue
    for (const cfg of r.ex || []) if (!out.has(cfg.id) && modeOf(cfg) === 'reps' && !isBw(cfg)) out.set(cfg.id, cfg)
  }
  return [...out.values()]
}

function WeekSheet({ id, index, close }) {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const p = programmeById(S, id)
  if (!p || !p.weeks[index]) return null
  const w = p.weeks[index]
  const setWeek = fn => update(s => {
    const cur = programmeById(s, id)
    if (!cur) return
    const weeks = cur.weeks.slice()
    weeks[index] = cleanWeek(fn(clone(weeks[index] || {})))
    saveProgramme(s, { ...cur, weeks })
  })
  const setPct = (exId, v) => setWeek(x => {
    const tgt = { ...(x.t || {}) }
    const pct = cleanPct(v)
    if (pct == null) { const { pct: _, ...rest } = tgt[exId] || {}; tgt[exId] = rest } else tgt[exId] = { ...(tgt[exId] || {}), pct }
    return { ...x, t: tgt }
  })
  return <>
    <h3>{t('Week {0} of {1}', index + 1, p.weeks.length)}</h3>
    <div className="sect-b" style={{ marginBottom: 14 }}>
      <Row icon="chartLineSlash" iconTint="var(--orange)" title={t('Deload week')} subtitle={t('Lighter weights, and its sessions do not count toward progression.')}>
        <Switch checked={w.deload === true} onChange={v => setWeek(x => ({ ...x, deload: v }))} />
      </Row>
    </div>
    <div className="small muted" style={{ margin: '0 2px 6px' }}>{t('Effort for the week')}</div>
    <div className="chips" style={{ marginBottom: 14 }}>
      <button className={'chip' + (w.rpe == null ? ' on' : '')} onClick={() => setWeek(x => ({ ...x, rpe: null }))}>{t('None')}</button>
      {RPES.map(v => <button key={v} className={'chip' + (w.rpe === v ? ' on' : '')} onClick={() => setWeek(x => ({ ...x, rpe: v }))}>{rpeText(v, S)}</button>)}
    </div>
    <div className="small muted" style={{ margin: '0 2px 6px' }}>{t('%1RM per lift')}</div>
    <div className="sect-b prog-lifts" style={{ marginBottom: 6 }}>
      {liftsOf(S, p).map(cfg => {
        const pct = w.t?.[cfg.id]?.pct ?? null
        // Worked out and rounded in the lift's own weight unit (#657): 5 lb steps on a lb-pinned bar.
        const unit = exUnitOf(S, cfg.id)
        const as = dbLoadOf(cfg.dbLoad) || dbLoadOf(S?.dbLoad?.[cfg.id]) || undefined
        const est = pct != null ? pctWeight(exView(S, cfg.id), cfg.id, pct, { step: weightIncrement(viewTarget(S, cfg.id, cfg), unit), as }) : null
        return <div key={cfg.id} className="lrow prog-lift">
          <span className="lrow-m"><span className="lrow-t">{exerciseNameText(exOr(cfg.id))}</span>
            {pct != null && <span className="lrow-s">{est != null ? t('about {0}', fmtNum(est) + ' ' + unit) : t('Log a set first to work this out')}</span>}</span>
          <PctField pct={pct} onChange={v => setPct(cfg.id, v)} label={t('%1RM for {0}', exerciseNameText(exOr(cfg.id)))} />
        </div>
      })}
    </div>
    <div className="small dim" style={{ margin: '0 2px 14px' }}>{t('Empty leaves the weight to your progression. A %1RM is worked out from your best estimated 1RM.')}</div>
    {index > 0 && <Button variant="tinted" icon="copy" onClick={() => setWeek(() => stepWeek(p.weeks[index - 1]))}>{t('Same as last week, a bit heavier')}</Button>}
    <Button variant="primary" onClick={close} style={{ marginTop: 8 }}>{t('Done')}</Button>
  </>
}
const clone = v => JSON.parse(JSON.stringify(v))

// A %1RM typed digit by digit: "7" on the way to "75" is no target yet, and saving it would clear
// the field under the finger. Saved once it is one (30 to 110), cleared on leaving it otherwise.
function PctField({ pct, onChange, label }) {
  const [v, setV] = useState(pct)
  useEffect(() => { setV(pct) }, [pct])
  return <span className="prog-pct" onBlur={() => { if (cleanPct(v) == null) { setV(null); if (pct != null) onChange(null) } }}>
    <NumberField nullable value={v} aria-label={label}
      onChange={n => { setV(n); if (cleanPct(n) != null) onChange(n) }} /><i>%</i>
  </span>
}
const weekSheet = (id, index) => useUI.getState().openSheet(close => <WeekSheet id={id} index={index} close={close} />)

export function ProgrammeEdit() {
  const nav = useNavigate()
  const { id } = useParams()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const p = programmeById(S, id)
  if (!p) return <div className="narrow"><div className="hdr">
    <button className="iconbtn" data-back="/plan/programmes" onClick={() => nav('/plan/programmes')} aria-label={t('Programmes')}><Icon name="chevronLeft" /></button>
  </div><div className="empty">{t('This programme is gone.')}</div></div>
  const st = programmeStatus(S)
  const running = st?.programme.id === id
  const edit = fn => update(s => { const cur = programmeById(s, id); if (cur) saveProgramme(s, fn(cur)) })
  const summary = scheduleSummary(S, p)
  const remove = () => confirmSheet({
    title: t('Delete “{0}”?', p.name || t('Programme')),
    message: running ? t('It is running: ending it brings your plan back. Its routines stay.') : t('Its routines stay.'),
    confirmText: t('Delete'), danger: true,
    onConfirm: () => { update(s => { deleteProgramme(s, id) }); nav('/plan/programmes') },
  })

  return <div className="narrow">
    <div className="hdr">
      <button className="iconbtn" data-back="/plan/programmes" onClick={() => nav('/plan/programmes')} aria-label={t('Programmes')}><Icon name="chevronLeft" /></button>
      <div style={{ flex: 1, margin: '0 12px', minWidth: 0 }}>
        <input className="input" defaultValue={p.name} aria-label={t('Name')} style={{ fontWeight: 600, fontSize: 'var(--fs-title3)', letterSpacing: '-.021em', width: '100%' }}
          onChange={e => { const v = e.target.value.trim(); edit(cur => ({ ...cur, name: v || t('Programme') })) }} />
      </div>
    </div>
    {running && <RunningCard S={S} nav={nav} />}
    <div className="sect-b" style={{ marginBottom: 16 }}>
      <div className="lrow prog-weeks">
        <span className="lrow-m"><span className="lrow-t">{t('Weeks')}</span></span>
        <Stepper value={p.weeks.length} min={1} max={MAX_WEEKS} decimal={false} ariaLabel={t('Weeks')}
          onChange={n => edit(cur => ({ ...cur, weeks: resizeWeeks(cur.weeks, n) }))} />
      </div>
      <Row icon={p.sequence ? 'swap' : 'calendar'} title={p.sequence ? t('Rotation') : t('Schedule')}
        subtitle={summary || t('No schedule yet. Put routines on your week or in a loop in Plan, then take it over here.')} />
      <Row icon="download" title={t('Use my current plan')} subtitle={t('The schedule in your plan right now becomes this programme’s.')}
        onClick={() => edit(cur => { const { days, sequence, ...rest } = cur; return { ...rest, ...currentSchedule(S) } })} />
    </div>
    <Section title={t('Weeks')} footer={t('The week is the calendar week: week 1 is the one you start in. A pause holds it.')}>
      {p.weeks.map((w, i) => <Row key={i} title={t('Week {0}', i + 1)} subtitle={weekSummary(w, S)} accessory="chevron"
        icon={w.deload ? 'chartLineSlash' : 'chartLine'} iconTint={w.deload ? 'var(--orange)' : undefined}
        className={running && st.week === i + 1 && !st.done ? 'prog-now' : ''} onClick={() => weekSheet(id, i)} />)}
    </Section>
    <div className="prog-actions col">
      {!running && <Button variant="primary" icon="play" disabled={!summary} onClick={() => confirmStart(p)}>{t('Start programme')}</Button>}
      {!running && <ProgrammeStartDate key={id} S={S} p={p} />}
      <Button variant="tinted" icon="share" onClick={() => exportProgrammeFile(id)}>{t('Share programme')}</Button>
      <Button variant="danger" icon="trash" onClick={remove}>{t('Delete programme')}</Button>
    </div>
  </div>
}
