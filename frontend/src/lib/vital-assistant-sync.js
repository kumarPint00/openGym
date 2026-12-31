// Local-only VITAL profile -> independent, consented Supabase mirror. Never pulls into training state.
import { createClient } from '@supabase/supabase-js'
import { offlineBuild } from './build-caps.js'
import { DEMO } from './demo.js'
import { nativePlatform } from './mobile.js'
import { secureGet, secureSet, secureRemove } from './coach-secrets.js'
import { EXIDX, canonicalExId } from './exercises.ts'
import { loadHealth, onHealthChange } from './health-sync.js'
import { fitnessSnapshot } from './vital-fitness-snapshot.js'

const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const PREF = 'vital.assistant.mirror.v1'
const storage = () => globalThis.localStorage
export const assistantConfigured = () => !DEMO && !offlineBuild() && URL?.startsWith('https://') && KEY?.startsWith('sb_publishable_')
let client, clientPromise, store, session, prefs, timer, active = false, working = false, rerun = false, last = '', generation = 0
let status = 'Off'
const listeners = new Set()
const tell = msg => { status = msg; listeners.forEach(fn=>fn()) }
const readPrefs = () => { try { const p=JSON.parse(storage().getItem(PREF)); return p && typeof p.uid==='string' && /^[0-9a-f-]{36}$/.test(p.device) ? p : null } catch { return null } }
function savePrefs(p) { if (p) storage().setItem(PREF,JSON.stringify(p)); else storage().removeItem(PREF); prefs=p }
export const assistantStatus = () => ({status, session:session?.user?.email || null, enabled:!!(prefs?.enabled && prefs.uid===session?.user?.id), health:prefs?.health===true, configured:!!assistantConfigured()})
export function onAssistantChange(fn) {listeners.add(fn);return()=>listeners.delete(fn)}
async function getClient() {
  if (!assistantConfigured()) throw new Error('Cloud mirror is not configured for this build.')
  if (client) return client
  return clientPromise ||= (async()=>{
    const native = !!(await nativePlatform())
    // No web LocalStorage tokens; native uses the existing Keychain/Keystore helper.
    const secure = {getItem:k=>secureGet(k),setItem:(k,v)=>secureSet(k,v),removeItem:k=>secureRemove(k)}
    client=createClient(URL,KEY,{auth:{storageKey:'vital-assistant-auth',persistSession:native,autoRefreshToken:true,detectSessionInUrl:false,...(native?{storage:secure}:{})}})
    const {data,error}=await client.auth.getSession()
    if(error) throw error
    session=data.session
    client.auth.onAuthStateChange((_event,next)=>{
      const changed=session?.user?.id!==next?.user?.id
      session=next
      if(changed){generation++;last=''}
      tell(session?'Signed in. Mirror is opt-in.':'Signed out')
      schedule()
    })
    return client
  })().catch(e=>{clientPromise=null;client=null;throw e})
}
const valid = (gen=generation) => active && generation===gen && prefs?.enabled===true && !!session?.user?.id && session.user.id===prefs.uid
  && store?.getState().ready && !store.getState().user && !document.hidden && assistantConfigured()
