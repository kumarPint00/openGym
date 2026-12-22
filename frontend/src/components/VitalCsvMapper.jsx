import { useState } from 'react'
import { t } from '../lib/i18n.js'
import { Button, Section, SelectRow } from './ui.jsx'
import { MAPPED_CSV_FIELDS, suggestedCsvMapping, validateCsvMapping } from '../lib/vital-csv-map.js'
const labels={date:'Date',exercise:'Exercise name',session:'Session ID (optional)',workoutName:'Workout name (optional)',weight:'Weight',reps:'Reps',seconds:'Set duration (seconds)',distance:'Distance',rpe:'RPE',rir:'RIR',setType:'Set type',superset:'Superset ID (optional)',workoutDurationSec:'Workout duration (seconds or clock)',workoutNote:'Workout notes (optional)',note:'Notes'}
export default function VitalCsvMapper({rows,onPreview,close}) {
  const [mapping,setMapping]=useState(()=>suggestedCsvMapping(rows[0]))
  const [settings,setSettings]=useState({dateOrder:'',weightUnit:'',distanceUnit:''})
  const [error,setError]=useState('')
  const set=(k,v)=>{setError('');setSettings(s=>({...s,[k]:v}))}
  const options=[{value:-1,label:t('Not mapped')},...rows[0].map((v,i)=>({value:i,label:t('Column {0}',i+1)+': '+(v.trim().slice(0,100)||t('Untitled'))}))]
  const valid=validateCsvMapping(rows,mapping,settings)
  return <>
    <h3>{t('Map workout CSV columns')}</h3>
    <p className="small muted">{t('Choose the actual columns in your file. Preview before importing; no data is changed yet. Dates already in your history are kept.')}</p>
    <Section title={t('Required fields')}>
      {MAPPED_CSV_FIELDS.slice(0,2).map(k=><SelectRow key={k} title={t(labels[k])} value={mapping[k]} options={options} onChange={v=>setMapping(m=>({...m,[k]:v}))} stackedValue />)}
      <SelectRow title={t('Date format')} value={settings.dateOrder} options={[{value:'',label:t('Choose format')},{value:'iso',label:'YYYY-MM-DD'},{value:'dmy',label:'DD/MM/YYYY'},{value:'mdy',label:'MM/DD/YYYY'}]} onChange={v=>set('dateOrder',v)} />
    </Section>
    <Section title={t('Training fields')} footer={t('Map at least one of reps, duration or distance. Set duration and workout duration are separate columns. Enter seconds or an HH:MM:SS / MM:SS clock value.') }>
      {MAPPED_CSV_FIELDS.slice(2).map(k=><SelectRow key={k} title={t(labels[k])} value={mapping[k]} options={options} onChange={v=>setMapping(m=>({...m,[k]:v}))} stackedValue />)}
      {mapping.weight>=0&&<SelectRow title={t('Weight unit in file')} value={settings.weightUnit} options={[{value:'',label:t('Choose unit')},{value:'kg',label:'kg'},{value:'lb',label:'lb'}]} onChange={v=>set('weightUnit',v)} />}
      {mapping.distance>=0&&<SelectRow title={t('Distance unit in file')} value={settings.distanceUnit} options={[{value:'',label:t('Choose unit')},{value:'m',label:'m'},{value:'km',label:'km'},{value:'mi',label:'mi'}]} onChange={v=>set('distanceUnit',v)} />}
    </Section>
    <details><summary>{t('First row sample')}</summary><dl>{rows[0].map((h,i)=><div key={i} style={{overflowWrap:'anywhere'}}><dt className="small muted">{h||t('Column {0}',i+1)}</dt><dd>{String(rows[1][i]||'').slice(0,120)}</dd></div>)}</dl></details>
    {!valid && <p className="small muted">{t('Choose a date format, distinct columns and units for all mapped measurements.')}</p>}
    {error&&<p role="alert">{error}</p>}
    <Button variant="primary" disabled={!valid} onClick={()=>{if(!onPreview(mapping,settings))setError(t('No valid workout rows could be read. Check your mapping and sample.'))}}>{t('Preview import')}</Button>
    <Button variant="ghost" onClick={close}>{t('Cancel')}</Button>
  </>
}
