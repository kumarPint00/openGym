import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t, tn } from '../lib/i18n.js'
import { allExercises } from '../lib/exercises.ts'
import { exerciseNameText, exCount, uid } from '../lib/format.ts'
import { isFav, toggleFav } from '../lib/favourites.js'
import { isFavRoutine } from '../lib/routine-favs.js'
import { programmesOf } from '../lib/programmes.js'
import { startOrPreview } from '../components/StartSheets.jsx'
import { customExSheet, exerciseDetailSheet } from '../sheets.jsx'
import { Button, Segmented } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import './vital-saved.css'

export default function VitalSaved() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const [tab, setTab] = useState('programmes')
  const [order, setOrder] = useState('saved')
  const [grid, setGrid] = useState(false)
  const [query, setQuery] = useState('')
  const [favsOnly, setFavsOnly] = useState(false)
  const owns = useMemo(() => new Set((S.customEx || []).map(e => e.id)), [S.customEx])
  const list = useMemo(() => {
    if (tab === 'programmes') return programmesOf(S).map(p => ({
      id: p.id, name: p.name || t('Programme'), meta: tn('{0} week', '{0} weeks', p.weeks.length),
      running: p.id === S.programme?.id,
    }))
    if (tab === 'routines') return (S.routines || []).map(r => ({
      id: r.id, name: r.name || t('Routine'), meta: [r.folder, exCount(r.ex?.length || 0)].filter(Boolean).join(' · '),
      fav: isFavRoutine(r), canStart: !!r.ex?.length,
    }))
    return allExercises(S).filter(e => owns.has(e.id) || isFav(S, e.id)).map(e => ({
      id: e.id, name: exerciseNameText(e), meta: [owns.has(e.id) ? t('Custom') : '', e.eq ? t(e.eq) : ''].filter(Boolean).join(' · '),
      exercise: e, fav: isFav(S, e.id),
    }))
  }, [S, tab, owns])
  const matching = list.filter(x => (!favsOnly || tab === 'programmes' || x.fav) &&
    (!query.trim() || (x.name + ' ' + x.meta).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
  if (order === 'name') matching.sort((a, b) => a.name.localeCompare(b.name))
  if (order === 'favourites' && tab !== 'programmes') matching.sort((a, b) => Number(!!b.fav) - Number(!!a.fav))
  const select = item => {
    if (tab === 'programmes') nav('/plan/prog/' + item.id)
    else if (tab === 'routines') nav('/plan/r/' + item.id)
    else exerciseDetailSheet(item.exercise)
  }
  const create = () => {
    if (tab === 'programmes') { nav('/plan/build'); return }
    if (tab === 'exercises') { customExSheet(null, exerciseDetailSheet); return }
    const id = uid()
    update(s => { (s.routines ||= []).push({ id, name: t('New routine'), emoji: 'figureStrength', ex: [] }) })
    nav('/plan/r/' + id)
  }
  return <div className="narrow vsl">
    <div className="hdr"><div><h1>{t('Library')}</h1><div className="sub">{t('Your programmes, routines and exercises')}</div></div>
      <Button variant="tinted" icon="plus" onClick={create}>{tab === 'programmes' ? t('Build a plan') : tab === 'routines' ? t('New routine') : t('New exercise')}</Button></div>
    <Segmented value={tab} onChange={v => { setTab(v); setFavsOnly(false); setQuery(''); setOrder('saved') }}
      options={[{ value: 'programmes', label: t('Programmes') }, { value: 'routines', label: t('Routines') }, { value: 'exercises', label: t('Exercises') }]} />
    <div className="vsl-controls">
      <input className="input" type="search" value={query} onChange={e => setQuery(e.target.value)}
        placeholder={t('Search your library')} aria-label={t('Search your library')} />
      <label>{t('Sort')} <select className="input" value={order} onChange={e => setOrder(e.target.value)}>
        <option value="saved">{t('Saved order')}</option><option value="name">{t('Name')}</option>
        {tab !== 'programmes' && <option value="favourites">{t('Favourites first')}</option>}
      </select></label>
      {tab !== 'programmes' && <button type="button" className={'chip' + (favsOnly ? ' on' : '')} aria-pressed={favsOnly}
        onClick={() => setFavsOnly(v => !v)}>{t('Favourites only')}</button>}
      <button type="button" className="chip" aria-pressed={grid} onClick={() => setGrid(v => !v)}>{t('Grid view')}</button>
    </div>
    {matching.length === 0 && <div className="card"><p>{query.trim() || favsOnly ? t('Nothing matches these filters.') : t('Nothing saved here yet.')}</p>
      <Button onClick={() => nav(tab === 'programmes' ? '/plan/programmes' : tab === 'exercises' ? '/library' : '/plan')}>{t('Browse or plan workouts')}</Button></div>}
    <ul className={'vsl-items' + (grid ? ' vsl-grid' : '')}>
      {matching.map(item => <li key={item.id} className="card">
        <button type="button" className="vsl-open" onClick={() => select(item)}>
          <Icon name={item.fav ? 'starFill' : tab === 'exercises' ? 'dumbbell' : 'calendar'} />
          <span><strong>{item.name}</strong><span className="small dim">{item.meta}</span></span>
          {item.running ? <span className="tag acc">{t('Running now')}</span> : <Icon name="chevronRight" />}
        </button>
        {item.canStart && <Button size="sm" icon="play" onClick={() => startOrPreview([item.id])}>{t('Start routine')}</Button>}
        {item.exercise && <Button size="sm" variant="ghost" onClick={() => update(s => { toggleFav(s, item.id) })}>
          {item.fav ? t('Remove favourite') : t('Add favourite')}</Button>}
      </li>)}
    </ul>
    <div className="vsl-toolbar">
      <Button variant="ghost" onClick={() => nav('/explore?tab=programmes')}>{t('Explore programmes')}</Button>
      <Button variant="ghost" onClick={() => nav('/explore')}>{t('Browse all exercises')}</Button>
    </div>
  </div>
}
