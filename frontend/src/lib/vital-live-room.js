// Ephemeral, per-device consent. Never persisted or silently resumed. Module subscription spans
// Workout/Community navigation; only an explicit switch in the accepted room starts the lease.
import { api, remoteAuth } from './api.js'
import { useStore } from '../store/useStore.js'
import { roomProgress } from './vital-accountability.js'
import { MOBILE } from './mobile.js'
import { isPaused } from './workout-pause.js'

let state=null, timer=null, unsubscribe=null, nativeListener=null, last=0, pending=false
const listeners=new Set()
export const subscribeLiveRoom=fn=>{listeners.add(fn);return()=>listeners.delete(fn)}
export const liveRoomState=()=>state
const publish=x=>{state=x;listeners.forEach(fn=>fn())}
const account=()=>{const s=useStore.getState();return s.user?.id&&!s.user.guest&&s.config?.vital_social===true&&!s.tourSandbox?{uid:s.user.id,base:remoteAuth()?.base||''}:null}
const sameAccount=x=>{const a=account();return !!a&&a.uid===x.uid&&a.base===x.base}
const liveSession=()=>{const a=useStore.getState().S.active;return a&&!isPaused(a)&&!a.backfill&&Number.isFinite(a.start)&&a.start>0&&roomProgress(a)?a:null}
const foreground=()=>document.visibilityState==='visible'
const send=(x,action,extra={})=>api('/api/vital/social',{method:'POST',headers:{'X-OpenGym-Account':x.uid},body:JSON.stringify({action,group:x.group,lease:x.lease,...extra}),timeout:8000})
function clearWatch(){if(nativeListener){void nativeListener.remove().catch(()=>{});nativeListener=null;}if(timer)clearInterval(timer);timer=null;unsubscribe?.();unsubscribe=null;document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',visibility);window.removeEventListener('offline',visibility)}
function visibility(){if(state)void stopLiveRoom()}
export async function stopLiveRoom(group){
 const x=state;if(!x||(group&&x.group!==group))return false
 // Clear before sending, so another store change/background event cannot publish this lease.
 clearWatch();publish(null)
 // If there is an update in flight the stop can race; server checks the exact lease so a late
 // refresh won't re-create consent. A network failure leaves at most 35 seconds of stale totals.
 if(sameAccount(x))try{await send(x,'groupAutoStop')}catch{}
 return true
}
async function tick(){
 const x=state;if(!x||x.starting)return
 const a=liveSession()
 if(!sameAccount(x)||!foreground()||!navigator.onLine||!a||a.start!==x.start){void stopLiveRoom(x.group);return}
 if(pending||Date.now()-last<12_000)return
 pending=true;last=Date.now()
 try{await send(x,'groupAutoProgress',roomProgress(a))}
 catch{if(state===x)await stopLiveRoom(x.group)}
 finally{pending=false}
}
export async function startLiveRoom(group){
 if(state||pending||!foreground()||!navigator.onLine)return false
 const a=liveSession(),who=account();if(!a||!who)return false
 const x={...who,group,lease:crypto.randomUUID().replace(/-/g,''),start:a.start,starting:true}
 publish(x);pending=true
 try{
   await send(x,'groupAutoStart',roomProgress(a))
   if(state!==x||!sameAccount(x)||!foreground()||liveSession()?.start!==x.start){
     // Consent may have been canceled while POST was pending. Stop the returned lease as well.
     if(sameAccount(x))try{await send(x,'groupAutoStop')}catch{}
     if(state===x)publish(null);return false
   }
   last=Date.now();publish({...x,starting:false})
   timer=setInterval(tick,1000)
   unsubscribe=useStore.subscribe(()=>{void tick()})
   document.addEventListener('visibilitychange',visibility)
   window.addEventListener('pagehide',visibility);window.addEventListener('offline',visibility)
   if(MOBILE)import('@capacitor/app').then(({App})=>App.addListener('appStateChange',({isActive})=>{if(!isActive&&state?.lease===x.lease)void stopLiveRoom(x.group)})).then(handle=>{if(state?.lease===x.lease)nativeListener=handle;else void handle.remove()}).catch(()=>{if(state?.lease===x.lease)void stopLiveRoom(x.group)})
   return true
 }catch{if(state===x)publish(null);return false}
 finally{pending=false}
}
