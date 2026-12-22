import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { t } from '../lib/i18n.js'
import { MUSCLES } from '../lib/muscles.ts'
import { MUSCLE_GROUPS, groupTerm } from '../lib/muscle-filter.js'
import { EXIDX } from '../lib/exercises.ts'
import { useStore } from '../store/useStore.js'
import { isOn } from '../lib/modules.js'
import { useOfflineBuild } from '../lib/use-offline-build.js'
import { Thumb } from '../components/Media.jsx'
import ExploreEquipment from './ExploreEquipment.jsx'
import { exerciseDetailSheet, addToRoutineSheet } from '../sheets.jsx'
import { sessionBuilderSheet } from '../components/SessionBuilder.jsx'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'
import VitalMachineScan from '../components/VitalMachineScan.jsx'
import MuscleExplorer from '../components/MuscleExplorer.jsx'
import { ExploreProgrammes } from './Programmes.jsx'
import './vital-explore-visual.css'

export default function Explore() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const selectedTab = params.get('tab')
  const tab = ['programmes','machine','coaches'].includes(selectedTab) ? selectedTab : 'exercises'
  const muscle = params.get('m')
  const group = MUSCLE_GROUPS.find(g=>g.id === params.get('g'))
  const initial = group ? (group.muscles.length===1 ? group.muscles[0] : groupTerm(group.id)) : MUSCLES.includes(muscle) ? muscle : null
  const equipmentMode = params.get('browse') === 'equipment'
  const S = useStore(s=>s.S)
  const user = useStore(s=>s.user)
  const config = useStore(s=>s.config)
  const offline = useOfflineBuild()
  const trainerOn = !offline && !!user && !user.guest && !!config?.trainers?.on
  const communityOn = !offline && !!user && !user.guest && !!config?.shared && isOn(S,'community')
  const socialOn = !offline && !!user && !user.guest && config?.vital_social===true
  const selectBrowse = (mode, g) => {
    const query = new URLSearchParams(params)
    if(mode==='equipment'){query.set('browse','equipment');query.delete('g');query.delete('m')}
    else {query.delete('browse');if(g){query.set('g',g);query.delete('m')}}
    setParams(query)
  }
  const groupImages = useMemo(()=>({chest:EXIDX['0025'],back:EXIDX['0027'],shoulders:EXIDX['0405'],arms:EXIDX['0293'],core:EXIDX['0463'],legs:EXIDX['0043']}),[])

  const setTab = value => {
    if (value === tab) return
    const query = new URLSearchParams(params)
    if (value !== 'exercises') query.set('tab', value)
    else query.delete('tab')
    setParams(query)
  }

  return <div className="narrow vital-discover">
    <div className="hdr"><div>
      <h1>{t('Explore')}</h1>
      <div className="sub">{t('Find your next exercise or follow a programme.')}</div>
    </div></div>
    <div className="vital-discover-nav" role="group" aria-label={t('Explore views')}>
      <button type="button" className="vital-discover-tab" aria-pressed={tab==='programmes'} onClick={()=>setTab('programmes')}><Icon name="calendar"/><span>{t('Programmes')}</span></button>
      <button type="button" className="vital-discover-tab" aria-label={t('Exercises by muscle')} aria-pressed={tab==='exercises'||tab==='machine'} onClick={()=>setTab('exercises')}><Icon name="dumbbell"/><span>{t('Exercises')}</span></button>
      <button type="button" className="vital-discover-tab" aria-pressed={tab==='coaches'} onClick={()=>setTab('coaches')}><Icon name="person"/><span>{t('Coaches')}</span></button>
    </div>
    {(tab==='exercises'||tab==='machine')&&<div className="vital-discover-tools" role="group" aria-label={t('Exercise tools')}>
      <Button type="button" size="sm" variant={tab==='exercises'&&!equipmentMode?'primary':'tinted'} aria-pressed={tab==='exercises'&&!equipmentMode} onClick={()=>{const p=new URLSearchParams(params);p.delete('tab');p.delete('browse');setParams(p)}}>{t('By muscle')}</Button>
      <Button type="button" size="sm" variant={tab==='exercises'&&equipmentMode?'primary':'tinted'} aria-pressed={tab==='exercises'&&equipmentMode} onClick={()=>{const p=new URLSearchParams(params);p.delete('tab');p.set('browse','equipment');p.delete('m');p.delete('g');setParams(p)}}>{t('By equipment')}</Button>
      <Button type="button" size="sm" variant={tab==='machine'?'primary':'tinted'} aria-pressed={tab==='machine'} onClick={()=>setTab('machine')}>{t('Scan a machine')}</Button>
    </div>}
    {tab === 'machine' && <VitalMachineScan />}
    {/* Preserve selections and filters when switching sections in this Explore visit. */}
    <section hidden={tab !== 'exercises'} aria-labelledby="vital-discover-muscles">
      <div hidden={equipmentMode}>
      <div className="card vital-discover-intro">
        <h2 id="vital-discover-muscles"><Icon name="figureStrength" /> {t('Train a muscle')}</h2>
        <p>{t('Tap a muscle on either body view, or pick it from the list. Results distinguish exercises that primarily train it from movements that also use it.')}</p>
        <Button type="button" variant="ghost" trailingIcon="chevronRight" onClick={() => nav('/library')}>{t('Search all exercises')}</Button>
      </div>
      <div className="vital-explore-heading"><h2>{t('Browse by muscle group')}</h2></div>
      <ul className="vital-browse-tile-grid vital-muscle-tile-grid" aria-label={t('Browse by muscle group')}>
        {MUSCLE_GROUPS.map(g=><li key={g.id}><button type="button" className="vital-browse-tile" aria-label={t('Browse {0}',t(g.name))}
          aria-pressed={group?.id===g.id} onClick={()=>selectBrowse('muscles',g.id)}>
          {groupImages[g.id]?<Thumb ex={groupImages[g.id]}/>:<span className="vital-browse-icon"><Icon name="figureStrength"/></span>}
          <b>{t(g.name)}</b>
        </button></li>)}
      </ul>
      <MuscleExplorer key={initial || ''} initial={initial} onDetail={exerciseDetailSheet} onPlan={addToRoutineSheet} onBuild={sessionBuilderSheet} />
      </div>
      <div hidden={!equipmentMode}><ExploreEquipment onDetail={exerciseDetailSheet} onPlan={addToRoutineSheet}/></div>
    </section>
    <section hidden={tab !== 'programmes'} aria-label={t('Find a workout programme')}>
      <div className="card vital-discover-intro">
        <h2><Icon name="calendar" /> {t('Find a workout programme')}</h2>
        <p>{t('Preview the week and its exercises before adding a starter programme, or build a plan around your own schedule.')}</p>
        <div className="vital-discover-moves">
          <Button type="button" icon="sparkles" variant="tinted" onClick={() => nav('/plan/build')}>{t('Build my plan')}</Button>
          <Button type="button" variant="ghost" onClick={() => nav('/plan/programmes')}>{t('My programmes')}</Button>
        </div>
      </div>
      <ExploreProgrammes premium />
      {communityOn&&<section className="card vital-discover-intro"><h2><Icon name="globe"/>{t('Community programmes')}</h2>
        <p>{t('Browse plans shared by people on your connected server.')}</p>
        <Button variant="tinted" icon="globe" onClick={()=>nav('/community')}>{t('Explore community')}</Button>
      </section>}
    </section>
    <section hidden={tab !== 'coaches'} aria-label={t('Coaches')}>
      <div className="card vital-coach-discovery">
        <div className="vital-coach-discovery-art"><Icon name="personCircle"/></div>
        <h2>{t('Private coaching')}</h2>
        <p>{trainerOn?t('Connect with your trainer on your trusted server. You choose what to share and review their suggestions.'):
          t('Work with a person you invite. No public feed or AI subscription.')}</p>
        <Button variant="primary" icon="person" onClick={()=>nav('/private-coaching')}>{trainerOn?t('Enter invite or review suggestions'):t('How private coaching works')}</Button>
        {!trainerOn&&<p className="small dim">{t('Set up on a trusted server')}</p>}
      </div>
      {socialOn&&<div className="card vital-discover-intro"><h2><Icon name="person"/>{t('Social community')}</h2>
        <p>{t('Your private server, your consent.')}</p>
        <Button variant="tinted" onClick={()=>nav('/social')}>{t('Social community')}</Button>
      </div>}
      <div className="card vital-discover-intro"><h2><Icon name="sparkles"/>{t('A plan that fits you')}</h2>
        <p>{t('Preview the week and its exercises before adding a starter programme, or build a plan around your own schedule.')}</p>
        <Button variant="tinted" icon="calendar" onClick={()=>nav('/plan/build')}>{t('Build my plan')}</Button>
      </div>
    </section>
  </div>
}
