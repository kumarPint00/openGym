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

import {expandVitalPlan,VITAL_PLAN_SCHEMA} from '../coach/core/vital-plan-schema.js'
import {localOllamaUrl,invokeVitalOllama} from '../coach/core/adapters/vital-ollama.js'
test('compact plan preserves exact selected days and rejects malformed target and repeated days',()=>{
 const p=payload(),id=p.library[0].id,ctx={offered:new Set(p.library.map(e=>e.id)),equipment:intake.equipment,daysPerWeek:3,preferredDays:[1,3,5],sessionMin:45,vitalPlan:true,vitalReduced:true};
 const sessions=[1,3,5].map(day=>({day,name:'Training',ex:[{id,sets:2,reps:8}]}));const value={name:'Selected days',coach_contract:1,sessions};
 const expanded=expandVitalPlan(value,intake);assert.equal(validatePlan(expanded,ctx).ok,true);assert.equal(expanded.routines[0].ex[0].prog,'steady');
 assert.deepEqual(expandVitalPlan({...value,sessions:[sessions[0],sessions[0]]},intake),{});assert.deepEqual(expandVitalPlan({...value,sessions:[{...sessions[0],ex:[{id,sets:2}]}]},intake),{});
 assert.equal(expandVitalPlan({...value,sessions:[{...sessions[0],ex:[{id,sets:2,sec:30}]}]},intake).routines[0].ex[0].prog,'off');
});
test('Ollama native transport is restricted to local non-cloud endpoints, sends schema and forbids redirects',async()=>{
 assert.equal(localOllamaUrl('http://127.0.0.1:11434/v1','qwen2.5-coder:3b',''),'http://127.0.0.1:11434/api/chat');
 for(const base of ['https://127.0.0.1:11434','http://example.com:11434','http://127.0.0.1:11434/sneaky','http://user:pass@127.0.0.1:11434']) assert.equal(localOllamaUrl(base,'qwen:3b',''),null);
 assert.equal(localOllamaUrl('http://localhost:11434','qwen:cloud',''),null);assert.equal(localOllamaUrl('http://localhost:11434','qwen:3b','token'),null);
 const result=await invokeVitalOllama('http://127.0.0.1:11434/api/chat',{model:'qwen:3b',prompt:'synthetic',schema:VITAL_PLAN_SCHEMA,timeoutMs:1000,fetch:async(url,o)=>{assert.equal(o.redirect,'error');assert.deepEqual(JSON.parse(o.body).format,VITAL_PLAN_SCHEMA);return {ok:true,json:async()=>({message:{content:'{}'}})}}});assert.equal(result.code,0);
});

