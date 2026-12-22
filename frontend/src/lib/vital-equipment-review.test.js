import { expect,it } from 'vitest'
import { equipmentAlternatives,reviewedReplacement,equipmentPlan,applyEquipmentPlan } from './vital-equipment-review.js'
import { EXIDX } from './exercises.ts'
import { exAvailable, ACC_V } from './equipment.js'
const state={equipFilterOn:true,activeEquipId:'home',equipProfiles:[{id:'home',name:'Home',equipment:['dumbbell'],accV:ACC_V}],workouts:[]}
const slot={id:'0025',sets:3,reps:8,weight:80,restSec:120,trainingMax:110,sg:'pair'}
it('only suggests matching reviewed, available alternatives and never carries the previous load',()=>{
  const before=structuredClone(slot)
  const candidates=equipmentAlternatives(state,slot)
  expect(candidates.map(ex=>ex.id)).toEqual(['0662'])
  expect(candidates.every(ex=>exAvailable(state,ex))).toBe(true)
  expect(reviewedReplacement(state,slot,'0662')).toMatchObject({id:'0662',sets:3,reps:8,weight:0,restSec:120,sg:'pair'})
  expect(reviewedReplacement(state,slot,'0662')).not.toHaveProperty('trainingMax')
  expect(slot).toEqual(before)
  expect(reviewedReplacement(state,slot,'0405')).toBeNull()
  expect(equipmentAlternatives({...state,equipFilterOn:false},slot)).toEqual([])
  expect(equipmentAlternatives(state,{...slot,mode:'time'})).toEqual([])
})

it('previews every routine, commits atomically and undoes without touching historical workouts',()=>{
 const S={...state,routines:[{id:'a',name:'A',ex:[structuredClone(slot)]},{id:'b',name:'B',ex:[structuredClone(slot)]}],workouts:[{id:'history',entries:[slot]}]}
 const original=structuredClone(S), preview=equipmentPlan(S);expect(preview.swaps.length).toBe(2);expect(S).toEqual(original)
 const stale=structuredClone(S);stale.routines[1].ex[0].weight=50;const before=structuredClone(stale);expect(applyEquipmentPlan(stale,preview.swaps)).toBe(false);expect(stale).toEqual(before)
 expect(applyEquipmentPlan(S,preview.swaps)).toBe(true);expect(S.routines.map(r=>r.ex[0].id)).toEqual(['0662','0662']);expect(S.workouts).toEqual(original.workouts)
 expect(applyEquipmentPlan(S,preview.swaps,true)).toBe(true);expect(S).toEqual(original)
})

it('matching original names expand eligible substitutions outside the reviewed family without changing modifiers',()=>{
 const shrug={id:'0095',sets:3,reps:12,weight:50}
 expect(equipmentAlternatives(state,shrug).map(e=>e.id)).toContain('0406')
 expect(reviewedReplacement(state,shrug,'0406')).toMatchObject({id:'0406',weight:0,sets:3,reps:12})
 expect(reviewedReplacement(state,shrug,'0334')).toBeNull()
})