function schedule(delay=800) {
  clearTimeout(timer)
  if (!valid()) return
  timer=setTimeout(()=>void flush(),delay)
}
async function flush() {
  if (!valid()) return
  if(working){rerun=true;return}
  const gen=generation, user=session.user.id, device=prefs.device, includeHealth=prefs.health===true
  working=true
  try {
    const health=includeHealth?await loadHealth():null
    if(!valid(gen))return
    const S=store.getState().S
    const catalogue=Object.create(null)
    for(const w of S.workouts||[]) for(const e of w.entries||[]) {
      const ex=EXIDX[e.id]||EXIDX[canonicalExId(e.id)]
      if(ex)catalogue[e.id]=ex
    }
    const payload=fitnessSnapshot(S,catalogue,health,{health:includeHealth})
    const serialized=JSON.stringify(payload)
    if(serialized===last){tell('Synced');return}
    if(new TextEncoder().encode(serialized).length>1400000){tell('Snapshot too large; previous copy unchanged');return}
    const db=await getClient()
    if(!valid(gen))return
    const {error}=await db.from('vital_assistant_snapshots').upsert({user_id:user,device_id:device,payload,updated_at:new Date().toISOString()},{onConflict:'user_id,device_id'})
    if(error)throw error
    if(valid(gen)){last=serialized;tell('Synced')}
  }catch{if(valid(gen))tell('Sync unavailable. Will retry while open.')}
  finally{working=false;if(rerun){rerun=false;schedule(0)}}
}
export function startAssistantSync(useStore) {
  if(!assistantConfigured())return()=>{}
  store=useStore; active=true; prefs=readPrefs()
  const unsubscribe=store.subscribe((next,prev)=>{
    if(next.user?.id!==prev.user?.id){generation++;last=''}
    if(next.S!==prev.S||next.user!==prev.user||next.ready!==prev.ready)schedule()
  })
  const offHealth=onHealthChange(()=>schedule())
  const onResume=()=>{if(!document.hidden)schedule(0)}
  document.addEventListener('visibilitychange',onResume); window.addEventListener('online',onResume)
  const interval=setInterval(onResume,60000)
  // Only restore the account automatically where previously opted in.
  if(prefs?.enabled)getClient().then(()=>schedule(0)).catch(()=>tell('Cloud sign-in unavailable'))
  return()=>{active=false;generation++;clearTimeout(timer);clearInterval(interval);unsubscribe();offHealth();document.removeEventListener('visibilitychange',onResume);window.removeEventListener('online',onResume)}
}
export async function assistantSignIn(email,password) {
  const db=await getClient()
  const {data,error}=await db.auth.signInWithPassword({email:email.trim(),password})
  if(error)throw new Error('Sign-in failed. Check your VITAL cloud account.')
  session=data.session
  tell('Signed in. No upload until enabled.')
}
export function enableAssistant(health) {
  if(!session?.user?.id||store?.getState().user||!store?.getState().ready)throw new Error('Use a signed-in cloud account and the local VITAL profile.')
  const uid=session.user.id
  if(prefs && prefs.uid!==uid)throw new Error('A mirror from another account exists on this device. Sign in to that account and delete its mirror first.')
  const device=prefs?.uid===uid?prefs.device:crypto.randomUUID()
  // Changing scope is explicit; an existing token must be revoked before scope changes.
  if(prefs?.uid===uid && (!prefs.enabled || prefs.health!==!!health))throw new Error('Disconnect and delete the old mirror before changing health permissions.')
  savePrefs({uid,device,enabled:true,health:!!health})
  generation++;last='';tell('Enabled. Waiting to sync.');schedule(0)
}
export async function disconnectAssistant() {
  if(!session?.user?.id||prefs?.uid!==session.user.id)throw new Error('Sign in to the mirror account to delete its data.')
  const uid=session.user.id,device=prefs.device
  savePrefs({...prefs,enabled:false})
  generation++;last='';clearTimeout(timer);tell('Paused. Deleting copy…')
  // Wait for a previously dispatched upload, then delete its row (and all token hashes via FK).
  while(working)await new Promise(resolve=>setTimeout(resolve,100))
  const db=await getClient()
  const {error}=await db.from('vital_assistant_snapshots').delete().eq('user_id',uid).eq('device_id',device)
  if(error){tell('Paused; cloud deletion failed. Retry disconnect.');throw new Error('Cloud deletion failed. Retry while online.')}
  savePrefs(null);tell('Disconnected. Cloud copy and read tokens deleted.')
}
export async function assistantSignOut() {
  if(prefs?.enabled && prefs.uid===session?.user?.id)throw new Error('Disconnect and delete the mirror before signing out.')
  if(prefs?.uid===session?.user?.id)throw new Error('Retry cloud deletion before signing out.')
  const db=await getClient();const {error}=await db.auth.signOut({scope:'local'});if(error)throw error
  session=null;generation++;tell('Signed out')
}
export async function issueAssistantToken() {
  if(!valid())throw new Error('Enable and sync a local profile first.')
  const uid=session.user.id,device=prefs.device,gen=generation
  const token='vfr_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))
  const token_hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
  const db=await getClient()
  if(!valid(gen))throw new Error('Mirror changed; try again.')
  // A new token replaces prior device tokens. The FK prevents issuing before first upload.
  const {error:remove}=await db.from('vital_assistant_keys').delete().eq('user_id',uid).eq('device_id',device)
  if(remove)throw remove
  if(!valid(gen))throw new Error('Mirror changed; try again.')
  const {error}=await db.from('vital_assistant_keys').insert({user_id:uid,device_id:device,token_hash,expires_at:new Date(Date.now()+30*86400000).toISOString()})
  if(error)throw new Error('Could not issue token. Sync first.')
  if(!valid(gen))throw new Error('Mirror changed; disconnect to revoke token.')
  return token
}
export async function revokeAssistantTokens() {
  if(!session?.user?.id||prefs?.uid!==session.user.id)throw new Error('Sign in to the mirror account first.')
  const db=await getClient()
  const {error}=await db.from('vital_assistant_keys').delete().eq('user_id',session.user.id).eq('device_id',prefs.device)
  if(error)throw error
  tell('Reader tokens revoked')
}
export const assistantEndpoint = () => URL?.replace(/\/$/,'')+'/functions/v1/vital-fitness-read'
