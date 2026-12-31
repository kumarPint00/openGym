import test from 'node:test'
import assert from 'node:assert/strict'
import {fitnessSnapshot} from '../frontend/src/lib/vital-fitness-snapshot.js'
import {serveRead,tokenHash} from '../supabase/functions/vital-fitness-read/read.mjs'
const state={unit:'kg',token:'secret',active:{id:'active'},workouts:[{id:'w1',d:'2026-12-31',start:0,end:60000,vol:500,note:'private',entries:[{id:'123',note:'private',sets:[{done:true,w:50,r:10,hr:100,note:'secret'},{done:false,w:100,r:10}]}]},{id:'old',d:'2026-01-01',entries:[]}],bodyweight:[{d:'2026-12-31',w:68}]}
const health={readVitals:true,vitals:{days:{'2026-12-31':{sleepMin:420,steps:5000,rhr:60,hrv:42,private:'secret'}},hrvKind:'rmssd'}}
const now=new Date('2026-12-31T12:00:00Z')
const cat={'123':{n:'Squat',tg:'quads',eq:'barbell'}}
test('default allowlist excludes private and health data, maps exercise, drops unfinished sets',()=>{
  const p=fitnessSnapshot(state,cat,health,{},now)
  assert.equal(p.workouts.length,1);assert.equal(p.workouts[0].entries[0].exercise_name,'Squat')
  assert.equal(p.workouts[0].entries[0].sets.length,1)
  assert.equal(p.workouts[0].duration_minutes,1)
  assert.equal(p.health_included,false);assert.deepEqual(p.vitals,[]);assert.deepEqual(p.bodyweight,[])
  assert.doesNotMatch(JSON.stringify(p),/secret|private|heart_rate_bpm|active/)
})
test('opt-in health has explicit provenance, invalid and missing fields remain null',()=>{
  const p=fitnessSnapshot(state,cat,health,{health:true},now)
  assert.equal(p.vitals[0].steps,5000);assert.equal(p.vitals[0].sleep_minutes,420);assert.equal(p.vitals_source,'phone_health_hub')
  assert.equal(p.bodyweight[0].weight,68);assert.equal(p.workouts[0].entries[0].sets[0].heart_rate_bpm,100)
  assert.equal(p.hrv_kind,'rmssd');assert.doesNotMatch(JSON.stringify(p),/secret|private/)
})
test('unknown catalogue ID remains explicit, bilateral and drop detail preserved',()=>{
  const p=fitnessSnapshot({...state,workouts:[{id:'x',d:'2026-12-31',entries:[{id:'unknown',sets:[{sides:{L:{done:true,w:10,r:8},R:{done:false,w:10,r:8}}},{done:true,drops:[{w:10,r:8}]}]}]}]},cat,health,{},now)
  const e=p.workouts[0].entries[0];assert.equal(e.exercise_name,null);assert.equal(e.sets[0].sides.L.reps,8);assert.equal(e.sets[0].sides.R,undefined);assert.equal(e.sets[1].drops[0].weight,10)
})
const token='vfr_'+'a'.repeat(64), p=fitnessSnapshot(state,cat,health,{health:true},now)
const hash=await tokenHash(token)
const lookup=async h=>h===hash?{payload:p,updated_at:'2026-12-31T12:00:00Z'}:null
const request=(method,params={},auth=token)=>new Request('https://example.invalid/mcp',{method:'POST',headers:auth?{Authorization:'Bearer '+auth}:{},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
test('no token, wrong token, revoked token rejected',async()=>{
 for(const t of [null,'vfr_'+'b'.repeat(64)])assert.equal((await serveRead(request('tools/list',{},t),lookup)).status,401)
 assert.equal((await serveRead(request('tools/list'),async()=>null)).status,401)
})
test('read tool returns scoped date range and refuses arbitrary tools and owner override',async()=>{
 let r=await serveRead(request('tools/list'),lookup);assert.equal((await r.json()).result.tools[0].annotations.readOnlyHint,true)
 r=await serveRead(request('tools/call',{name:'read_fitness',arguments:{from:'2026-12-31',to:'2026-12-31'}}),lookup)
 assert.equal(r.headers.get('cache-control'),'no-store')
 assert.equal(JSON.parse((await r.json()).result.content[0].text).workouts.length,1)
 for(const [name,args] of [['write_fitness',{}],['read_fitness',{from:'2026-01-01',to:'2026-12-31'}],['read_fitness',{from:'2026-12-31',to:'2026-12-31',user_id:'other'}]]){
  r=await serveRead(request('tools/call',{name,arguments:args}),lookup);assert.ok((await r.json()).error)
 }
})
test('GET cannot read, backend errors do not leak details',async()=>{
 assert.equal((await serveRead(new Request('https://example.invalid/mcp'),lookup)).status,405)
 const r=await serveRead(request('tools/list'),async()=>{throw new Error('database credentials')})
 assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/credentials/)
})
