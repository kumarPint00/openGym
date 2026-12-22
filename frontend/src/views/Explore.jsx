import { useNavigate, useSearchParams } from 'react-router-dom'
import { t } from '../lib/i18n.js'
import { MUSCLES } from '../lib/muscles.ts'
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
  const tab = ['programmes','machine'].includes(selectedTab) ? selectedTab : 'exercises'
  const muscle = params.get('m')
  const initial = MUSCLES.includes(muscle) ? muscle : null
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
      <Button type="button" icon="figureStrength" variant={tab === 'exercises' ? 'primary' : 'tinted'}
        aria-pressed={tab === 'exercises'} onClick={() => setTab('exercises')}>{t('Exercises by muscle')}</Button>
      <Button type="button" icon="calendar" variant={tab === 'programmes' ? 'primary' : 'tinted'}
        aria-pressed={tab === 'programmes'} onClick={() => setTab('programmes')}>{t('Programmes')}</Button>
      <Button type="button" variant={tab === 'machine' ? 'primary' : 'tinted'}
        aria-pressed={tab === 'machine'} onClick={() => setTab('machine')}>{t('Scan a machine')}</Button>
    </div>
    {tab === 'machine' && <VitalMachineScan />}
    {/* Preserve selections and filters when switching sections in this Explore visit. */}
    <section hidden={tab !== 'exercises'} aria-labelledby="vital-discover-muscles">
      <div className="card vital-discover-intro">
        <h2 id="vital-discover-muscles"><Icon name="figureStrength" /> {t('Train a muscle')}</h2>
        <p>{t('Tap a muscle on either body view, or pick it from the list. Results distinguish exercises that primarily train it from movements that also use it.')}</p>
        <Button type="button" variant="ghost" trailingIcon="chevronRight" onClick={() => nav('/library')}>{t('Search all exercises')}</Button>
      </div>
      <MuscleExplorer key={initial || ''} initial={initial} onDetail={exerciseDetailSheet} onPlan={addToRoutineSheet} onBuild={sessionBuilderSheet} />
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
      <ExploreProgrammes />
    </section>
  </div>
}
