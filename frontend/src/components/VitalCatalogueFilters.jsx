import { t } from '../lib/i18n.js'
import { MUSCLES, MUSCLE_NAME } from '../lib/muscles.ts'
import { patternOptions, UNKNOWN, hasCatalogueFilters } from '../lib/vital-catalogue-filters.js'
import { Button } from './ui.jsx'

export default function VitalCatalogueFilters({ value, onChange, muscleTerms=false }) {
  const set=(key,v)=>onChange({...value,[key]:v,...(key==='muscle' && !v ? {role:''} : {})})
  const active=hasCatalogueFilters(value) || (muscleTerms && value.role)
  return <details className="card" style={{ marginBottom:12 }}>
    <summary>{t('Advanced exercise filters')}{active ? ' · '+t('Active') : ''}</summary>
    <p className="small dim">{t('Movement and mechanics use reviewed IDs or original catalogue name/category rules. Unknowns remain searchable and can be corrected from exercise details.')}</p>
    <div className="vital-explore-filters" style={{display:'grid',gap:10}}>
      <label>{t('Movement family')}<select className="input" aria-label={t('Movement family')} value={value.pattern||''} onChange={e=>set('pattern',e.target.value)}>
        <option value="">{t('Any movement')}</option>
        {patternOptions.map(p=><option key={p} value={p}>{t(p)}</option>)}
        <option value={UNKNOWN}>{t('Not classified')}</option>
      </select></label>
      <label>{t('Mechanics')}<select className="input" aria-label={t('Mechanics')} value={value.mechanics||''} onChange={e=>set('mechanics',e.target.value)}>
        <option value="">{t('Any mechanics')}</option><option value="compound">{t('Compound')}</option><option value="isolation">{t('Isolation')}</option><option value="mixed">{t('Mixed sequence')}</option><option value="not-applicable">{t('Not applicable')}</option><option value={UNKNOWN}>{t('Not classified')}</option>
      </select></label>
      {!muscleTerms && <label>{t('Muscle')}<select className="input" aria-label={t('Muscle')} value={value.muscle||''} onChange={e=>set('muscle',e.target.value)}>
        <option value="">{t('Any muscle')}</option>{MUSCLES.map(m=><option key={m} value={m}>{t(MUSCLE_NAME[m])}</option>)}
      </select></label>}
      {(muscleTerms || value.muscle) && <label>{t('Muscle role')}<select className="input" aria-label={t('Muscle role')} value={value.role||''} onChange={e=>set('role',e.target.value)}>
        <option value="">{t('Primary or secondary')}</option><option value="primary">{t('Primary target')}</option><option value="secondary">{t('Also trains')}</option>
      </select></label>}
      <Button variant="ghost" onClick={()=>onChange({})}>{t('Clear advanced filters')}</Button>
    </div>
  </details>
}
