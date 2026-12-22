// The active-workout add flow stages a selection locally. Only the final Add button
// writes exercises; the single-exercise/configuration picker remains a separate choice.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { exerciseNameText, exCount, capFirst } from '../lib/format.ts'
import { allExercises, byCategories, byEquipment, canonicalExId, togglePick, warmSearch } from '../lib/exercises.ts'
import { searchWithBrands } from '../lib/brand-search.js'
import { isFav, sortFavouritesFirst, sortYoursFirst, toggleFav, usageOf } from '../lib/favourites.js'
import { activeProfile, exAvailable } from '../lib/equipment.js'
import { workoutAt } from '../lib/history.ts'
import { MUSCLE_NAME, musclesOf } from '../lib/muscles.ts'
import { useSheetKeyboard } from '../lib/use-sheet-keyboard.js'
import { Thumb } from './Media.jsx'
import BodyMap from './BodyMap.jsx'
import Icon from './Icon.jsx'
import { Button } from './ui.jsx'
import './WorkoutExercisePicker.css'

const FILTERS = [
  { id:'chest', name:'Chest', muscles:['chest'] },
  { id:'back', name:'Back muscles', muscles:['lats','upper-back','lower-back','trapezius'] },
  { id:'shoulders', name:'Shoulders', muscles:['front-delts','side-delts','rear-delts'] },
  { id:'biceps', name:'Biceps', muscles:['biceps'] },
  { id:'triceps', name:'Triceps', muscles:['triceps'] },
  { id:'core', name:'Core', muscles:['abs','obliques'] },
  { id:'legs', name:'Legs', muscles:['gluteal','quadriceps','hamstring','adductors','hip-flexors','calves','tibialis'] },
  { id:'forearm', name:'Forearms', muscles:['forearm'] },
  { id:'cardio', name:'cardio', part:'cardio' },
  { id:'full', name:'full body', part:'full body' },
]
const PAGE_SIZE = 40
const RECENT_COUNT = 6

// Completed history, not routine templates or unchecked rows; canonical IDs de-duplicate
// alternate figures. A dated old import can have no start time, so use workoutAt's fallback.
export function recentWorkoutExerciseIds(workouts = []) {
  const latest = new Map()
  for (const w of workouts || []) {
    const at = workoutAt(w)
    if (!Number.isFinite(at)) continue
    for (const e of w.entries || []) {
      if (!e?.id || !(e.sets || []).some(row => row?.done === true)) continue
      const id = canonicalExId(e.id)
      if (!latest.has(id) || latest.get(id) < at) latest.set(id, at)
    }
  }
  return [...latest].sort((a,b) => b[1]-a[1]).map(([id]) => id)
}

function muscleMatch(ex, filter) {
  if (!filter) return true
  if (filter.part) return ex.bp === filter.part
  const weights = musclesOf(ex)
  return filter.muscles.some(m => weights[m] > 0)
}

function MuscleButton({ filter, current, body, onClick }) {
  const levels = useMemo(() => Object.fromEntries((filter.muscles || []).map(m=>[m,4])),[filter])
  return <button type="button" className={'vital-pick-muscle'+(current?' is-on':'')} aria-pressed={current} onClick={onClick}>
    <span className="vital-pick-muscle-figure" aria-hidden="true">
      {filter.muscles ? <BodyMap body={body} levels={levels} hits={[]} className="bm-mini" />
        : <Icon name={filter.id === 'cardio' ? 'figureRun':'figureStrength'} />}
    </span><span>{capFirst(t(filter.name))}</span>
  </button>
}

