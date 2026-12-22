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
