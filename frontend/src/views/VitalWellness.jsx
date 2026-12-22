import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { todayISO } from '../lib/format.ts'
import { blankDay, cloudRow, foodTotals, readJournal, removeDay, saveDay, validateFood } from '../lib/vital-wellness.js'
import { api, appBase, remoteAuth } from '../lib/api.js'
import { backupWellnessOnSave, readWellnessAuto } from '../lib/vital-wellness-auto.js'
import { wellnessCloud } from '../lib/vital-cloud.js'
import './VitalWellness.css'
import { getJournalSync,WELLNESS_SYNC_REQUEST,WELLNESS_SYNC_CHANGED } from '../lib/vital-wellness-sync.js'
import { protectWellnessDraft } from '../lib/use-vital-wellness-sync.js'
import VitalPrivateWellness from './VitalPrivateWellness.jsx'

const emptyFood = () => ({ name: '', kcal: '', protein: '', carbs: '', fat: '' })
const display = v => v ?? ''
const field = (label, key, value, change, max, min = 0, step = 1) => <label>{label}<input type="number" min={min} max={max} step={step} value={display(value)} onChange={e => change(key, e.target.value)} /></label>

export default function VitalWellness() {
  const owner = useStore(s => s.user?.id) || 'local'
  return <WellnessJournal key={owner} owner={owner} />
}
const wellnessServer = () => remoteAuth()?.base || appBase()
function WellnessJournal({ owner }) {
  const nav = useNavigate()
  const [day, setDate] = useState(todayISO)
  const [draft, setDraft] = useState(() => blankDay(day))
  const [food, setFood] = useState(emptyFood)
  const [journal, setJournal] = useState({})
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [session, setSession] = useState(null)
  const cloud = wellnessCloud()
  const saveLock = useRef(false)
  useEffect(() => { try { const j = readJournal(owner); setJournal(j); setDraft(j[day] || blankDay(day)); setFood(emptyFood()); setStatus('') } catch (e) { setStatus(e.message) } }, [owner, day])
  useEffect(() => {
    if (!cloud) return
    let alive = true
    cloud.auth.getSession().then(({data}) => { if (alive) setSession(data.session) }).catch(() => {})
    const {data:{subscription}} = cloud.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => { alive = false; subscription.unsubscribe() }
  }, [cloud])
  useEffect(()=>{
    const dirty=JSON.stringify(draft)!==JSON.stringify(journal[day]||blankDay(day))
    protectWellnessDraft(owner,day,dirty)
    return()=>protectWellnessDraft(owner,day,false)
  },[owner,day,draft,journal])
  // Sync updates the active saved entry only while there is no unsaved edit.
  useEffect(()=>{
    const receive=e=>{
      if(e.detail?.owner!==owner||e.detail?.base!==wellnessServer()||!e.detail?.change)return
      try{const j=readJournal(owner);setJournal(j);if(e.detail.change===day)setDraft(j[day]||blankDay(day))}catch{}
    }
    window.addEventListener(WELLNESS_SYNC_CHANGED,receive)
    return()=>window.removeEventListener(WELLNESS_SYNC_CHANGED,receive)
  },[owner,day])
  const change = (key, value) => setDraft(d => ({ ...d, [key]: value }))
  const changeFood = (key, value) => setFood(f => ({ ...f, [key]: value }))
  const run = async fn => { setBusy(true); try { await fn() } catch (e) { setStatus(e.message || 'Action failed. Your local data was not deleted.') } finally { setBusy(false) } }
  const save = async () => {
    if (saveLock.current) return
    saveLock.current = true
    try {
      const previous = readJournal(owner)[day]
      const j = saveDay(owner, draft)
      setJournal(j); setDraft(j[day]); setStatus('Saved on this device.')
      const base = wellnessServer()
      protectWellnessDraft(owner,day,false)
      if(getJournalSync(owner,base).enabled){
        window.dispatchEvent(new Event(WELLNESS_SYNC_REQUEST)); setStatus('Saved locally. Private sync will retry when connected.');return
      }
      const allowed = () => {
        const store = useStore.getState()
        return store.user?.id === owner && store.config?.vital_wellness_sync === true &&
          wellnessServer() === base && readWellnessAuto(owner,base)
      }
      if (!allowed()) return
      setBusy(true)
      const result = await backupWellnessOnSave({request:api, owner, before:previous, next:j[day], allowed})
      if (result === 'saved') setStatus('Saved on this device and backed up to your private server.')
      if (result === 'conflict') setStatus('Saved on this device. The private server has a different copy or deletion. Use Check server copy to review it.')
      if (result === 'unavailable') setStatus('Saved on this device. Private backup could not be confirmed. Check the server copy or save again when connected.')
    } catch (e) { setStatus(e.message) }
    finally { saveLock.current = false; setBusy(false) }
  }
  const totals = foodTotals(draft.foods)
  const authenticate = signup => run(async () => {
    const {data,error} = await (signup ? cloud.auth.signUp({email:email.trim(),password}) : cloud.auth.signInWithPassword({email:email.trim(),password}))
    if (error) throw error
    setPassword(''); setStatus(data.session ? 'Cloud account connected. Nothing has been uploaded.' : 'Check your email to confirm your account, then sign in here.')
  })
  const upload = () => run(async () => {
    const j = saveDay(owner,draft); setJournal(j); setDraft(j[day])
    const {error} = await cloud.from('vital_daily_checkins').upsert(cloudRow(session.user.id,j[day]), {onConflict:'user_id,day'})
    if (error) throw error
    setStatus('Sleep, mood, energy and note backed up. Food, water and supplements remain local.')
  })
  const restore = () => run(async () => {
    const {data,error} = await cloud.from('vital_daily_checkins').select('sleep_minutes,energy,mood,note').eq('user_id',session.user.id).eq('day',day).maybeSingle()
    if (error) throw error
    if (!data) { setStatus('No cloud check-in exists for this date.'); return }
    const j = saveDay(owner,{...draft,...data}); setJournal(j); setDraft(j[day]); setStatus('Cloud check-in restored on this device. Food, water and supplements preserved.')
  })
  return <div className="narrow vital-wellness"><header className="hdr"><button className="vital-back" onClick={() => nav('/home')}>← Home</button><h1>Wellness</h1></header>
    <div className="card"><label>Date<input type="date" value={day} onChange={e => e.target.value && setDate(e.target.value)} max={todayISO()} disabled={busy}/></label><p className="small muted">{Object.keys(journal).length} saved day(s) on this device. Change the date to review a previous entry. Clearing app/browser storage can erase local data. Use Settings → Data & backup → Export training + wellness to save a combined copy from a local profile.</p></div>
    <div className="card"><h2>Daily check-in</h2><div className="vital-fields">{field('Sleep (minutes)','sleep_minutes',draft.sleep_minutes,change,1440)}{field('Energy (1–5)','energy',draft.energy,change,5,1)}{field('Mood (1–5)','mood',draft.mood,change,5,1)}{field('Water (ml)','water',draft.water,change,30000)}</div><label>Notes<textarea maxLength={1000} value={draft.note} onChange={e=>change('note',e.target.value)} rows={3}/></label><label>Supplements taken (optional)<textarea maxLength={1000} value={draft.supplements} onChange={e=>change('supplements',e.target.value)} rows={2}/></label></div>
    <div className="card"><h2>Food log</h2><div className="vital-totals"><div><strong>{Math.round(totals.kcal)}</strong><small>kcal recorded</small></div><div><strong>{totals.protein.toFixed(1)} g</strong><small>Protein</small></div><div><strong>{totals.carbs.toFixed(1)} g</strong><small>Carbs</small></div><div><strong>{totals.fat.toFixed(1)} g</strong><small>Fat</small></div></div><p className="small muted">Enter food and nutrition from a label or your own reliable source. Blank values are unknown, not estimated.</p>
    {draft.foods.map((f,i)=><div className="vital-food" key={i}><div><strong>{f.name}</strong><div className="small muted">{f.kcal ?? '–'} kcal · P {f.protein ?? '–'}g · C {f.carbs ?? '–'}g · F {f.fat ?? '–'}g</div></div><button disabled={busy} onClick={()=>change('foods',draft.foods.filter((_,n)=>n!==i))}>Remove</button></div>)}
    <label>Food / portion<input maxLength={120} value={food.name} onChange={e=>changeFood('name',e.target.value)} placeholder="e.g. dal, 1 bowl"/></label><div className="vital-fields">{field('Calories','kcal',food.kcal,changeFood,20000,0,.1)}{field('Protein (g)','protein',food.protein,changeFood,2000,0,.1)}{field('Carbs (g)','carbs',food.carbs,changeFood,2000,0,.1)}{field('Fat (g)','fat',food.fat,changeFood,2000,0,.1)}</div><button disabled={busy} onClick={()=>{try {change('foods',[...draft.foods,validateFood(food)]);setFood(emptyFood());setStatus('Food added to draft. Save day to keep it.')}catch(e){setStatus(e.message)}}}>Add food</button></div>
    <div className="card"><button className="vital-primary" disabled={busy} onClick={save}>Save day locally</button><button disabled={busy} onClick={()=>{if(window.confirm(getJournalSync(owner,wellnessServer()).enabled?'Delete this day? Full private sync will propagate the deletion once connected.':'Delete this local day? Cloud backup is not deleted.')){try{setJournal(removeDay(owner,day));setDraft(blankDay(day));setStatus('Local entry deleted.');protectWellnessDraft(owner,day,false);window.dispatchEvent(new Event(WELLNESS_SYNC_REQUEST))}catch(e){setStatus(e.message)}}}}>Delete local day</button></div>
    <VitalPrivateWellness key={JSON.stringify([wellnessServer(),day])} owner={owner} day={day} savedDay={journal[day]} onRestore={entry => {
      const j = saveDay(owner, entry); setJournal(j); setDraft(j[day])
    }} />
    <div className="card"><h2>Optional private cloud</h2><p className="small muted">Separate from training account sync. Only sleep, mood, energy and notes can be backed up. No automatic uploads. Sign in again after restarting the app.</p>{!cloud ? <p>Cloud is not configured for this build. Local logging still works.</p> : !session ? <form onSubmit={e=>{e.preventDefault();authenticate(false)}}><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label><label>Password<input type="password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password"/></label><div className="vital-actions"><button className="vital-primary" disabled={busy} type="submit">Sign in</button><button disabled={busy} type="button" onClick={()=>authenticate(true)}>Create account</button></div></form> : <><p className="small">Connected: {session.user.email}</p><div className="vital-actions"><button disabled={busy} onClick={()=>window.confirm('Upload this date’s check-in, replacing any cloud copy for the date?')&&upload()}>Back up this day</button><button disabled={busy} onClick={()=>window.confirm('Replace local sleep, mood, energy and note with the cloud copy?')&&restore()}>Restore this day</button><button disabled={busy} onClick={()=>window.confirm('Delete this date from cloud? Local copy remains.')&&run(async()=>{const {error}=await cloud.from('vital_daily_checkins').delete().eq('user_id',session.user.id).eq('day',day);if(error)throw error;setStatus('Cloud day deleted.')})}>Delete cloud day</button><button disabled={busy} onClick={()=>run(async()=>{const {error}=await cloud.auth.signOut({scope:'local'});if(error)throw error;setStatus('Signed out of cloud. Local data remains.')})}>Sign out</button></div></>}</div>
    <p className="small muted">VITAL is based on openGym. <a href="https://github.com/kumarPint00/openGym/tree/personal-edition" target="_blank" rel="noopener noreferrer">Source code (AGPL-3.0)</a></p>
    <p className="vital-status" role="status" aria-live="polite">{busy ? 'Working…' : status}</p>
  </div>
}
