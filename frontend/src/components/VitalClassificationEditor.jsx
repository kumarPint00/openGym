import { useState,useSyncExternalStore } from 'react'
import { Button } from './ui.jsx'
import { t } from '../lib/i18n.js'
import { classificationOf,sourceClassification,classificationSnapshot,subscribeClassification,saveClassification,patternOptions,UNKNOWN } from '../lib/vital-catalogue-filters.js'
import { isCustomEx } from '../lib/exercises.ts'
export const useClassificationUpdates=()=>useSyncExternalStore(subscribeClassification,classificationSnapshot,classificationSnapshot)
export default function VitalClassificationEditor({ex}){
 useClassificationUpdates()
 const current=classificationOf(ex), source=sourceClassification(ex)
 const [pattern,setPattern]=useState(current.patterns[0]||'')
 const [mechanics,setMechanics]=useState(current.mechanics)
 const [status,setStatus]=useState('')
 if(isCustomEx(ex)||ex.missing)return null
 return <details className="card"><summary>{t('Movement classification')}</summary>
 <p>{current.patterns.map(p=>t(p)).join(' · ')||t('Not classified')} · {t(current.mechanics)}</p>
 <p className="small dim">{t('Evidence')}: {current.evidence}</p>
 <p className="small dim">{t('Name/category rules are not individually verified. Correct these labels for your device without changing catalogue source or workout history.')}</p>
 <label>{t('Movement family')}<select className="input" aria-label={t('Override movement family')} value={pattern} onChange={e=>setPattern(e.target.value)}><option value="">{t('Not classified')}</option>{patternOptions.map(p=><option key={p}>{p}</option>)}</select></label>
 <label>{t('Mechanics')}<select className="input" aria-label={t('Override mechanics')} value={mechanics} onChange={e=>setMechanics(e.target.value)}>{[UNKNOWN,'compound','isolation','not-applicable'].map(p=><option key={p}>{p}</option>)}</select></label>
 <Button onClick={()=>setStatus(saveClassification(ex.id,{patterns:pattern?[pattern]:[],mechanics})?'Saved on this device':'Unable to save')}>{t('Save classification')}</Button>
 <Button variant="ghost" onClick={()=>{if(saveClassification(ex.id,null)){setPattern(source.patterns[0]||'');setMechanics(source.mechanics);setStatus('Restored catalogue classification')}else setStatus('Unable to save')}}>{t('Restore catalogue classification')}</Button>
 <p role="status">{t(status)}</p></details>
}