import {constrainedVitalPlan,constrainedPrompt,expandConstrainedVitalPlan,reviewedVitalIds} from '../coach/core/vital-constrained-plan.js'
import {runPipeline} from '../coach/core/pipeline.js'
const synthetic=(overrides={})=>{
 const profile={...intake,vitalGear:'dumbbells',vitalReduced:false,...overrides}
 return build({unit:'kg',workouts:[],routines:[],customEx:[],coach:{profile}},{handle:'qa-synthetic-id',kind:'create',intake:profile})
}
const choose=(contract,last=false)=>Object.fromEntries(contract.required.map(k=>[k,last?contract.properties[k].enum.at(-1):contract.properties[k].enum[0]]))
test('all choice combinations stay within each of 108 schedules and session budgets',()=>{
 for(const gear of ['bodyweight','dumbbells','gym'])for(const n of [1,3,4,5,6,7])for(const minutes of [20,45,60])for(const reduced of [false,true]){
  const equipment=gear==='bodyweight'?['body weight']:gear==='dumbbells'?['body weight','dumbbell']:['body weight','dumbbell','barbell','cable','leverage machine','sled machine']
  const selected=Array.from({length:n},(_,i)=>(i+1)%7)
  const p=synthetic({vitalGear:gear,equipment,daysPerWeek:n,preferredDays:selected,sessionMin:minutes,vitalReduced:reduced})
  const contract=constrainedVitalPlan(p)
  assert.ok(contract,JSON.stringify(p.coachProfile))
  const prompt=constrainedPrompt(contract,p)
  assert.ok(prompt.user.length<9000)
  for(const last of [false,true]){
   const answer=expandConstrainedVitalPlan(choose(contract,last),contract,p.coachProfile)
   assert.deepEqual(Object.keys(answer.week).map(Number).sort(),selected.sort())
   const result=validatePlan(answer,{offered:new Set(p.library.map(e=>e.id)),equipment,daysPerWeek:n,preferredDays:selected,sessionMin:minutes,vitalPlan:true,vitalReduced:reduced})
   assert.equal(result.ok,true,JSON.stringify(result))
   assert.equal(result.bundle.routines.length,n)
   if(n>=5)assert.ok(result.bundle.routines.some(r=>r.name.startsWith('Light')))
   for(const r of result.bundle.routines){
    assert.equal(new Set(r.ex.map(e=>e.id)).size,r.ex.length)
    assert(r.ex.every(e=>reviewedVitalIds.includes(e.id)&&e.weight===undefined))
   }
  }
 }
})
test('model controls actual movement and effort and invalid choices receive one repair, never a silent fallback',async()=>{
 const p=synthetic({notes:'prefer floor presses, easier workout'})
 const contract=constrainedVitalPlan(p),first=choose(contract),second=choose(contract,true)
 const a=expandConstrainedVitalPlan(first,contract,p.coachProfile)
 const b=expandConstrainedVitalPlan(second,contract,p.coachProfile)
 assert.notDeepEqual(a.routines,b.routines)
 assert.equal(expandConstrainedVitalPlan({...first,unexpected:'skip'},contract,p.coachProfile),null)
 assert.equal(expandConstrainedVitalPlan({...first,[contract.required[0]]:'not-a-candidate'},contract,p.coachProfile),null)
 let attempts=0
 const result=await runPipeline({adapter:{spawns:false,invoke:async opts=>{
  attempts++
  assert.deepEqual(opts.schema,contract.schema)
  assert.match(opts.prompt,/floor presses/)
  return {code:0,text:JSON.stringify(attempts===1?{}:second)}
 }},cfg:{},kind:'create',payload:p})
 assert.equal(attempts,2);assert.equal(result.ok,true)
 assert.deepEqual(result.result.bundle.routines.map(r=>r.ex.map(e=>e.id)),b.routines.map(r=>r.ex.map(e=>e.id)))
 attempts=0
 const bad=await runPipeline({adapter:{spawns:false,invoke:async()=>{attempts++;return {code:0,text:'{}'}}},cfg:{},kind:'create',payload:p})
 assert.equal(attempts,2);assert.equal(bad.ok,false)
})
test('explicit exclusions, empty candidate pool, and no enabled equipment cannot be overridden',()=>{
 const p=synthetic({vitalAvoid:['squat','push','pull','hinge','core','bonus']})
 assert.equal(constrainedVitalPlan(p),null)
 const q=synthetic({vitalAvoid:['core','push'],vitalReduced:true})
 const c=constrainedVitalPlan(q)
 assert(c.sessions.every(s=>s.slots.every(slot=>!['core','push'].includes(slot.group))))
 assert.equal(constrainedVitalPlan({...q,library:[]}),null)
})
test('split-specific accessories do not cross triceps/biceps/calves and upper-body press exclusion retains squats',()=>{
 const p=synthetic({vitalGear:'gym',daysPerWeek:6,preferredDays:[1,2,3,4,5,6],sessionMin:60,
   equipment:['body weight','dumbbell','barbell','cable','leverage machine','sled machine']})
 const plan=constrainedVitalPlan(p)
 const bonus=kind=>plan.sessions.find(s=>s.kind===kind).slots.find(s=>s.group==='bonus').options
 assert.ok(bonus('push').includes('0201'))
 assert.ok(!bonus('pull').includes('0201'))
 assert.ok(!bonus('legs').includes('0201'))
 assert.ok(bonus('legs').every(id=>['3018','0594'].includes(id)))
 const q=synthetic({vitalAvoid:['push']})
 assert.ok(constrainedVitalPlan(q).sessions[0].slots.find(s=>s.group==='squat').options.includes('1760'))
})

test('loopback USB endpoint refuses cloud model aliases without invoking a provider',async()=>{
 const compatible=(await import('../coach/core/adapters/compatible.js')).default
 for(const model of ['qwen3:cloud','foo:14b-cloud']){
  const result=await compatible.invoke({cfg:{providerOptions:{compatible:{baseUrl:'http://127.0.0.1:11434/v1'}}},model,vitalPlan:true,fetch:()=>{throw Error('must not call network')}})
  assert.equal(result.code,1);assert.match(result.stderr,/Cloud model refused/)
 }
})
