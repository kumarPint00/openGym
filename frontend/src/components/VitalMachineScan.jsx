import { useEffect, useRef, useState } from 'react'
import { SCANNABLE_MACHINES, canScanMachinePhoto, matchMachineLabels } from '../lib/vital-machine-scan.js'
import { EXIDX } from '../lib/exercises.ts'
import { exerciseNameFor, t } from '../lib/i18n.js'
import { exerciseDetailSheet, addToRoutineSheet } from '../sheets.jsx'
import { Button } from './ui.jsx'
import PhotoCamera from './PhotoCamera.jsx'
import { useUI } from '../store/useUI.js'

export default function VitalMachineScan() {
  const [machine, setMachine] = useState('')
  const [exercise, setExercise] = useState('')
  const [candidates, setCandidates] = useState([])
  const [photo, setPhoto] = useState(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [manual, setManual] = useState(false)
  const job = useRef(null)
  const gallery = useRef(null)
  const deviceCamera = useRef(null)
  const selected = SCANNABLE_MACHINES.find(x=>x.id===machine)
  const choose = id => { setMachine(id); setExercise('') }
  useEffect(()=>{
    if (!photo) return
    return ()=>URL.revokeObjectURL(photo)
  },[photo])
  useEffect(()=>()=>job.current?.abort(),[])

  const pick = input => { const file = input.files?.[0]; input.value = ''; if (file) scan(file) }
  const openCamera = () => useUI.getState().openSheet(close => <PhotoCamera photos={[]} machineLabel close={close} onTaken={scan}/>, {kind:'viewer'})
  async function scan(file) {
    if (!file) return
    job.current?.abort()
    const controller = new AbortController()
    job.current = controller
    choose('')
    setCandidates([])
    setManual(false)
    if (!canScanMachinePhoto(file)) {
      setStatus(t('Choose a JPG, PNG, WebP or another supported photo up to 18 MB.'))
      setBusy(false); setManual(true); setPhoto(null); return
    }
    setPhoto(URL.createObjectURL(file))
    setBusy(true)
    setStatus(t('Reading the label on this device…'))
    try {
      const { scanMachinePhoto } = await import('../lib/vital-machine-ocr.js')
      const result = await scanMachinePhoto(file,{signal:controller.signal})
      if (controller.signal.aborted) return
      const matches = matchMachineLabels(result.text)
      setCandidates(matches)
      if (matches.length === 0) {
        setStatus(t('No supported label found. Try a closer, sharper photo of the nameplate, or choose the machine manually.'))
        setManual(true)
      } else if (result.confidence < 75 || matches.length > 1) {
        setStatus(t('Possible label matches. Check the machine’s printed name before choosing.'))
      } else {
        setStatus(t('Label match found. Confirm the machine before choosing an exercise.'))
      }
    } catch {
      if (!controller.signal.aborted) {
        setStatus(t('Couldn’t read this photo on this device. Try a JPG or PNG, or choose the machine manually.'))
        setManual(true)
      }
    } finally {
      if (job.current === controller) setBusy(false)
    }
  }
  function clear() {
    job.current?.abort(); job.current = null
    setPhoto(null); setStatus(''); setCandidates([]); setBusy(false); choose('')
  }

  return <section className="card vital-discover-intro" aria-labelledby="machine-scan-title">
    <h2 id="machine-scan-title">{t('Identify a gym machine')}</h2>
    <p>{t('Take a close, straight-on photo of the printed machine name. The app reads English labels on this device; it does not identify a machine by its shape. VITAL does not upload the photo or add it to your workout history.')}</p>
    <div className="vital-machine-inputs">
      <Button type="button" variant="primary" icon="camera" onClick={openCamera}>{t('Take a label photo')}</Button>
      <Button type="button" variant="tinted" onClick={()=>gallery.current?.click()}>{t('Choose a label photo')}</Button>
      <input ref={gallery} type="file" accept="image/*" aria-label={t('Choose a label photo')} hidden onChange={e=>pick(e.currentTarget)} />
      <input ref={deviceCamera} type="file" accept="image/*" capture="environment" aria-label={t('Use camera app')} hidden onChange={e=>pick(e.currentTarget)} />
      <Button type="button" variant="ghost" onClick={()=>deviceCamera.current?.click()}>{t('Use camera app')}</Button>
    </div>
    {photo && <div className="vital-machine-preview">
      <img src={photo} alt={t('Selected machine label photo')} />
      <Button type="button" onClick={clear}>{busy ? t('Cancel photo scan') : t('Clear photo')}</Button>
    </div>}
    {status && <p role="status">{status}</p>}
    {candidates.length > 0 && <fieldset>
      <legend>{t('Confirm which machine you have')}</legend>
      {candidates.map(m=><label className="vital-machine-option" key={m.id}><input type="radio" name="machine-candidate" checked={machine===m.id} onChange={()=>choose(m.id)} />{t(m.name)}</label>)}
    </fieldset>}
    <p><Button type="button" variant="ghost" aria-expanded={manual} onClick={()=>setManual(!manual)}>{t('Choose a machine manually')}</Button></p>
    {manual && <label className="vital-machine-option">{t('Machine type')}
      <select aria-label={t('Machine type')} value={machine} onChange={e=>choose(e.target.value)}>
        <option value="">{t('Select a machine')}</option>
        {SCANNABLE_MACHINES.map(m=><option key={m.id} value={m.id}>{t(m.name)}</option>)}
      </select>
    </label>}
    {selected && <fieldset>
      <legend>{t('Confirm an exercise that fits this machine')}</legend>
      <p>{t('Check the seat, handles and movement path. Use the option that matches this machine’s setup.')}</p>
      {selected.ids.map(id=>EXIDX[id] && <label className="vital-machine-option" key={id}><input type="radio" name="machine-exercise" checked={exercise===id} onChange={()=>setExercise(id)} />{exerciseNameFor(EXIDX[id])}</label>)}
      <div className="vital-discover-moves">
        <Button type="button" disabled={!exercise} onClick={()=>exerciseDetailSheet(EXIDX[exercise])}>{t('View exercise')}</Button>
        <Button type="button" variant="tinted" disabled={!exercise} onClick={()=>addToRoutineSheet(EXIDX[exercise])}>{t('Add to a routine')}</Button>
      </div>
    </fieldset>}
  </section>
}
