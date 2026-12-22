import { expect,it } from 'vitest'
import { blankDay, validateDay, saveDay, readJournal, removeDay } from './vital-wellness.js'
import { getJournalSync,setJournalSync,syncJournal } from './vital-wellness-sync.js'
const owner='u',base='https://private.invalid',day='2026-12-22'
const mk=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),get length(){return m.size},key:n=>[...m.keys()][n]}}
const make=(p={})=>validateDay({...blankDay(day),water:100,...p})
function fixture(){
 const a=mk(),b=mk(),server=new Map()
 let online=true,allow=true,calls=0
 const request=async(path,opts)=>{
  calls++;if(!online)throw Error('offline')
  expect(opts.headers['x-opengym-account']).toBe(owner)
  if(path.endsWith('wellness-index'))return {days:[...server].map(([day,row])=>({day,rev:row.rev}))}
  const d=path.split('=')[1],old=server.get(d)||{entry:null,rev:0}
  if(opts.method!=='PUT')return structuredClone(old)
  const v=JSON.parse(opts.body)
  if(v.rev!==old.rev)throw Object.assign(Error('conflict'),{status:409})
  const next={rev:old.rev+1,entry:v.entry};server.set(d,next);return structuredClone(next)
 }
 const sync=(storage,extra={})=>syncJournal({request,owner,base,storage,allowed:()=>allow,...extra})
 const enable=x=>setJournalSync(owner,base,true,x)
 return {a,b,server,sync,enable,offline:()=>online=false,online:()=>online=true,revoke:()=>allow=false,calls:()=>calls}
}
it('does not send until explicit opt-in; restores all user fields to a second device',async()=>{
 const f=fixture(),entry=make({sleep_minutes:420,foods:[{name:'Oats',kcal:120,protein:5}],note:'private'})
 saveDay(owner,entry,f.a)
 expect((await f.sync(f.a)).status).toBe('off');expect(f.calls()).toBe(0)
 f.enable(f.a);f.enable(f.b)
 expect((await f.sync(f.a)).status).toBe('synced')
 expect((await f.sync(f.b)).changed).toBe(1)
 expect(readJournal(owner,f.b)[day]).toEqual(entry)
})
it('merges disjoint fields after an offline edit and durable reopen; dedupes repeated sync',async()=>{
 const f=fixture();f.enable(f.a);f.enable(f.b);saveDay(owner,make(),f.a);await f.sync(f.a);await f.sync(f.b)
 f.offline();saveDay(owner,make({sleep_minutes:420}),f.a);expect((await f.sync(f.a)).status).toBe('offline')
 saveDay(owner,make({water:900}),f.b);f.online();await f.sync(f.b);await f.sync(f.a);await f.sync(f.b)
 expect(readJournal(owner,f.a)[day]).toEqual(make({sleep_minutes:420,water:900}))
 expect(readJournal(owner,f.b)[day]).toEqual(make({sleep_minutes:420,water:900}))
 const rev=f.server.get(day).rev;await f.sync(f.a);expect(f.server.get(day).rev).toBe(rev)
})
it('preserves same-field conflict and supports explicit manual resolution',async()=>{
 const f=fixture();f.enable(f.a);f.enable(f.b);saveDay(owner,make(),f.a);await f.sync(f.a);await f.sync(f.b)
 saveDay(owner,make({water:300}),f.a);saveDay(owner,make({water:500}),f.b)
 await f.sync(f.a);expect((await f.sync(f.b)).status).toBe('conflict')
 expect(readJournal(owner,f.b)[day].water).toBe(500);expect(f.server.get(day).entry.water).toBe(300)
 saveDay(owner,f.server.get(day).entry,f.b);expect((await f.sync(f.b)).status).toBe('synced')
 expect(getJournalSync(owner,base,f.b).conflicts).toEqual([])
})
it('propagates deliberate deletions and refuses to resurrect a tombstone from a new device',async()=>{
 const f=fixture();f.enable(f.a);f.enable(f.b);saveDay(owner,make(),f.a);await f.sync(f.a);await f.sync(f.b)
 removeDay(owner,day,f.a);await f.sync(f.a);await f.sync(f.b);expect(readJournal(owner,f.b)[day]).toBeUndefined()
 const c=mk();saveDay(owner,make(),c);f.enable(c);expect((await f.sync(c)).status).toBe('conflict');expect(f.server.get(day).entry).toBeNull()
})
it('does not overwrite an unsaved edit or continue after account scope changes',async()=>{
 const f=fixture();f.enable(f.a);f.enable(f.b);saveDay(owner,make(),f.a);await f.sync(f.a)
 expect((await f.sync(f.b,{busyDate:()=>true})).status).toBe('queued');expect(readJournal(owner,f.b)).toEqual({})
 f.revoke();expect((await f.sync(f.b)).status).toBe('off')
})

it('a device write failure cannot turn a stale journal into an edit overwriting remote data',async()=>{
 const f=fixture();f.enable(f.a);f.enable(f.b);saveDay(owner,make(),f.a);await f.sync(f.a);await f.sync(f.b);
 saveDay(owner,make({water:900}),f.a);await f.sync(f.a);const rev=f.server.get(day).rev;
 const write=f.b.setItem; f.b.setItem=(k,v)=>{if(k.startsWith('vital.wellness.v1:'))throw Error('quota');write(k,v)};
 expect((await f.sync(f.b)).status).toBe('offline');expect(readJournal(owner,f.b)[day].water).toBe(100);
 f.b.setItem=write;expect((await f.sync(f.b)).status).toBe('synced');expect(readJournal(owner,f.b)[day].water).toBe(900);expect(f.server.get(day).rev).toBe(rev);
})
