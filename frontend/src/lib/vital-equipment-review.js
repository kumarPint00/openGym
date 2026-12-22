import { EXIDX, isAssisted } from './exercises.ts'
import { activeProfile, exAvailable } from './equipment.js'
import { suggestedSubstitutes, SUBSTITUTE_FAMILIES } from './exercise-substitutes.js'
import { modeOf, pickedExerciseConfig } from './history.ts'
import { freeSwapConfig } from './swap-plan.ts'

// Conservative reviewed-only alternatives. A missing movement, a different training mode or
// an assisted-vs-unassisted change is never automatically suggested as equivalent.
export function equipmentAlternatives(S, slot) {
  const ex=EXIDX[slot?.id]
  if (!activeProfile(S) || !ex || exAvailable(S,ex)) return []
  const mode=modeOf(slot)
  const family=Object.values(SUBSTITUTE_FAMILIES).find(ids=>ids.includes(ex.id)) || []
  const available=family.map(id=>EXIDX[id]).filter(e=>e && exAvailable(S,e) && isAssisted(e)===isAssisted(ex) && modeOf({...pickedExerciseConfig(e.id),id:e.id})===mode)
  return suggestedSubstitutes(available,ex)
}
export function reviewedReplacement(S, slot, id) {
  if (!equipmentAlternatives(S,slot).some(e=>e.id===id)) return null
  // Do not carry a different exercise's load, training max, progression overrides or backup
  // config. Group membership stays with the slot; movement-specific notes do not.
  const cfg=freeSwapConfig(slot,id,S)
  const grouping=Object.fromEntries(['sg','sgName','sgRest','sgGap','sgCircuit'].filter(k=>slot[k]!=null).map(k=>[k,slot[k]]))
  return {id,...cfg,...grouping}
}