export default function WorkoutExercisePicker({ onPickMany, onSingle, onDetail, onCustom, close, title }) {
  const st = useStore(s=>s.S)
  const update = useStore(s=>s.update)
  const [selected, setSelected] = useState([])
  const [q,setQ] = useState('')
  const [scope,setScope] = useState('all')
  const [muscle,setMuscle] = useState('')
  const [cat,setCat] = useState([])
  const [eq,setEq] = useState([])
  const [filterOpen,setFilterOpen] = useState(false)
  const [showAll,setShowAll] = useState(false)
  const [view,setView] = useState('cards')
  const [shown,setShown] = useState(PAGE_SIZE)
  const searchRef=useRef(null)
  const busy=useRef(false)
  const onSearchFocus=useSheetKeyboard(searchRef)
  const all=useMemo(()=>allExercises(st),[st.customEx, st.catalogueClassifications, st.exMerged]) // catalogue is immutable
  const byId=useMemo(()=>new Map(all.map(ex=>[ex.id,ex])),[all])
  const recentIds=useMemo(()=>recentWorkoutExerciseIds(st.workouts),[st.workouts])
  const recentSet=useMemo(()=>new Set(recentIds),[recentIds])
  const usage=useMemo(()=>usageOf(st),[st.workouts,st.routines])
  const profile=activeProfile(st)
  const filtered=useMemo(()=>{
    const f=FILTERS.find(m=>m.id===muscle)
    return searchWithBrands(all.filter(ex=>
      (scope!=='recent'||recentSet.has(ex.id)) && (scope!=='fav'||isFav(st,ex.id)) && muscleMatch(ex,f) &&
      (!profile||showAll||exAvailable(st,ex))),st,q)
  },[all,scope,muscle,q,profile,showAll,st.favEx,st.exGym,st.equipProfiles,st.activeEquipId,st.equipFilterOn,st.workouts,recentSet])
  const c=byCategories(filtered,cat)
  const e=byEquipment(c.list,eq)
  const ranked=useMemo(()=>{
    if(scope==='recent') {
      const lookup=new Map(e.list.map(ex=>[ex.id,ex]))
      return recentIds.map(id=>lookup.get(id)).filter(Boolean)
    }
    return q.trim()?sortYoursFirst(e.list,st,usage):sortFavouritesFirst(e.list,st)
  },[e.list,scope,recentIds,q,st.favEx,usage])
  const showRecent=scope==='all'&&!q.trim()&&!muscle&&!cat.length&&!eq.length
  const rankedMap=new Map(ranked.map(ex=>[ex.id,ex]))
  const recent=showRecent?recentIds.map(id=>rankedMap.get(id)).filter(Boolean).slice(0,RECENT_COUNT):[]
  const recSet=new Set(recent.map(ex=>ex.id))
  const results=recent.length?ranked.filter(ex=>!recSet.has(ex.id)):ranked
  const picked=selected.map(id=>byId.get(id)).filter(Boolean)
  const pickedIds=new Set(picked.map(ex=>ex.id))
  useEffect(()=>{warmSearch(all)},[all])
  const choose=id=>setSelected(prev=>togglePick(prev,id))
  const clear=()=>setSelected([])
  const resetFilters=()=>{setScope('all');setMuscle('');setEq([]);setCat([]);setQ('');setShown(PAGE_SIZE)}
  const pickScope=value=>{setScope(value);setShown(PAGE_SIZE)}
  const pickMuscle=id=>{setMuscle(prev=>prev===id?'':id);setShown(PAGE_SIZE)}
  function confirm() {
    if(!picked.length||busy.current) return
    busy.current=true
    let saved=false
    try {
      // The owner may have removed an exercise while the sheet was open; don't silently add
      // only the surviving choices. A single transaction targets the exact active session.
      if(picked.length!==selected.length) {
        useUI.getState().toast(t('Selection changed. Review the exercises again.'))
        setSelected(picked.map(ex=>ex.id)); return
      }
      if(onPickMany(picked)!==false) { saved=true; close() }
    } catch {
      useUI.getState().toast(t('Could not add exercises. Try again.'))
    } finally { if(!saved) busy.current=false }
  }
  const card=ex=><div key={ex.id} className={'vital-pick-card'+(pickedIds.has(ex.id)?' is-picked':'')} data-exercise-id={ex.id}>
    <button className="vital-pick-card-main" type="button" aria-label={exerciseNameText(ex)} aria-pressed={pickedIds.has(ex.id)} onClick={()=>choose(ex.id)}>
      <span className="vital-pick-media"><Thumb ex={ex} /><span className="vital-pick-mark" aria-hidden="true"><Icon name={pickedIds.has(ex.id)?'check':'plus'}/></span></span>
      <span className="vital-pick-card-text"><strong className={exerciseNameClass(ex)}>{exerciseNameFor(ex)}</strong><small>{capFirst(t(MUSCLE_NAME[ex.tg]||ex.tg||ex.bp))} · {capFirst(t(ex.eq))}</small></span>
    </button>
    <div className="vital-pick-card-actions">
      <button type="button" className="vital-pick-detail iconbtn" aria-label={t('Details')+': '+exerciseNameText(ex)} onClick={()=>onDetail(ex)}><Icon name="info"/></button>
      <button type="button" className={'vital-pick-fav iconbtn'+(isFav(st,ex.id)?' is-fav':'')} aria-pressed={isFav(st,ex.id)} aria-label={t('Favourites')+': '+exerciseNameText(ex)} onClick={()=>update(s=>{toggleFav(s,ex.id)})}><Icon name={isFav(st,ex.id)?'starFill':'star'}/></button>
    </div>
  </div>
  return <div className="vital-picker" data-testid="vital-workout-picker">
    <div className="vital-pick-heading">
      <div><h3>{title||t('Add exercises')}</h3><p className="muted small">{t('Select exercises, then add them together.')}</p></div>
      <button type="button" className="chip nocap vital-pick-single" disabled={selected.length>0} onClick={onSingle}>{t('Single exercise')}</button>
    </div>
    <div className="picker-search vital-pick-search">
      <div className="search-row">
        <div className={'search'+(q?' has-clear':'')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
          <input ref={searchRef} className="input" aria-label={t('Search {0} exercises…',all.length)} placeholder={t('Search {0} exercises…', all.length)} value={q} onFocus={onSearchFocus} onChange={event=>{setQ(event.target.value);setShown(PAGE_SIZE)}}/>
          {q&&<button type="button" className="clear" aria-label={t('Clear')} onClick={()=>{setQ('');setShown(PAGE_SIZE)}}><Icon name="xmark"/></button>}
        </div>
        <button type="button" className={'iconbtn vital-pick-filter-btn'+(filterOpen||cat.length||eq.length?' is-on':'')} aria-label={t('Filters')} aria-expanded={filterOpen} onClick={()=>setFilterOpen(v=>!v)}><Icon name="slider"/>{cat.length+eq.length>0&&<span className="vital-pick-filter-count">{cat.length+eq.length}</span>}</button>
        <button type="button" className="iconbtn vital-pick-filter-btn" aria-label={view==='cards'?t('List'):t('Cards')} onClick={()=>setView(v=>v==='cards'?'list':'cards')}><Icon name={view==='cards'?'list':'grid'}/></button>
      </div>
    </div>
    <div className="vital-pick-scopes chips" role="group" aria-label={t('Filter')}>
      {[['all','All'],['recent','Recently performed'],['fav','Favourites']].map(([id,label])=><button type="button" className={'chip nocap'+(scope===id?' on':'')} aria-pressed={scope===id} key={id} onClick={()=>pickScope(id)}>{t(label)}</button>)}
    </div>
    <div className="vital-pick-muscles" role="group" aria-label={t('Muscle groups')}>
      {FILTERS.map(f=><MuscleButton key={f.id} filter={f} body={st.body} current={muscle===f.id} onClick={()=>pickMuscle(f.id)}/>)}
    </div>
    {filterOpen&&<div className="vital-pick-filters">
      <div className="vital-pick-filter-title">{t('Exercise type')}</div>
      <div className="chips" role="group" aria-label={t('Exercise type')}>
        <button className={'chip nocap'+(!c.on.length?' on':'')} aria-pressed={!c.on.length} onClick={()=>{setCat([]);setShown(PAGE_SIZE)}}>{t('Any type')}</button>
        {c.opts.map(k=><button key={k} className={'chip'+(c.on.includes(k)?' on':'')} aria-pressed={c.on.includes(k)} onClick={()=>{setCat(v=>togglePick(v,k));setShown(PAGE_SIZE)}}>{capFirst(t(k))}</button>)}
      </div>
      <div className="vital-pick-filter-title">{t('Filter by equipment')}</div>
      <div className="chips" role="group" aria-label={t('Filter by equipment')}>
        <button className={'chip nocap'+(!e.on.length?' on':'')} aria-pressed={!e.on.length} onClick={()=>{setEq([]);setShown(PAGE_SIZE)}}>{t('Any equipment')}</button>
        {e.opts.map(k=><button key={k} className={'chip'+(e.on.includes(k)?' on':'')} aria-pressed={e.on.includes(k)} onClick={()=>{setEq(v=>togglePick(v,k));setShown(PAGE_SIZE)}}>{capFirst(t(k))}</button>)}
      </div>
      <Button size="sm" variant="ghost" onClick={resetFilters}>{t('Clear filters')}</Button>
    </div>}
    {profile&&<div className="vital-pick-gym"><span>{showAll?t('Showing all equipment'):t('Showing what you have in "{0}"',profile.name)}</span><button type="button" className="chip nocap" onClick={()=>{setShowAll(v=>!v);setShown(PAGE_SIZE)}}>{showAll?t('Filter by "{0}"',profile.name):t('Show all equipment')}</button></div>}
    {recent.length>0&&<section aria-label={t('Recently performed')} className="vital-pick-section"><h4>{t('Recently performed')}</h4><div className={'vital-pick-grid '+view}>{recent.map(card)}</div></section>}
    <section aria-label={t('All exercises')} className="vital-pick-section">
      <div className="vital-pick-results-head"><h4>{scope==='recent'?t('Recently performed'):scope==='fav'?t('Favourites'):t('All exercises')}</h4><span role="status" className="small muted">{exCount(ranked.length)}</span></div>
      <div className={'vital-pick-grid '+view}>
        {results.slice(0,shown).map(card)}
      </div>
      {!ranked.length&&<div className="empty">{scope==='recent'?t('No completed exercises yet.'):scope==='fav'?t('No favourites yet. Tap the star on an exercise to add one.'):t('No matches. Try another search or equipment profile.')}</div>}
      {shown<results.length&&<Button variant="tinted" onClick={()=>setShown(v=>v+PAGE_SIZE)}>{t('Show more')}</Button>}
      <Button variant="ghost" icon="plus" onClick={()=>onCustom(ex=>setSelected(prev=>prev.includes(ex.id)?prev:[...prev,ex.id]),q.trim())}>{t('Create your own exercise')}</Button>
    </section>
    <div className="vital-pick-footer">
      {selected.length>0&&<div className="vital-pick-review">
        <div className="vital-pick-review-head"><span role="status">{t('{0} selected',picked.length)}</span><button className="chip nocap" onClick={clear}>{t('Clear selection')}</button></div>
        {selected.length!==picked.length&&<p role="status" className="small muted">{t('Selection changed. Review the exercises again.')}</p>}
        <div className="vital-pick-selection" aria-label={t('Selected exercises')}>
          {picked.map(ex=><button type="button" className="chip nocap" key={ex.id} aria-label={t('Remove')+': '+exerciseNameText(ex)} onClick={()=>choose(ex.id)}>{exerciseNameFor(ex)} <Icon name="xmark"/></button>)}
        </div>
      </div>}
      <Button variant="primary" disabled={!picked.length} onClick={confirm} className="vital-pick-confirm">{picked.length?t('Add {0}',exCount(picked.length)):t('Add exercises')}</Button>
    </div>
  </div>
}
