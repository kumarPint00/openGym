import { EXIDX, CATALOGUE, isAssisted, isCustomEx } from './exercises.ts'
import { activeProfile, exAvailable } from './equipment.js'
import { suggestedSubstitutes, SUBSTITUTE_FAMILIES } from './exercise-substitutes.js'
import { modeOf, pickedExerciseConfig } from './history.ts'
import { sourceClassification, UNKNOWN } from './vital-catalogue-filters.js'
import { freeSwapConfig } from './swap-plan.ts'

// Conservative reviewed-only alternatives. A missing movement, a different training mode or
// an assisted-vs-unassisted change is never automatically suggested as equivalent.
export function equipmentAlternatives(S, slot) {
  const ex=EXIDX[slot?.id]
  if (!activeProfile(S) || !ex || exAvailable(S,ex)) return []
  const mode=modeOf(slot)
  const family=Object.values(SUBSTITUTE_FAMILIES).find(ids=>ids.includes(ex.id)) || []
  const available=family.map(id=>EXIDX[id]).filter(e=>e && exAvailable(S,e) && isAssisted(e)===isAssisted(ex) && modeOf({...pickedExerciseConfig(e.id),id:e.id})===mode)
  const reviewed=suggestedSubstitutes(available,ex)
  if(reviewed.length || isCustomEx(ex))return reviewed
  // Fallback only for an identical movement phrase after removing named implement.
  // Never strip modifiers such as single leg, decline, assisted, stance, range or grip.
  const phrase=implementPhrase(ex), classification=sourceClassification(ex)
  if(!phrase||classification.mechanics===UNKNOWN||classification.mechanics==='not-applicable'||!['strength','calisthenics'].includes(ex.cat))return []
  return (byPhrase.get(phrase)||[]).filter(e=>e.id!==ex.id&&e.eq!==ex.eq&&e.tg===ex.tg&&e.cat===ex.cat&&isAssisted(e)===isAssisted(ex)&&exAvailable(S,e)&&sourceClassification(e).mechanics===classification.mechanics&&modeOf({...pickedExerciseConfig(e.id),id:e.id})===mode).slice(0,3)
}
export function reviewedReplacement(S, slot, id) {
  if (!equipmentAlternatives(S,slot).some(e=>e.id===id)) return null
  // Do not carry a different exercise's load, training max, progression overrides or backup
  // config. Group membership stays with the slot; movement-specific notes do not.
  const cfg=freeSwapConfig(slot,id,S)
  const grouping=Object.fromEntries(['sg','sgName','sgRest','sgGap','sgCircuit'].filter(k=>slot[k]!=null).map(k=>[k,slot[k]]))
  return {id,...cfg,...grouping}
}

const implementPhrase=ex=> {
 const n=ex.n.toLowerCase(), match=n.match(/^(?:barbell|dumbbell|kettlebell|cable|band|resistance band|weighted plate)\s+(.+)$/)
 return match && /^[a-z][a-z -]+$/.test(match[1]) ? match[1] : ''
}
const byPhrase=new Map()
for(const e of CATALOGUE){const p=implementPhrase(e);if(p){if(!byPhrase.has(p))byPhrase.set(p,[]);byPhrase.get(p).push(e)}}
// One opt-in preview for every saved routine, including programme routines. Keep slot
// snapshots, revalidate equipment and choices at commit, and reject stale or partial writes.
export function equipmentPlan(S){
 if(!activeProfile(S))return {swaps:[],unresolved:[]}
 const swaps=[],unresolved=[]
 for(const r of S.routines||[]) for(const [index,slot] of (r.ex||[]).entries()){
  const ex=EXIDX[slot.id];if(!ex||exAvailable(S,ex))continue
  const target=equipmentAlternatives(S,slot)[0]
  const row={routineId:r.id,routineName:r.name,index,before:structuredClone(slot)}
  const after=target&&reviewedReplacement(S,slot,target.id)
  if(after)swaps.push({...row,after});else unresolved.push(row)
 }
 return {swaps,unresolved}
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export function applyEquipmentPlan(S,swaps,undo=false){
 if(!swaps.length||new Set(swaps.map(r=>`${r.routineId}:${r.index}`)).size!==swaps.length)return false
 const pending=[]
 for(const row of swaps){
  const routine=(S.routines||[]).find(r=>r.id===row.routineId), slot=routine?.ex[row.index]
  if(!slot||!same(slot,undo?row.after:row.before))return false
  const replacement=undo?row.before:reviewedReplacement(S,slot,row.after.id)
  if(!replacement||!same(replacement,undo?row.before:row.after))return false
  pending.push({routine,index:row.index,replacement})
 }
 pending.forEach(({routine,index,replacement})=>{routine.ex[index]=JSON.parse(JSON.stringify(replacement))})
 return true
}
