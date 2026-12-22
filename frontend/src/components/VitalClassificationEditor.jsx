import { useState } from 'react'
import { Button } from './ui.jsx'
import { t } from '../lib/i18n.js'
import { classificationOf,sourceClassification,saveClassification,patternOptions,UNKNOWN } from '../lib/vital-catalogue-filters.js'
import { isCustomEx } from '../lib/exercises.ts'
import { useStore } from '../store/useStore.js'
export default function VitalClassificationEditor({ex}){
 const overrides=useStore(s=>s.S.catalogueClassifications)
 const update=useStore(s=>s.update)
 const save=value=>{let ok=false;update(S=>{ok=saveClassification(S,ex.id,value)});return ok}
 const current=classificationOf(ex,overrides), source=sourceClassification(ex)
 const [pattern,setPattern]=useState(current.patterns[0]||'')
 const [mechanics,setMechanics]=useState(current.mechanics)
 const [status,setStatus]=useState('')
 if(isCustomEx(ex)||ex.missing)return null
 return <details className="card"><summary>{t('Movement classification')}</summary>
 <p>{current.patterns.map(p=>t(p)).join(' · ')||t('Not classified')} · {current.mechanics==='mixed'?t('Mixed sequence'):t(current.mechanics)}</p>
 <p className="small dim">{t('Evidence')}: {current.evidence}</p>
 <p className="small dim">{t('Rule-based labels are not individually verified. Correct these labels for your private profile without changing catalogue source or workout history.')}</p>
 <label>{t('Movement family')}<select className="input" aria-label={t('Override movement family')} value={pattern} onChange={e=>setPattern(e.target.value)}><option value="">{t('Not classified')}</option>{patternOptions.map(p=><option key={p}>{p}</option>)}</select></label>
 <label>{t('Mechanics')}<select className="input" aria-label={t('Override mechanics')} value={mechanics} onChange={e=>setMechanics(e.target.value)}>{[UNKNOWN,'compound','isolation','mixed','not-applicable'].map(p=><option key={p} value={p}>{p==='mixed'?t('Mixed sequence'):p}</option>)}</select></label>
 <Button onClick={()=>setStatus(save({patterns:pattern?[pattern]:[],mechanics})?'Saved in your profile':'Unable to save')}>{t('Save classification')}</Button>
 <Button variant="ghost" onClick={()=>{if(save(null)){setPattern(source.patterns[0]||'');setMechanics(source.mechanics);setStatus('Restored catalogue classification')}else setStatus('Unable to save')}}>{t('Restore catalogue classification')}</Button>
 <p role="status">{t(status)}</p></details>
}
