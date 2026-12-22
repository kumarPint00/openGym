#!/usr/bin/env node
// Real localhost-only Ollama acceptance. Synthetic profiles, bounded attempts, no secrets or cloud.
import {build} from '../../api/coach/core/payload.js'
import {runPipeline} from '../../api/coach/core/pipeline.js'
import {constrainedVitalPlan} from '../../api/coach/core/vital-constrained-plan.js'
import adapter from '../../api/coach/core/adapters/compatible.js'
const profiles={
 'one-day':{goal:'muscle',experience:'new',daysPerWeek:1,preferredDays:[1],sessionMin:20,equipment:['body weight'],limitations:'',notes:'Synthetic adult profile: age 30, height 175 cm, weight 70 kg, adequate sleep. Floor and bodyweight only. Prefer a gentle session, and kneeling push-ups. No jumping.',vitalPlan:true,vitalReduced:true,vitalGear:'bodyweight',vitalAvoid:[]},
 'three-day':{goal:'muscle',experience:'advanced',daysPerWeek:3,preferredDays:[1,3,5],sessionMin:45,equipment:['body weight','dumbbell'],limitations:'',notes:'Synthetic adult profile age 32, height 165 cm, weight 68 kg; vegetarian, desk work, regular shift, adequate sleep. Prefer alternating floor presses; balanced upper and lower body; floor and dumbbells only.',vitalPlan:true,vitalReduced:false,vitalGear:'dumbbells',vitalAvoid:[]},
 'six-day':{goal:'strength',experience:'advanced',daysPerWeek:6,preferredDays:[1,2,3,4,5,6],sessionMin:60,equipment:['body weight','dumbbell','barbell','cable','leverage machine','sled machine','smith machine','kettlebell'],limitations:'',notes:'Synthetic advanced lifter with full gym. Prefer machine chest press and leg press; include rows. Regular work, adequate sleep and normal recovery.',vitalPlan:true,vitalReduced:false,vitalGear:'gym',vitalAvoid:[]},
 'seven-day':{goal:'muscle',experience:'advanced',daysPerWeek:7,preferredDays:[0,1,2,3,4,5,6],sessionMin:45,equipment:['body weight','dumbbell'],limitations:'',notes:'Synthetic advanced lifter. Dumbbells and floor only. Night shifts, short sleep, low recovery. Prefer goblet squats and bird dogs; exclude pressing.',vitalPlan:true,vitalReduced:true,vitalGear:'dumbbells',vitalAvoid:['push']}
}
const selected=process.argv.filter(x=>x.startsWith('--')&&Object.hasOwn(profiles,x.slice(2))).map(x=>x.slice(2))
const model=process.env.VITAL_OLLAMA_MODEL||'qwen2.5-coder:3b'
for(const key of selected.length?selected:Object.keys(profiles)){
 const intake=profiles[key]
 const payload=build({unit:'kg',workouts:[],routines:[],customEx:[],coach:{profile:intake}},{handle:'synthetic-vital-local-qa',kind:'create',intake})
 const contract=constrainedVitalPlan(payload)
 const begin=Date.now();const calls=[]
 const observed={...adapter,async invoke(opts){const start=Date.now();const r=await adapter.invoke(opts);calls.push({elapsedMs:Date.now()-start,code:r.code,text:r.text||'',detail:r.stderr||''});return r}}
 const result=await runPipeline({adapter:observed,cfg:{providerOptions:{compatible:{baseUrl:'http://127.0.0.1:11434/v1'}}},kind:'create',payload,model,timeoutMs:120000,invokeOpts:{maxTokens:1024,env:{}}})
 const routines=result.result?.bundle?.routines||[]
 const maxMinutes=Math.max(0,...routines.map(r=>5+r.ex.reduce((m,e)=>m+.5+e.sets*(e.mode==='time'?Math.max(1,e.sec/60)+1:2.5),0)))
 console.log(JSON.stringify({profile:key,model,candidates:payload.library.length,choiceFields:contract?.required.length,elapsedMs:Date.now()-begin,calls,sessions:routines.length,maxMinutes,result}))
 if(!result.ok||routines.length!==intake.daysPerWeek||maxMinutes>intake.sessionMin)process.exitCode=1
}
