import { useEffect } from 'react'
import { useStore } from '../store/useStore.js'
import { api,appBase,remoteAuth } from './api.js'
import { getJournalSync,syncJournal,WELLNESS_SYNC_REQUEST } from './vital-wellness-sync.js'
export const wellnessSyncBase=()=>remoteAuth()?.base||appBase()
const drafts=new Map()
export function protectWellnessDraft(owner,day,dirty){
  if(dirty)drafts.set(owner,day)
  else if(drafts.get(owner)===day)drafts.delete(owner)
}
// Foreground polling plus online/autosave triggers; durable common copies derive pending edits
// from local storage even after a crash. No work when the preference is off.
export function useVitalWellnessSync(){
  const owner=useStore(s=>s.user?.id)
  const enabled=useStore(s=>s.config?.vital_wellness_sync===true)
  useEffect(()=>{
    if(!owner||!enabled)return
    let live=true
    const run=()=>{
      const base=wellnessSyncBase()
      const allowed=()=>live&&useStore.getState().user?.id===owner&&useStore.getState().config?.vital_wellness_sync===true&&wellnessSyncBase()===base
      if(document.hidden||!allowed()||!getJournalSync(owner,base).enabled)return
      syncJournal({request:api,owner,base,allowed,busyDate:day=>drafts.get(owner)===day}).catch(()=>{})
    }
    const events=[WELLNESS_SYNC_REQUEST,'online','storage','focus']
    events.forEach(e=>window.addEventListener(e,run))
    document.addEventListener('visibilitychange',run)
    const timer=setInterval(run,30000);run()
    return()=>{live=false;clearInterval(timer);events.forEach(e=>window.removeEventListener(e,run));document.removeEventListener('visibilitychange',run)}
  },[owner,enabled])
}
