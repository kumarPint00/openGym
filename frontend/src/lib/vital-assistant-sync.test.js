// @vitest-environment happy-dom
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
const h=vi.hoisted(()=>({
  upsert:vi.fn(), from:vi.fn(), signIn:vi.fn(), callbacks:[], session:null,
  health:vi.fn(), deleteFilters:vi.fn()
}))
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({
  auth:{
    getSession:async()=>({data:{session:h.session}}),
    onAuthStateChange:fn=>{h.callbacks.push(fn);return {data:{subscription:{unsubscribe(){}}}}},
    signInWithPassword:h.signIn
  },from:h.from
})}))
vi.mock('./demo.js',()=>({DEMO:false}))
vi.mock('./build-caps.js',()=>({offlineBuild:()=>false}))
vi.mock('./mobile.js',()=>({nativePlatform:async()=>null}))
vi.mock('./coach-secrets.js',()=>({secureGet:vi.fn(),secureSet:vi.fn(),secureRemove:vi.fn()}))
vi.mock('./exercises.ts',()=>({EXIDX:{'e1':{n:'Squat',tg:'quads'}},canonicalExId:x=>x}))
vi.mock('./health-sync.js',()=>({loadHealth:h.health,onHealthChange:()=>()=>{}}))
let mod,stop,current,subscribers
const update = s=>{const prev=current;current={...current,...s};subscribers.forEach(fn=>fn(current,prev))}
beforeEach(async()=>{
  vi.resetModules();vi.useFakeTimers()
  vi.stubEnv('VITE_SUPABASE_URL','https://example.invalid');vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY','sb_publishable_fixture')
  vi.setSystemTime(new Date('2026-12-31T12:00:00Z'))
  localStorage.clear()
  h.session={user:{id:'fixture-owner',email:'test@example.invalid'}}
  h.upsert.mockReset().mockResolvedValue({error:null})
  h.health.mockReset().mockResolvedValue({readVitals:true,vitals:{days:{'2026-12-31':{steps:4000}}}})
  h.signIn.mockReset().mockResolvedValue({data:{session:h.session},error:null})
  h.callbacks=[]
  h.from.mockReset().mockReturnValue({upsert:h.upsert})
  current={ready:true,user:null,S:{unit:'kg',workouts:[{id:'w',d:'2026-12-31',entries:[{id:'e1',sets:[{done:true,r:4,w:20}]}]}]}}
  subscribers=new Set()
  mod=await import('./vital-assistant-sync.js')
  stop=mod.startAssistantSync({getState:()=>current,subscribe:fn=>{subscribers.add(fn);return()=>subscribers.delete(fn)}})
})
afterEach(()=>{stop?.();vi.useRealTimers();vi.unstubAllEnvs()})
it('does not upload before opt-in, syncs after consent, does not upload unchanged state',async()=>{
  await vi.advanceTimersByTimeAsync(60000)
  expect(h.from).not.toHaveBeenCalled()
  await mod.assistantSignIn('test@example.invalid','fixture-password')
  await vi.advanceTimersByTimeAsync(1000)
  expect(h.from).not.toHaveBeenCalled()
  mod.enableAssistant(false)
  await vi.advanceTimersByTimeAsync(1000)
  expect(h.upsert).toHaveBeenCalledTimes(1)
  expect(h.upsert.mock.calls[0][0]).toMatchObject({user_id:'fixture-owner',payload:{health_included:false,workouts:[{entries:[{exercise_name:'Squat'}]}]}})
  expect(h.health).not.toHaveBeenCalled()
  update({S:{...current.S}})
  await vi.advanceTimersByTimeAsync(1000)
  expect(h.upsert).toHaveBeenCalledTimes(1)
})
it('pauses a queued upload if linked profile replaces local profile',async()=>{
  await mod.assistantSignIn('test@example.invalid','fixture-password')
  mod.enableAssistant(false)
  update({user:{id:'linked'}})
  await vi.advanceTimersByTimeAsync(1000)
  expect(h.upsert).not.toHaveBeenCalled()
})
it('does not send old account data after auth changes',async()=>{
  await mod.assistantSignIn('test@example.invalid','fixture-password')
  mod.enableAssistant(true)
  h.callbacks[0]('SIGNED_IN',{user:{id:'other',email:'other@example.invalid'}})
  expect(()=>mod.enableAssistant(false)).toThrow('another account')
  await vi.advanceTimersByTimeAsync(1000)
  expect(h.upsert).not.toHaveBeenCalled()
})
