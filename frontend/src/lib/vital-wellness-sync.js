// Full, explicit owner/server-scoped opt-in. Last common copies are retained locally.
import { readJournal, saveDay, removeDay, validateDay } from './vital-wellness.js'
const scope = (owner,base) => 'vital.wellness.sync.v2:' + JSON.stringify([base,owner])
const date = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s+'T00:00:00Z')) && new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s
const fields=['sleep_minutes','energy','mood','water','note','supplements','foods']
const canonical = x => { if(x==null)return null; const v=validateDay(x); return Object.fromEntries(['day',...fields].map(k=>[k,v[k]])) }
const eq = (a,b) => JSON.stringify(a)===JSON.stringify(b)
const empty = () => ({enabled:false,base:{},conflicts:[],status:'off'})
export const WELLNESS_SYNC_REQUEST = 'vital-wellness-sync-request'
export const WELLNESS_SYNC_CHANGED = 'vital-wellness-sync-changed'
export function getJournalSync(owner,base,storage=localStorage) {
  try {
    const v=JSON.parse(storage.getItem(scope(owner,base))||'null')
    if(v?.enabled===true||v?.enabled===false) return {...empty(),...v}
  } catch {}
  return empty()
}
function put(owner,base,value,storage){storage.setItem(scope(owner,base),JSON.stringify(value))}
export function setJournalSync(owner,base,enabled,storage=localStorage) {
  const previous=getJournalSync(owner,base,storage)
  // A later opt-in starts with a new common ancestor (never upload a stale deletion).
  put(owner,base,enabled?{...empty(),enabled:true,status:'queued'}:{...previous,enabled:false,status:'off'},storage)
  if(typeof window!=='undefined')window.dispatchEvent(new Event(WELLNESS_SYNC_REQUEST))
}
export function clearJournalSync(owner,storage=localStorage) {
  for(let n=storage.length-1;n>=0;n--){
    const key=storage.key(n); if(!key?.startsWith('vital.wellness.sync.v2:'))continue
    try {if(JSON.parse(key.slice('vital.wellness.sync.v2:'.length))[1]===owner) storage.removeItem(key)} catch {}
  }
}
// Keep same-field conflicts intact. Different fields merge, including full nutrition arrays
// when only one side edited them. Deletion+edit is a conflict, not a silent resurrection.
export function mergeJournalDay(common,local,remote) {
  if(eq(local,remote))return {entry:local}
  if(eq(local,common))return {entry:remote}
  if(eq(remote,common))return {entry:local}
  if(!common||!local||!remote)return {conflict:true}
  const out={day:local.day}
  for(const key of fields){
    if(eq(local[key],remote[key]))out[key]=local[key]
    else if(eq(local[key],common[key]))out[key]=remote[key]
    else if(eq(remote[key],common[key]))out[key]=local[key]
    else return {conflict:true}
  }
  return {entry:out}
}
const ver = v => Number.isSafeInteger(v)&&v>=0
const canWebLock=()=>typeof navigator!=='undefined'&&!!navigator.locks?.request
const locks=new Set()
export async function syncJournal({request,owner,base,allowed,storage=localStorage,busyDate=()=>false,limit=90}) {
  const lock=scope(owner,base)
  const run=async()=>{
    if(locks.has(lock))return {status:'busy'}
    locks.add(lock)
    try{return await pass({request,owner,base,allowed,storage,busyDate,limit})}
    finally{locks.delete(lock)}
  }
  return canWebLock()?navigator.locks.request(lock,{ifAvailable:true},l=>l?run():{status:'busy'}):run()
}
async function pass({request,owner,base,allowed,storage,busyDate,limit}){
  let meta=getJournalSync(owner,base,storage)
  const active=()=>allowed()&&getJournalSync(owner,base,storage).enabled
  if(!active()) return {status:'off'}
  const h={'x-opengym-account':owner}
  const emit=change=>{if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(WELLNESS_SYNC_CHANGED,{detail:{owner,base,change}}))}
  let changed=0,work=0,pending=false
  const finish=(status,conflicts=meta.conflicts)=>{
    if(active()){meta={...meta,status,conflicts};put(owner,base,meta,storage);emit(null)}
    return {status,changed,conflicts}
  }
  try{
    meta={...meta,status:'syncing'};put(owner,base,meta,storage);emit(null)
    const index=await request('/api/vital/wellness-index',{headers:h})
    if(!active())return {status:'off'}
    if(!Array.isArray(index?.days)||index.days.length>3660||index.days.some(x=>!date(x?.day)||!ver(x?.rev)||!x.rev))throw Error('Invalid journal index')
    const remoteRev=Object.fromEntries(index.days.map(x=>[x.day,x.rev]))
    if(Object.keys(remoteRev).length!==index.days.length)throw Error('Duplicate journal date')
    const initial=readJournal(owner,storage)
    const days=[...new Set([...Object.keys(initial),...Object.keys(remoteRev),...Object.keys(meta.base)])].filter(date).sort()
    const conflicts=new Set(meta.conflicts)
    for(const day of days){
      if(!active())return {status:'off'}
      if(busyDate(day)){pending=true;continue}
      const common=meta.base[day]
      const local=canonical(readJournal(owner,storage)[day])
      const lr=remoteRev[day]||0
      if(common&&eq(local,common.entry)&&common.rev===lr){conflicts.delete(day);continue}
      if(work>=limit){pending=true;continue} work++
      const path='/api/vital/wellness-day?date='+encodeURIComponent(day)
      let remote={rev:0,entry:null}
      if(lr||common?.rev)remote=await request(path,{headers:h})
      if(!active())return {status:'off'}
      if(!ver(remote?.rev)||remote.entry!==null&&remote.entry?.day!==day)throw Error('Invalid journal response')
      const currentRemote=canonical(remote.entry)
      // User saved again during a request: defer instead of overwriting the newer value.
      if(busyDate(day)||!eq(canonical(readJournal(owner,storage)[day]),local)){pending=true;continue}
      // Server revisions decreasing means backup restore/reset; never erase a local entry.
      if(common&&remote.rev<common.rev){conflicts.add(day);continue}
      if(!common&&remote.rev>0&&currentRemote===null&&local!==null){conflicts.add(day);continue}
      const result=mergeJournalDay(common?.entry??null,local,currentRemote)
      if(result.conflict){conflicts.add(day);continue}
      let confirmed=remote
      if(!eq(result.entry,currentRemote)){
        try{confirmed=await request(path,{method:'PUT',headers:h,body:JSON.stringify({rev:remote.rev,entry:result.entry})})}
        catch(e){if(e.status===409){conflicts.add(day);continue}throw e}
        if(!active())return {status:'off'}
        if(!ver(confirmed?.rev)||confirmed.rev<=remote.rev||!eq(canonical(confirmed.entry),result.entry))throw Error('Unconfirmed journal write')
      }
      // A newer local save while PUT was outstanding is still owed; record only the
      // confirmed common remote copy, never replace that new local value.
      if(busyDate(day)||!eq(canonical(readJournal(owner,storage)[day]),local)){pending=true;continue}
      if(!eq(local,result.entry)){
        if(result.entry===null)removeDay(owner,day,storage)
        else saveDay(owner,result.entry,storage)
        changed++;emit(day)
      }
      meta.base[day]={rev:confirmed.rev,entry:canonical(confirmed.entry)}
      conflicts.delete(day)
      meta.conflicts=[...conflicts];put(owner,base,meta,storage)
    }
    return finish(conflicts.size?'conflict':pending?'queued':'synced',[...conflicts])
  }catch(e){return finish('offline')}
}
