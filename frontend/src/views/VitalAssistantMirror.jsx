import {useEffect,useState} from 'react'
import { useStore } from '../store/useStore.js'
import { assistantStatus,onAssistantChange,assistantSignIn,enableAssistant,disconnectAssistant,assistantSignOut,issueAssistantToken,revokeAssistantTokens,assistantEndpoint } from '../lib/vital-assistant-sync.js'
export default function VitalAssistantMirror(){
  const linked=useStore(s=>!!s.user)
  const [state,setState]=useState(assistantStatus)
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[health,setHealth]=useState(false)
  const [token,setToken]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
  useEffect(()=>onAssistantChange(()=>setState(assistantStatus())),[])
  const run=async fn=>{setBusy(true);setError('');try{await fn()}catch(e){setError(e.message||'Request failed.')}finally{setBusy(false);setState(assistantStatus())}}
  if(!state.configured)return null
  return <section className="card"><h2>Private AI fitness reader</h2>
    <p>Optional, read-only assistant access. Shares a rolling 90-day training snapshot with your VITAL cloud account, not your complete backup. No notes, photos or active session.</p>
    <p role="status">{state.status}</p>{error&&<p role="alert">{error}</p>}
    {linked?<p>Automatic mirror is paused for a linked training profile. Use the device-local profile.</p>:null}
    {!state.session?<form onSubmit={e=>{e.preventDefault();run(async()=>{await assistantSignIn(email,password);setPassword('')})}}>
      <p className="small dim">If you do not have a cloud account, create one in Wellness → Optional private cloud first.</p>
      <label>VITAL cloud email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label>
      <label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password"/></label>
      <button type="submit" disabled={busy}>Sign in to cloud</button>
    </form>:<>
      <p>Cloud account: {state.session}</p>
      {!state.enabled&&!linked&&<><label><input type="checkbox" checked={health} onChange={e=>setHealth(e.target.checked)}/> Also share available Health Connect / Apple Health daily metrics, logged workout heart rate and body weight.</label>
      <button disabled={busy} onClick={()=>run(()=>{if(window.confirm('Enable automatic sharing of recent workouts'+(health?' and available health metrics':'')+' with your private cloud account while VITAL is open?'))enableAssistant(health)})}>Enable automatic mirror</button></>}
      {state.enabled&&<><p>Health sharing: {state.health?'On':'Off'}</p><button disabled={busy||linked} onClick={()=>run(async()=>{setToken(await issueAssistantToken())})}>Create 30-day read-only key</button>
      <p>Reader address: <code>{assistantEndpoint()}</code></p></>}
      {token&&<div><p>Copy privately. This key allows reading the mirrored data and is shown only here. Never post it in a chat or repository.</p><input readOnly value={token} aria-label="Private read-only key"/><button onClick={()=>setToken('')}>Hide key</button></div>}
      <button disabled={busy} onClick={()=>run(async()=>{await revokeAssistantTokens();setToken('')})}>Revoke reader keys</button>
      <button disabled={busy} onClick={()=>run(async()=>{if(window.confirm('Stop syncing and delete the mirrored copy and all reader keys? Local workouts remain.')){await disconnectAssistant();setToken('')}})}>Disconnect and delete mirror</button>
      <button disabled={busy} onClick={()=>run(async()=>{await assistantSignOut();setToken('')})}>Sign out</button>
    </>}
    <p className="small dim">Automatic refresh runs only while VITAL is open and online. The web build requires sign-in after reload. Health metrics come from the phone health hub, not directly from a wearable.</p>
  </section>
}
