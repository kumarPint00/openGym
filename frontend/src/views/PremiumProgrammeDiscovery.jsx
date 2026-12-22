import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t, tn } from '../lib/i18n.js'
import { activeProfile } from '../lib/equipment.js'
import { EXIDX, figureOf, imgSrc } from '../lib/exercises.ts'
import { buildExploreProgramme, exploreProgrammeOptions } from '../lib/vital-programme-explore.js'
import { programmeGearMatches, programmeShelves, readProgrammePreferences, recommendProgrammes } from '../lib/vital-programme-recommendations.js'
import { Button } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import EmptyState from '../components/EmptyState.jsx'

const ALL = exploreProgrammeOptions()
// The first movement is genuine content of the programme, never a borrowed branded cover.
const exerciseIdsByProgramme = Object.fromEntries(ALL.map(o=>[o.id,
  [...new Set(buildExploreProgramme(o.id, '', 0)?.routines.flatMap(r=>r.ex.map(e=>e.id)) || [])]]))
const goalIcons = { muscle:'figureStrength', strength:'dumbbell', basics:'check', powerlifting:'dumbbell',
  weightlifting:'medal', conditioning:'flame' }
const normalize = x => String(x || '').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase().trim()
const shelfTitles = () => ({ muscle:t('Build muscle'), strength:t('Get stronger'), home:t('Train at home'),
  technique:t('Lift technique'), conditioning:t('Functional conditioning'), foundations:t('Learn the basics') })

function ProgrammeCover({option, label, S}) {
  const exercises = exerciseIdsByProgramme[option.id]
  const exercise = EXIDX[exercises?.[0]]
  const src = exercise?.img ? imgSrc(exercise,figureOf(S)) : null
  const [broken,setBroken]=useState(null)
  return <div aria-hidden="true" className={'vital-programme-art goal-'+option.goal}>
    <div className="vital-programme-art-lines" />
    <div className="vital-programme-art-copy">
      <span className="vital-programme-mark">VITAL <span> / </span> {label}</span>
      <b>{option.days}</b>
      <span className="vital-programme-day-label">{t('Days / week')}</span>
      <span className="vital-programme-art-foot">{tn('{0} week','{0} weeks',option.weeks)}</span>
    </div>
    {src && broken!==src ? <img className="vital-programme-art-image" loading="lazy" decoding="async" alt="" draggable={false}
      src={src} onError={()=>setBroken(src)}/> : <span className="vital-programme-art-fallback"><Icon name={goalIcons[option.goal] || 'calendar'}/></span>}
  </div>
}

