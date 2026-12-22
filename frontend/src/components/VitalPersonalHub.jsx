import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t, tn } from '../lib/i18n.js'
import { fmtDate, fmtNum, fmtVol } from '../lib/format.ts'
import { copyText } from '../lib/clipboard.js'
import { appBase, remoteAuth } from '../lib/api.js'
import { readHub, saveHub, monthProgress, weeklyProgress } from '../lib/vital-personal-hub.js'
import { streakInfo } from '../lib/streak.ts'
import Icon from './Icon.jsx'
import { MOBILE } from '../lib/mobile.js'

export function useHubScope(S) {
  const user=useStore(s=>s.user)
  const scope=user?.id?JSON.stringify([remoteAuth()?.base||appBase(),user.id]):'guest'
  return {scope,user}
}
function ProfileEditor({profile,onSave,onCancel}){
  const [name,setName]=useState(profile.name),[bio,setBio]=useState(profile.bio),[photo,setPhoto]=useState(profile.photo),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const pick=async file=>{
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){setError(t('Choose a JPG, PNG or WebP under 8 MB.'));return}
    setBusy(true);setError('')
    let url
    try{
      url=URL.createObjectURL(file)
      const im=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url})
      if(!im.width||!im.height)throw Error()
      const size=Math.min(im.width,im.height),c=document.createElement('canvas');c.width=c.height=192
      c.getContext('2d').drawImage(im,(im.width-size)/2,(im.height-size)/2,size,size,0,0,192,192)
      setPhoto(c.toDataURL('image/jpeg',.82))
    }catch{setError(t('Could not open that photo.'))}finally{if(url)URL.revokeObjectURL(url);setBusy(false)}
  }
  return <form className="vital-profile-edit" onSubmit={e=>{e.preventDefault();if(!busy)onSave({name,bio,photo})}}>
    <label>{t('Display name')}<input maxLength={60} className="input" value={name} onChange={e=>setName(e.target.value)} /></label>
    <label>{t('Profile bio')}<textarea className="input" maxLength={240} rows={3} value={bio} onChange={e=>setBio(e.target.value)}/></label>
    <label>{t('Profile photo')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>pick(e.target.files?.[0])}/></label>
    {photo&&<button type="button" className="btn ghost" onClick={()=>setPhoto('')}>{t('Remove photo')}</button>}
    {error&&<p role="alert">{error}</p>}
    <p className="small dim">{t('Only on this device. This does not change your server or social profile.')}</p>
    <div className="vital-hub-actions"><button className="btn primary" type="submit" disabled={busy}>{t('Save profile')}</button><button className="btn ghost" type="button" onClick={onCancel}>{t('Cancel')}</button></div>
  </form>
}
export default function VitalPersonalHub({S,today,scope,user,profile,update}){
  const [editing,setEditing]=useState(false),[message,setMessage]=useState('')
  const name=profile.name||user?.name||t('Your profile')
  const completed=[!!(profile.name||user?.name),!!profile.bio,!!profile.photo].filter(Boolean).length
  const count=(S.workouts||[]).length
  const streak=streakInfo(S,today).current||0
  const share=async()=>{
    const text=[name,profile.bio].filter(Boolean).join('\n')
    try{
      if(MOBILE){const {Share}=await import('@capacitor/share');await Share.share({title:t('Share profile'),text});return}
      if(navigator.share){await navigator.share({title:t('Share profile'),text});return}
    }catch(e){if(e?.name==='AbortError')return;setMessage(t('Could not open sharing.'));return}
    const ok=await copyText(text);setMessage(ok?t('Profile text copied. Nothing was sent.'):t('Could not copy the profile.'))
  }
  return <section className="card vital-personal-profile" aria-label={t('Personal profile')}>
    <div className="vital-profile-identity"><div className="vital-profile-avatar" aria-hidden="true">{profile.photo?<img alt="" src={profile.photo}/>:<Icon name="person" />}</div>
      <div className="vital-profile-caption"><h2>{name}</h2><p className="small dim">{t('Private profile · visible only here')}</p>{profile.bio&&<p>{profile.bio}</p>}</div></div>
    <div className="vital-profile-counts"><div><strong>{fmtNum(count)}</strong><span>{t('Workouts')}</span></div><div><strong>{fmtNum(streak)}</strong><span>{t('Week streak')}</span></div><div><strong>{completed}/3</strong><span>{t('Profile details')}</span></div></div>
    {completed<3&&<div className="vital-profile-completion"><progress aria-label={t('Profile details completed')} max={3} value={completed}/><p className="small dim">{t('Add your name, optional bio and photo to personalize this device. No account needed.')}</p></div>}
    {!editing&&<div className="vital-hub-actions"><button type="button" className="btn primary" onClick={()=>setEditing(true)}>{t('Edit profile')}</button><button type="button" className="btn tinted" onClick={share}>{t('Share profile')}</button></div>}
    {editing&&<ProfileEditor profile={profile} onCancel={()=>setEditing(false)} onSave={fields=>{if(update({...profile,...fields})){setEditing(false);setMessage(t('Profile saved on this device.'))}}}/>}
    <Link className="btn ghost" to="/social">{t('Manage private social profile')}</Link>
    {message&&<p role="status">{message}</p>}
  </section>
}
export function usePersonalHub(scope){
  const [profile,setProfile]=useState(()=>readHub(scope)),[error,setError]=useState('')
  const update=next=>{try{setProfile(saveHub(scope,next));setError('');return true}catch{setError(t('Could not save on this device.'));return false}}
  return {profile,update,error}
}
export function VitalChallengeGallery({S,today,profile,update}){
  const month=today.slice(0,7),[tab,setTab]=useState('joined'),[weekly,setWeekly]=useState(profile.weekly||3)
  const joined=profile.months[month]||[]
  const all=useMemo(()=>monthProgress(S,today,joined),[S,today,joined])
  const current=weeklyProgress(S,today)
  const total=(S.workouts||[]).length
  const streak=streakInfo(S,today).current||0
  const goals=tab==='joined'?all.filter(g=>g.joined):all
  const selected=all.filter(g=>g.joined&&g.done).length
  const d=new Date(today+'T12:00:00'),end=new Date(d.getFullYear(),d.getMonth()+1,0,12).getDate()
  const title=g=>g.kind==='workouts'?t('{0} workouts this month',g.target):g.kind==='volume'?t('Lift {0} this month',fmtVol(g.target,'kg')):t('Lift {0} in one workout',fmtVol(g.target,'kg'))
  const change=g=>update({...profile,months:{...profile.months,[month]:g.joined?joined.filter(x=>x!==g.id):[...joined,g.id]}})
  return <section className="vital-you-gallery" aria-label={t('Achievements and monthly challenges')}>
    <div className="card vital-you-overview"><h2>{t('Achievements')}</h2><div className="vital-achievement-grid">
      {[{name:t('First workout'),n:total,goal:1,icon:'trophy'},{name:t('Five workouts'),n:total,goal:5,icon:'checkCircle'},{name:t('Ten workouts'),n:total,goal:10,icon:'dumbbell'},{name:t('Week streak'),n:streak,goal:1,icon:'flame'},{name:t('Monthly goal'),n:selected,goal:1,icon:'target'}].map(a=><div className={'vital-achievement'+(a.n>=a.goal?' earned':'')} key={a.name}><div className="vital-achievement-badge"><Icon name={a.icon}/></div><strong>{a.name}</strong><small>{a.n>=a.goal?t('Earned'):t('{0} of {1}',Math.min(a.n,a.goal),a.goal)}</small></div>)}
    </div></div>
    <div className="card vital-you-overview"><h2>{t('Weekly training goal')}</h2><p>{profile.weekly?t('{0} of {1} training days',current,profile.weekly):t('Choose how many days you want to train.')}</p>
      {profile.weekly&&<progress max={profile.weekly} value={Math.min(profile.weekly,current)} aria-label={t('Weekly goal progress')}/>}
      <div className="vital-hub-actions"><label>{t('Days per week')} <select className="input" value={weekly} onChange={e=>setWeekly(+e.target.value)}>{[1,2,3,4,5,6,7].map(n=><option key={n} value={n}>{n}</option>)}</select></label><button type="button" className="btn tinted" onClick={()=>update({...profile,weekly})}>{t('Set goal')}</button></div>
      <p className="small dim">{t('Uses your recorded workout days and configured start of week. Does not change your programme.')}</p></div>
    <div className="card vital-you-overview"><h2>{t('Monthly challenges')}</h2><p className="small dim">{fmtDate(month+'-01',true)} – {fmtDate(month+'-'+String(end).padStart(2,'0'),true)} · {t('{0} days left',Math.max(0,end-d.getDate()))}</p>
      <div className="vital-you-period" role="group" aria-label={t('Challenge views')}><button className={'btn '+(tab==='joined'?'primary':'ghost')} type="button" aria-pressed={tab==='joined'} onClick={()=>setTab('joined')}>{t('Joined challenges')}</button><button className={'btn '+(tab==='all'?'primary':'ghost')} type="button" aria-pressed={tab==='all'} onClick={()=>setTab('all')}>{t('All challenges')}</button></div>
      {!goals.length&&<p>{t('No joined challenges yet. Choose a goal that suits your training.')}</p>}
      <div className="vital-challenge-grid">{goals.map(g=><article key={g.id} className={'vital-month-card'+(g.done&&g.joined?' reached':'')}><div className="vital-achievement-badge"><Icon name={g.kind==='workouts'?'calendar':g.kind==='volume'?'chartLine':'dumbbell'}/></div><strong>{title(g)}</strong><small>{g.kind==='workouts'?t('{0} of {1}',fmtNum(g.value),fmtNum(g.target)):fmtVol(Math.round(g.value),'kg')+' / '+fmtVol(g.target,'kg')}</small><progress max={g.target} value={Math.min(g.value,g.target)} aria-label={title(g)}/><button className={'btn '+(g.joined?'ghost':'tinted')} type="button" aria-pressed={g.joined} onClick={()=>change(g)}>{g.joined?t('Leave challenge'):t('Join')}</button>{g.joined&&g.done&&<span className="small accent">{t('Goal reached!')}</span>}</article>)}</div>
      {tab==='joined'&&<button type="button" className="btn ghost" onClick={()=>setTab('all')}>{t('Explore all challenges')}</button>}
      <p className="small dim">{t('Private, free and optional. Only completed local workout logs count, including earlier dates this month. Volume is a cumulative load × reps statistic, not a training recommendation. Never push past your safe limits just to reach a badge.')}</p>
    </div>
  </section>
}
