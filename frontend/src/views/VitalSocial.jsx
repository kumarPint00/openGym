import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { api, remoteAuth } from '../lib/api.js'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { countTrainingDays, countTrainingDaysInWindow, roomProgress } from '../lib/vital-accountability.js'
import { startLiveRoom, stopLiveRoom, subscribeLiveRoom, liveRoomState } from '../lib/vital-live-room.js'
import { isPaused } from '../lib/workout-pause.js'
import { Button } from '../components/ui.jsx'
import { isOn } from '../lib/modules.js'
import './vital-social.css'

const cheers=()=>({nice:t('Nice work!'),keepGoing:t('Keep going!'),wellDone:t('Well done!')})
const mutual=state=>state.relationships.filter(r=>r.accepted&&r.direction==='following'&&state.relationships.some(i=>i.person.id===r.person.id&&i.direction==='follower'&&i.accepted)).map(r=>r.person)
const People=({state,busy,act})=>{
  const [code,setCode]=useState('')
  return <>
    <section className="card"><h2>{t('Private invitation')}</h2><p>{t('Share this one-time code privately. Anyone who uses it may request to follow; you approve requests.')}</p>
      {state.profile.code&&<label>{t('Your social invitation code')}<input readOnly value={state.profile.code} onFocus={e=>e.currentTarget.select()}/></label>}
      <Button disabled={busy} onClick={()=>act({action:'code'})}>{t('Generate private follow code')}</Button>{' '}
      {state.profile.code&&<Button disabled={busy} onClick={()=>act({action:'closeCode'})}>{t('Cancel code')}</Button>}
      <form onSubmit={e=>{e.preventDefault();act({action:'followCode',code:code.trim()}).then(ok=>{if(ok)setCode('')})}}><label>{t('Their social code')}<input value={code} onChange={e=>setCode(e.target.value)} maxLength={32}/></label><Button disabled={busy||!/^[a-f0-9]{32}$/.test(code.trim())} type="submit">{t('Request private follow')}</Button></form>
    </section>
    <section className="card"><h2>{t('Public profiles on your server')}</h2><p>{t('Public here means other opted-in signed-in members of this server, not the open internet.')}</p>
      {!state.directory.length&&<p>{t('No public profiles yet.')}</p>}
      {state.directory.map(p=><article key={p.id} className="vital-social-row"><strong>{p.name}</strong>{p.bio&&<p>{p.bio}</p>}{!state.relationships.some(r=>r.person.id===p.id&&r.direction==='following')&&<Button disabled={busy} onClick={()=>act({action:'follow',person:p.id})}>{t('Follow')}</Button>}{' '}<Button disabled={busy} onClick={()=>act({action:'block',person:p.id})}>{t('Block')}</Button></article>)}
    </section>
    <section className="card"><h2>{t('Following and followers')}</h2>{state.relationships.map(r=><article key={r.person.id+r.direction} className="vital-social-row">
      <strong>{r.person.name}</strong><p>{r.direction==='following'?t('Following'):t('Follower')} · {r.accepted?t('Connected'):t('Pending')}</p>
      {r.direction==='follower'&&!r.accepted?<><Button disabled={busy} onClick={()=>act({action:'acceptFollow',person:r.person.id})}>{t('Accept follow')}</Button>{' '}<Button disabled={busy} onClick={()=>act({action:'rejectFollow',person:r.person.id})}>{t('Decline')}</Button></>:<Button disabled={busy} onClick={()=>act({action:r.direction==='follower'?'removeFollower':'unfollow',person:r.person.id})}>{r.direction==='follower'?t('Remove follower'):t('Unfollow')}</Button>}
      {' '}<Button disabled={busy} onClick={()=>act({action:'block',person:r.person.id})}>{t('Block')}</Button></article>)}
      <h3>{t('Blocked accounts')}</h3>{!state.blocks.length&&<p>{t('No blocked accounts.')}</p>}{state.blocks.map(p=><p key={p.id}>{p.name}{' '}<Button disabled={busy} onClick={()=>act({action:'unblock',person:p.id})}>{t('Unblock')}</Button></p>)}
      <p>{t('Blocking removes follows and private conversations, and separates you in shared groups. Unblock does not restore them.')}</p>
    </section>
  </>
}
const Feed=({state,busy,act,workouts})=>{
  const [audience,setAudience]=useState('followers'),[text,setText]=useState('')
  const days=countTrainingDays(workouts)
  return <>
    <section className="card"><h2>{t('Publish a training snapshot')}</h2><p>{t('Share only your {0} distinct training days in the last seven days, plus an optional caption. No workout details are sent.',days)}</p>
      <form onSubmit={e=>{e.preventDefault();act({action:'post',days,text:text.trim(),audience}).then(ok=>{if(ok)setText('')})}}>
        <label>{t('Caption')}<textarea maxLength={240} value={text} onChange={e=>setText(e.target.value)}/></label>
        <label>{t('Audience')}<select value={audience} onChange={e=>setAudience(e.target.value)}><option value="followers">{t('Accepted followers')}</option>{state.profile.visibility==='public'&&<option value="public">{t('Opted-in members of this server')}</option>}</select></label>
        <Button disabled={busy} type="submit">{t('Confirm publish snapshot')}</Button>
      </form>
    </section>
    <section className="card"><h2>{t('Activity feed')}</h2><p>{t('Explicit snapshots only. Posts expire after 30 days; you may withdraw yours earlier.')}</p>
      {!state.feed.length&&<p>{t('No shared activity yet.')}</p>}
      {state.feed.map(p=><article className="vital-social-row" key={p.id}><h3>{p.author.name}</h3><p>{t('Training days: {0} of 7',p.days)} · {new Date(p.at).toLocaleString()}</p>{p.text&&<p>{p.text}</p>}{p.mine?<Button disabled={busy} onClick={()=>act({action:'withdrawPost',id:p.id})}>{t('Withdraw post')}</Button>:<Button disabled={busy} onClick={()=>act({action:'block',person:p.author.id})}>{t('Block author')}</Button>}</article>)}
    </section>
  </>
}
const Messages=({state,busy,act})=>{
  const [person,setPerson]=useState(''),[text,setText]=useState('')
  const contacts=mutual(state)
  const target=contacts.find(p=>p.id===person)
  return <section className="card"><h2>{t('Direct messages')}</h2><p>{t('Both people must follow each other. Plain text only, up to 500 characters. No external notifications; messages expire after 30 days.')}</p>
    <label>{t('Message contact')}<select value={person} onChange={e=>{setPerson(e.target.value);setText('')}}><option value="">{t('Choose mutual connection')}</option>{contacts.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    {target&&<><div role="log" aria-label={t('Conversation')} className="vital-social-thread">
      {state.messages.filter(m=>m.person.id===person).map(m=><article key={m.id} className="vital-social-row"><strong>{m.mine?t('You'):m.person.name}</strong> <small>{new Date(m.at).toLocaleString()}</small><p>{m.text}</p>{m.mine&&<Button disabled={busy} onClick={()=>act({action:'withdrawMessage',id:m.id})}>{t('Withdraw message')}</Button>}</article>)}
    </div><form onSubmit={e=>{e.preventDefault();act({action:'message',person,text:text.trim()}).then(ok=>{if(ok)setText('')})}}><label>{t('Message text')}<textarea maxLength={500} required value={text} onChange={e=>setText(e.target.value)}/></label><Button type="submit" disabled={busy||!text.trim()}>{t('Send private message')}</Button></form></>}
  </section>
}
function Group({g,state,busy,act,active,workouts}) {
  const live=useSyncExternalStore(subscribeLiveRoom,liveRoomState,liveRoomState),[liveError,setLiveError]=useState('')
  const progress=roomProgress(active),eligible=mutual(state).filter(p=>!g.members.some(m=>m.person.id===p.id))
  const call=(action,extra={})=>act({action,group:g.id,...extra})
  const score=g.kind==='challenge'?countTrainingDaysInWindow(workouts,g.start,g.through):0
  const ranking=g.members.filter(m=>m.score!=null).sort((a,b)=>b.score-a.score)
  return <article className="card" aria-label={g.title}><h3>{g.title}</h3><p>{g.kind==='room'?t('Group workout room'):t('Group challenge')} · {t('Host: {0}',g.host.name)}</p>
    <p>{t('Ends {0}',new Date(g.expires).toLocaleString())}</p>
    {!g.accepted?<><p>{t('Accepting shares your display name with group members. Progress or scores remain private unless you explicitly share them.')}</p><Button disabled={busy} onClick={()=>call('groupAccept')}>{t('Accept group invitation')}</Button>{' '}<Button disabled={busy} onClick={()=>call('groupLeave')}>{t('Decline invitation')}</Button></>:<>
      <ul>{g.members.map(m=><li key={m.person.id}>{m.own?t('You'):m.person.name} · {m.accepted?t('Joined'):t('Invited')}{m.progress&&<span> · {t('{0}/{1} set rows',m.progress.done,m.progress.total)}</span>}{m.cheer&&<span> · {cheers()[m.cheer]}</span>}{!m.own&&m.accepted&&<Button disabled={busy} onClick={()=>act({action:'block',person:m.person.id})}>{t('Block')}</Button>}{g.mine&&!m.own&&<Button disabled={busy} onClick={()=>call('groupRemove',{person:m.person.id})}>{t('Remove participant')}</Button>}</li>)}</ul>
      {g.mine&&<div><h4>{t('Invite mutual connections')}</h4>{eligible.map(p=><p key={p.id}>{p.name}{' '}<Button disabled={busy} onClick={()=>call('groupInvite',{person:p.id})}>{t('Invite {0}',p.name)}</Button></p>)}</div>}
      {g.kind==='room'?<>
        <p>{t('Manual sharing sends only current completed/total set rows and expires after five minutes.')}</p>
        <p>{t('Optional live sharing updates only these totals every 12 seconds while you train in the foreground. Pause, finish, go offline, close or background the app to stop. No weights, exercise names, health or profile details are sent.')}</p>
        {live?.group===g.id?<><p role="status">{t('Live set totals sharing is on for this room.')}</p><Button disabled={busy} onClick={async()=>{await stopLiveRoom(g.id);await call('groupClear')}}>{t('Stop live sharing')}</Button></>:<Button disabled={busy||!!live||!progress||isPaused(active)||!!active?.backfill} onClick={async()=>{setLiveError('');if(!await startLiveRoom(g.id))setLiveError(t('Could not enable live sharing. Check your connection and active workout.'))}}>{t('Enable live set totals for this workout')}</Button>}
        {liveError&&<p role="alert">{liveError}</p>}
        {live&&live.group!==g.id&&<p>{t('Stop sharing in the other room before enabling this one.')}</p>}
        {g.members.some(m=>m.own&&m.auto)&&live?.group!==g.id&&<Button disabled={busy} onClick={()=>{void stopLiveRoom(g.id);call('groupClear')}}>{t('Stop live sharing from another device')}</Button>}
        {progress?<Button disabled={busy} onClick={()=>{const fresh=roomProgress(useStore.getState().S.active);if(fresh&&fresh.done===progress.done&&fresh.total===progress.total){void stopLiveRoom(g.id);call('groupProgress',fresh)}}}>{t('Share {0}/{1} set rows',progress.done,progress.total)}</Button>:<p>{t('Start a workout to share set totals.')}</p>}
        <div role="group" aria-label={t('Encouragement')}>{Object.entries(cheers()).map(([cheer,label])=><Button key={cheer} disabled={busy} onClick={()=>call('groupCheer',{cheer})}>{label}</Button>)}</div>
      </>:<>
        <p>{t('Dates {0} – {1}, fixed UTC day labels. Goal: {2} distinct training days.',g.start,g.end,g.goal)}</p>
        <Button disabled={busy} onClick={()=>{const fresh=countTrainingDaysInWindow(useStore.getState().S.workouts,g.start,g.through);if(fresh===score)call('groupScore',{days:score})}}>{t('Confirm share {0} training days',score)}</Button>
        <h4>{t('Private leaderboard')}</h4>{ranking.length?<ul>{ranking.map(m=><li key={m.person.id}>#{1+ranking.filter(x=>x.score>m.score).length} · {m.own?t('You'):m.person.name}: {m.score}{m.badge&&<> · {t('Goal reached badge')}</>}</li>)}</ul>:<p>{t('No shared scores yet.')}</p>}
        <p>{t('Rankings use explicit self-reported counts. Equal scores share the same standing. Badges appear when the shared goal is reached; they expire with this challenge.')}</p>
      </>}
      <p><Button disabled={busy} onClick={()=>{void stopLiveRoom(g.id);call('groupClear')}}>{t('Withdraw my shared updates')}</Button>{' '}<Button disabled={busy} onClick={()=>{void stopLiveRoom(g.id);call(g.mine?'groupEnd':'groupLeave')}}>{g.mine?t('End group'):t('Leave group')}</Button></p>
    </>}
  </article>
}
const Groups=({state,busy,act,active,workouts,kind})=>{
  const [title,setTitle]=useState(''),[days,setDays]=useState(7),[goal,setGoal]=useState(3)
  const challenge=kind==='challenge'
  return <>
    <section className="card"><h2>{challenge?t('Create a configurable challenge'):t('Create a group workout room')}</h2><p>{t('Up to 12 members, invitation-only. Invite mutual connections once created. Rooms last two hours.')}</p>
      <form onSubmit={e=>{e.preventDefault();act({action:'groupCreate',kind,title:title.trim(),...(challenge?{days,goal}:{})}).then(ok=>{if(ok)setTitle('')})}}><label>{t('Group title')}<input value={title} maxLength={60} required onChange={e=>setTitle(e.target.value)}/></label>
      {challenge&&<><label>{t('Duration in calendar days')}<input type="number" min="3" max="30" value={days} onChange={e=>setDays(+e.target.value)}/></label><label>{t('Training-days goal')}<input type="number" min="1" max={days} value={goal} onChange={e=>setGoal(+e.target.value)}/></label></>}
      <Button disabled={busy||!title.trim()||challenge&&!(Number.isInteger(days)&&days>=3&&days<=30&&Number.isInteger(goal)&&goal>=1&&goal<=days)} type="submit">{challenge?t('Create challenge'):t('Create room')}</Button></form>
    </section>
    {state.groups.filter(g=>g.kind===kind).map(g=><Group key={g.id} {...{g,state,busy,act,active,workouts}}/>)}
  </>
}
const Profile=({state,busy,act})=>{
  const [visibility,setVisibility]=useState(state.profile.visibility),[bio,setBio]=useState(state.profile.bio),[confirm,setConfirm]=useState(false)
  return <section className="card"><h2>{t('Your social profile')}</h2><p>{state.profile.name}</p>
    <label>{t('Visibility')}<select value={visibility} onChange={e=>setVisibility(e.target.value)}><option value="private">{t('Private – approved followers only')}</option><option value="public">{t('Public – discoverable on this server')}</option></select></label>
    <label>{t('Profile bio')}<textarea value={bio} maxLength={240} onChange={e=>setBio(e.target.value)}/></label>
    <p>{t('Switching to private removes public posts and followers you did not individually accept. Mutual connections and group access are rechecked.')}</p>
    <Button disabled={busy} onClick={()=>act({action:'profile',visibility,bio:bio.trim()})}>{t('Save profile visibility')}</Button>
    {confirm?<><p>{t('This removes all social posts, messages, follows and group access. Blocks remain to prevent evasion. Your private workout history stays.')}</p><Button disabled={busy} onClick={()=>act({action:'disable'})}>{t('Confirm leave social community')}</Button><Button disabled={busy} onClick={()=>setConfirm(false)}>{t('Cancel')}</Button></>:<Button disabled={busy} onClick={()=>setConfirm(true)}>{t('Leave social community')}</Button>}
  </section>
}
function Social({uid,base}){
  const [state,setState]=useState(null),[error,setError]=useState(''),[tab,setTab]=useState('feed'),[busy,setBusy]=useState(false)
  const active=useStore(s=>s.S.active),workouts=useStore(s=>s.S.workouts),showLibrary=useStore(s=>!!s.config?.shared&&isOn(s.S,'community'))
  const writing=useRef(false),gen=useRef(0)
  const current=()=>useStore.getState().user?.id===uid&&(remoteAuth()?.base||'')===base&&useStore.getState().config?.vital_social===true&&!useStore.getState().tourSandbox
  const get=()=>api('/api/vital/social',{headers:{'X-OpenGym-Account':uid}})
  useEffect(()=>{
    let live=true,pending=false
    const refresh=async()=>{if(!current()||pending||writing.current)return;pending=true;const id=gen.current
      try{const next=await get();if(live&&current()&&gen.current===id&&!writing.current){setState(next);setError('')}}
      catch(e){if(live&&current()&&gen.current===id){setState(null);setError(e.message)}}
      finally{pending=false}
    }
    refresh();const timer=setInterval(()=>{if(document.visibilityState!=='hidden')refresh()},5000)
    const visible=()=>{if(document.visibilityState==='visible')refresh()};document.addEventListener('visibilitychange',visible)
    return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',visible)}
  },[uid,base])
  const act=async payload=>{
    if(!current()||writing.current)return false
    writing.current=true;gen.current++;setBusy(true);setError('')
    try{const next=await api('/api/vital/social',{method:'POST',headers:{'X-OpenGym-Account':uid},body:JSON.stringify(payload)})
      if(current())setState(next);return true
    }catch(e){if(current()){setError(e.message);try{const next=await get();if(current())setState(next)}catch{if(current())setState(null)}}return false}
    finally{writing.current=false;setBusy(false)}
  }
  useEffect(()=>{const x=liveRoomState();if(x&&state&&!state.groups?.some(g=>g.id===x.group&&g.accepted))void stopLiveRoom(x.group)},[state])
  if(!state)return <p role={error?'alert':'status'}>{error||t('Loading social community…')}</p>
  return <>{error&&<p role="alert">{error}</p>}{!state.profile?<section className="card"><h2>{t('Opt in to social features')}</h2><p>{t('Default private. Nothing from your training history is automatically shared. Create a private profile before using following, group rooms, messages or challenges.')}</p><Button disabled={busy} onClick={()=>act({action:'profile',visibility:'private',bio:''})}>{t('Create private social profile')}</Button></section>:<>
    <nav className="vital-social-tabs" aria-label={t('Social sections')}>{[['feed',t('Feed')],['people',t('People')],['messages',t('Messages')],['room',t('Live rooms')],['challenge',t('Challenges')],['profile',t('Profile')]].map(([key,label])=><button key={key} type="button" className={'chip'+(tab===key?' on':'')} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}</nav>
    {tab==='feed'?<Feed {...{state,busy,act,workouts}}/>:tab==='people'?<People {...{state,busy,act}}/>:tab==='messages'?<Messages {...{state,busy,act}}/>:tab==='profile'?<Profile {...{state,busy,act}}/>:<Groups key={tab} {...{state,busy,act,active,workouts}} kind={tab}/>}
    <section className="card"><h2>{t('Free programme marketplace')}</h2><p>{t('Browse and copy server members’ explicitly published routines and multi-week programmes. Publishing uses the existing consent and moderation workflow. No price, subscriptions or payment.')}</p>{showLibrary?<Link className="btn tinted" to="/community">{t('Open community programme catalogue')}</Link>:<p>{t('The server owner must enable LIBRARY and the Community module to use the free catalogue.')}</p>}</section>
  </>}</>
}
export default function VitalSocial(){
  const uid=useStore(s=>!s.user?.guest&&s.user?.id),enabled=useStore(s=>s.config?.vital_social===true&&!s.tourSandbox),base=remoteAuth()?.base||''
  return <div className="narrow vital-social"><header className="hdr"><div><h1>{t('Social community')}</h1><p>{t('Your private server, your consent.')}</p></div><Link className="btn ghost" to="/you">{t('Back to You')}</Link></header>{uid&&enabled?<Social key={JSON.stringify([uid,base])} {...{uid,base}}/>:<section className="card"><p>{t('Sign in to a compatible self-hosted VITAL server with social features enabled. These features are not available offline or on the static website.')}</p><Link className="btn ghost" to="/settings/account">{t('Account settings')}</Link></section>}</div>
}
