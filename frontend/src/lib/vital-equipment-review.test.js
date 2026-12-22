import { expect,it } from 'vitest'
import { equipmentAlternatives,reviewedReplacement } from './vital-equipment-review.js'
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
