import { useMemo, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { allExercises, equipmentOf } from '../lib/exercises.ts'
import { activeProfile, exAvailable } from '../lib/equipment.js'
import { searchWithBrands } from '../lib/brand-search.js'
import { t, tn, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { capFirst, exerciseNameText } from '../lib/format.ts'
import { MUSCLE_NAME } from '../lib/muscles.ts'
import { sortFavouritesFirst } from '../lib/favourites.js'
import { Thumb } from '../components/Media.jsx'
import { Button } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import { useAutoMore } from '../lib/use-auto-more.js'

const common=['barbell','dumbbell','body weight','kettlebell','cable','smith machine','sled machine','band','leverage machine','assisted','resistance band','medicine ball','stability ball','ez barbell','rope','stationary bike']
const images={
  barbell:'0025',dumbbell:'0293','body weight':'3211',kettlebell:'0517',cable:'0007','smith machine':'3856',
  'sled machine':'0739',band:'4087','leverage machine':'0577',assisted:'3150','resistance band':'3524',
  'medicine ball':'0014','stability ball':'1314','ez barbell':'1506',rope:'8703','stationary bike':'3893'
}
export function equipmentGroups(catalogue) {
  const present=equipmentOf(catalogue)
  return [...common.filter(e=>present.includes(e)),...present.filter(e=>!common.includes(e))].map(eq=>{
    const entries=catalogue.filter(e=>e.eq===eq)
    return {eq,count:entries.length,thumb:entries.find(e=>e.id===images[eq]&&e.img)||entries.find(e=>e.img)||entries[0]}
  })
}

export default function ExploreEquipment({onDetail,onPlan,initial=''}) {
  const S=useStore(s=>s.S)
  const [gear,setGear]=useState(initial)
  const [showAll,setShowAll]=useState(false)
  const [expanded,setExpanded]=useState(false)
  const [q,setQ]=useState('')
  const [limit,setLimit]=useState(36)
  const resultsRef=useAutoMore(()=>setLimit(n=>n+36))
  const heading=useRef(null)
  const profile=activeProfile(S)
  const catalogue=useMemo(()=>allExercises(S).filter(e=>showAll||exAvailable(S,e)),
    [S.customEx,S.activeEquipId,S.equipFilterOn,S.equipProfiles,S.bench,S.dumbbells,showAll])
  const groups=useMemo(()=>equipmentGroups(catalogue),[catalogue])
  const active=groups.find(g=>g.eq===gear)
  const results=useMemo(()=>active?sortFavouritesFirst(searchWithBrands(catalogue.filter(e=>e.eq===gear),S,q),S):[],[active,catalogue,gear,S,q])
  const handleGear=eq=>{
    setGear(eq===gear?'':eq);setQ('');setLimit(36)
    if(eq!==gear) requestAnimationFrame(()=>heading.current?.scrollIntoView({behavior:'instant',block:'start'}))
  }
  return <section aria-labelledby="vital-equipment-title" className="vital-equipment-explore">
    <div className="vital-explore-heading"><h2 id="vital-equipment-title">{t('Browse by equipment')}</h2>
      {profile&&<Button variant="ghost" size="sm" onClick={()=>{setShowAll(v=>!v);setGear('');setQ('')}}>{showAll?t('Filter by "{0}"',profile.name):t('Show all equipment')}</Button>}
    </div>
    {profile&&<p className="small dim">{showAll?t('Showing all equipment'):t('Showing what you have in "{0}"',profile.name)}</p>}
    {active?<div className="vital-equipment-results" ref={heading}>
      <div className="vital-explore-heading"><h3>{capFirst(t(active.eq))} · {tn('{0} exercise','{0} exercises',results.length)}</h3>
        <Button size="sm" variant="ghost" icon="xmark" onClick={()=>handleGear(gear)}>{t('Clear selection')}</Button></div>
      <div className="search vital-equipment-search"><Icon name="magnifier"/><input type="search" className="input" aria-label={t('Search equipment exercises')} placeholder={t('Search…')} value={q} onChange={e=>{setQ(e.target.value);setLimit(36)}}/></div>
      <div className="vital-exercise-result-grid">{results.slice(0,limit).map(e=><article className="vital-exercise-result" key={e.id} data-equipment={e.eq}>
        <button type="button" className="vital-exercise-result-detail" onClick={()=>onDetail(e)} aria-label={exerciseNameText(e)}><Thumb ex={e}/><strong className={exerciseNameClass(e)}>{exerciseNameFor(e)}</strong><span className="small dim">{capFirst(t(MUSCLE_NAME[e.tg]||e.tg||e.bp))} · {capFirst(t(e.eq))}</span></button>
        <Button size="sm" variant="tinted" icon="plus" aria-label={t('Add “{0}”',exerciseNameText(e))} onClick={()=>onPlan(e)}>{t('Plan')}</Button>
      </article>)}</div>
      {results.length===0&&<div className="empty">{t('No match')}</div>}
      {results.length>limit&&<Button ref={resultsRef} onClick={()=>setLimit(n=>n+36)}>{t('Show more')}</Button>}
    </div>:null}
    <ul className="vital-browse-tile-grid" aria-label={t('Browse by equipment')}>{(expanded?groups:groups.slice(0,12)).map(({eq,count,thumb})=><li key={eq}>
      <button type="button" className="vital-browse-tile" aria-label={t('Browse {0}',capFirst(t(eq)))} aria-pressed={gear===eq} onClick={()=>handleGear(eq)}>
        {thumb?<Thumb ex={thumb}/>:<span className="vital-browse-icon"><Icon name="dumbbell"/></span>}
        <b>{capFirst(t(eq))}</b><span className="small dim">{tn('{0} exercise','{0} exercises',count)}</span>
      </button>
    </li>)}</ul>
    {groups.length>12&&<Button variant="ghost" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>{expanded?t('Show less'):t('Show all equipment')}</Button>}
  </section>
}
