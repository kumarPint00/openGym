import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from '../coach/core/payload.js'
import {buildPromptParts} from '../coach/core/prompt.js'
import {validatePlan} from '../coach/core/validate.js'
const intake={goal:'muscle',experience:'advanced',daysPerWeek:3,preferredDays:[1,3,5],sessionMin:45,equipment:['body weight','dumbbell'],limitations:'no jumping',notes:'vegetarian, night shifts, 30 years',vitalPlan:true,vitalReduced:true}
const payload=()=>build({unit:'kg',workouts:[],routines:[],customEx:[],coach:{profile:intake}}, {handle:'qa-synthetic123',kind:'create',intake})
test('VITAL local compact plan includes complete profile, retrieved candidate list and safety constraints',()=>{
 const p=payload();assert.equal(p.coachProfile.vitalPlan,true);assert.equal(p.coachProfile.vitalReduced,true);assert(p.library.length>=30)
 const parts=buildPromptParts('create',p);assert.match(parts.system,/Fit sessionMin/);assert.match(parts.user,/vegetarian, night shifts/);assert.match(parts.user,/no jumping/);assert(parts.system.length+parts.user.length<10000)
})
test('VITAL plan validates exact schedule, equipment, duration and reduced recovery before proposal',()=>{
 const p=payload(),ids=p.library.slice(0,3).map(e=>e.id)
 const ctx={offered:new Set(p.library.map(e=>e.id)),equipment:intake.equipment,daysPerWeek:3,preferredDays:[1,3,5],sessionMin:45,vitalPlan:true,vitalReduced:true}
 const bundle={name:'Three days',routines:[{id:'r1',name:'Full',ex:ids.map(id=>({id,sets:2,mode:'reps',reps:8}))}],week:{1:'r1',3:'r1',5:'r1'}}
 const got=validatePlan(bundle,ctx);assert.equal(got.ok,true,JSON.stringify(got))
 assert.equal(validatePlan({...bundle,week:{0:'r1',3:'r1',5:'r1'}},ctx).ok,false)
 assert.equal(validatePlan(bundle,{...ctx,sessionMin:10}).ok,false)
 assert.equal(validatePlan({...bundle,routines:[{...bundle.routines[0],ex:ids.map(id=>({id,sets:3,reps:8}))}]},ctx).ok,false)
 assert.equal(validatePlan({...bundle,routines:[{...bundle.routines[0],ex:[{id:'0025',sets:2,reps:8}]}]},ctx).ok,false)
})