export default function PremiumProgrammeDiscovery({ S, copy, onAdd, Preview, labels }) {
  const user = useStore(s=>s.user?.id)
  const guest = useStore(s=>s.isGuest?.() || false)
  const [q,setQ] = useState('')
  const [goal,setGoal] = useState('')
  const [level,setLevel] = useState('')
  const [equipment,setEquipment] = useState('')
  const [selected,setSelected] = useState(null)
  const previewRegion = useRef(null)
  const focusBack = useRef(null)
  const profile = readProgrammePreferences(user,guest)
  const all = useMemo(()=>ALL.map(o=>({...o,...copy[o.id]() })), [copy])
  // Filter by canonical fields and the localized copy; metadata is actual template data.
  const words = normalize(q).split(/\s+/).filter(Boolean)
  const options = all.filter(o=>(!goal || o.goal===goal) && (!level || o.level===level) && (!equipment || o.equipment===equipment) &&
    words.every(w=>normalize([o.name,o.about,labels.goal[o.goal],labels.level[o.level],labels.equipment[o.equipment],
      o.goal,o.level,o.equipment,tn('{0} day a week','{0} days a week',o.days),tn('{0} week','{0} weeks',o.weeks)].join(' ')).includes(w)))
  const filters = !!(q.trim()||goal||level||equipment)
  const recommendations = filters ? [] : recommendProgrammes(all,S,profile,exerciseIdsByProgramme)
  const hasGear = !!activeProfile(S)
  const canRecommend = hasGear || profile?.goal || profile?.equipment || profile?.days || profile?.level || profile?.hasRestrictions
  const featured = filters ? [] : recommendations.length ? recommendations
    : !canRecommend ? all.filter(o=>['vital-floor-4','vital-full-body-4','vital-dumbbell-4'].includes(o.id)) : []
  const shelves = filters ? [{id:'results',items:options}] : programmeShelves(options,featured)
  const viewing = options.find(o=>o.id===selected)
  useEffect(()=>{
    if (!viewing || !previewRegion.current) return
    previewRegion.current.scrollIntoView({behavior:'instant',block:'start'})
    previewRegion.current.focus({preventScroll:true})
  },[viewing?.id])
  const hidePreview=()=>{setSelected(null);requestAnimationFrame(()=>focusBack.current?.focus())}
  const select=(id,event)=>{
    focusBack.current=event.currentTarget
    setSelected(id)
    if(selected===id) previewRegion.current?.scrollIntoView({behavior:'instant',block:'start'})
  }
  const clear=()=>{setGoal('');setLevel('');setEquipment('');setQ('');setSelected(null)}
  const updateFilter=(setter,value)=>{setter(value);setSelected(null)}
  const card=o=><li className="vital-programme-tile" key={o.id}>
    <button className="vital-programme-card" type="button" aria-label={t('Preview {0}',o.name)}
      aria-expanded={viewing?.id===o.id} onClick={e=>select(o.id,e)}>
      <ProgrammeCover option={o} label={labels.goal[o.goal]} S={S}/>
      <div className="vital-programme-tile-meta">
        <span className="vital-programme-kind">{labels.level[o.level]} · {labels.equipment[o.equipment]}</span>
        <h3>{o.name}</h3>
        <p>{tn('{0} day a week','{0} days a week',o.days)} · {tn('{0} week','{0} weeks',o.weeks)}</p>
        {programmeGearMatches(o,exerciseIdsByProgramme[o.id],S)===true&&<span className="vital-programme-fit"><Icon name="check"/>{t('Fits selected equipment')}</span>}
        <span className="vital-programme-preview-link">{t('Preview')} <Icon name="chevronRight"/></span>
      </div>
    </button>
  </li>
  const rail=(title,id,items,sub)=>items.length>0&&<section className="vital-programme-shelf" key={id} aria-labelledby={'vital-shelf-'+id}>
    <div className="vital-programme-shelf-header"><h3 id={'vital-shelf-'+id}>{title}</h3><span className="small dim">{fmtCount(items.length)}</span></div>
    {sub&&<p className="small dim vital-shelf-sub">{sub}</p>}
    <ul className="vital-programme-rail" aria-label={title}>{items.map(card)}</ul>
  </section>
  return <section className="vital-explore vital-programme-premium" aria-labelledby="vital-explore-title">
    <div className="vital-programme-filter-controls">
      <h2 id="vital-explore-title">{t('Explore programmes')}</h2>
      <div className="search vital-programme-search"><Icon name="magnifier"/><input className="input" type="search"
        aria-label={t('Search programmes')} placeholder={t('Search programmes…')} value={q} onChange={e=>updateFilter(setQ,e.target.value)}/></div>
      <div className="vital-explore-filters">
        <label>{t('Goal')}<select className="input" aria-label={t('Goal')} value={goal} onChange={e=>updateFilter(setGoal,e.target.value)}>
          <option value="">{t('Any goal')}</option>{Object.entries(labels.goal).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>{t('Experience level')}<select className="input" aria-label={t('Experience level')} value={level} onChange={e=>updateFilter(setLevel,e.target.value)}>
          <option value="">{t('Any level')}</option>{Object.entries(labels.level).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>{t('Equipment')}<select className="input" aria-label={t('Equipment')} value={equipment} onChange={e=>updateFilter(setEquipment,e.target.value)}>
          <option value="">{t('Any equipment')}</option>{Object.entries(labels.equipment).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      </div>
      <div className="vital-programme-filter-footer"><span className="small dim" role="status">{tn('{0} programme found','{0} programmes found',options.length)}</span>
        {filters&&<Button variant="ghost" size="sm" onClick={clear}>{t('Clear filters')}</Button>}
      </div>
    </div>
    {viewing&&<div className="vital-premium-preview" tabIndex={-1} ref={previewRegion}>
      <div className="vital-premium-preview-header"><span className="small dim">{t('Programme preview')}</span>
        <Button size="sm" variant="ghost" onClick={hidePreview} icon="xmark">{t('Close')}</Button></div>
      <p className="small">{viewing.about}</p>
      {programmeGearMatches(viewing,exerciseIdsByProgramme[viewing.id],S)===false&&<p className="small vital-programme-caution" role="status">{t('Some exercises need equipment outside your selected profile. Review before adding.')}</p>}
      <Preview key={viewing.id} templateId={viewing.id} name={viewing.name} S={S}/>
      <Button variant="primary" icon="plus" aria-label={t('Add {0} to my programmes',viewing.name)} onClick={()=>onAdd(viewing.id)}>{t('Add to my programmes')}</Button>
      <p className="small dim">{t('Adding one does not change your schedule; review it and start when ready.')}</p>
    </div>}
    {!filters&&featured.length>0&&rail(recommendations.length?t('Recommended for you'):t('Start here'),'featured',featured,
      recommendations.length?t('Matched to saved preferences or selected equipment. Review the plan before starting.'):t('Beginner-friendly starting points. Choose what fits your equipment.'))}
    {!filters&&canRecommend&&!featured.length&&<p className="small dim vital-programme-caution">{t('No starter match for the saved choices. Build a custom plan or browse the catalogue and review the requirements.')}</p>}
    {!options.length?<EmptyState text={t('No programmes match these filters.')}><Button variant="tinted" onClick={clear}>{t('Clear filters')}</Button></EmptyState>
      :filters?<ul className="vital-programme-grid" aria-label={t('Search results')}>{options.map(card)}</ul>
        :shelves.map(s=>rail(shelfTitles()[s.id],s.id,s.items))}
  </section>
}
const fmtCount=n=>tn('{0} programme found','{0} programmes found',n)
