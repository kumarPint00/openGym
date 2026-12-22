import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { atomicWrite } from '../durable.js';
import { createAccountabilityStore } from '../vital-accountability.js';
import { boundPort } from './helpers.mjs';

const route = '/api/vital/accountability';
const password = 'qa-synthetic-password-4321!';
const dirFor = async t => {
  const dir = await mkdtemp(join(tmpdir(), 'vital-partner-qa-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return dir;
};
async function boot(dir, enabled = '1', connected = '') {
  const child = spawn(process.execPath, ['server.js'], { cwd:fileURLToPath(new URL('../', import.meta.url)),
    env:{...process.env, PORT:'0', LISTEN_HOST:'127.0.0.1', DATA_DIR:dir, ORIGIN:'http://localhost:8080',
      RP_ID:'localhost', PASSWORD_LOGIN:'1', INVITE_ONLY:'0', AUDIT_LOG:'0', VITAL_ACCOUNTABILITY:enabled,VITAL_CONNECTED:connected},
    stdio:['ignore','pipe','pipe'] });
  const stop = () => new Promise(resolve=>{
    if (child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once('close', resolve); child.kill();
  });
  let log=''; child.stdout.on('data',c=>{log+=c}); child.stderr.on('data',c=>{log+=c});
  let base;
  try { base='http://127.0.0.1:' + await boundPort(child,()=>log); }
  catch (e) { await stop(); throw e; }
  const send = async (path, body, cookie, headers = {}) => {
    const res = await fetch(base+path,{ method:body===undefined?'GET':'POST',
      ...(body!==undefined && {body:JSON.stringify(body)}),
      headers:{'Content-Type':'application/json', ...(cookie && {Cookie:cookie}), ...headers} });
    return {status:res.status, body:await res.json(), headers:res.headers, cookie:res.headers.get('set-cookie')?.split(';')[0]};
  };
  return {send,stop};
}
const check = (r, status=200) => { assert.equal(r.status,status,JSON.stringify(r.body)); return r.body; };

test('real two-account acceptance, private consent, exclusion, revoke, blocking, restart and deletion', async t=>{
  const dir = await dirFor(t);
  let server = await boot(dir);
  t.after(()=>server.stop());
  const req = (...args)=>server.send(...args);
  const register = async name => {
    const r = await req('/api/register/password',{name,password});
    assert.ok(r.cookie,JSON.stringify(r.body));
    return r.cookie;
  };
  assert.equal(check(await req('/api/config')).vital_accountability,undefined);
  check(await req(route),401);
  const a=await register('Test Alpha'), b=await register('Test Bravo'), c=await register('Test Charlie');
  const get = cookie=>req(route,undefined,cookie);
  const act = (cookie,body,headers)=>req(route,body,cookie,headers);
  assert.equal(check(await req('/api/config',undefined,a)).vital_accountability,true);
  assert.equal((await get(a)).headers.get('cache-control'),'no-store');
  assert.deepEqual(check(await get(a)),{receive:null,partners:[]});
  check(await act(a,{action:'code'},{Origin:'https://elsewhere.example'}),403);
  check(await act(a,{action:'code'},{'X-OpenGym-Account':'another-id'}),409);
  check(await act(a,{action:'code',payload:'x'.repeat(600)}),413);

  const first=check(await act(b,{action:'code'})).receive;
  const code=check(await act(b,{action:'code'})).receive;
  assert.notEqual(code,first);
  check(await act(a,{action:'invite',code:first}),404);
  check(await act(b,{action:'invite',code}),404);
  const sent=check(await act(a,{action:'invite',code})).partners[0];
  assert.deepEqual(sent,{id:sent.id,name:'Test Bravo',state:'sent',own:null,partner:null});
  assert.deepEqual(check(await get(c)),{receive:null,partners:[]});
  const id=sent.id;
  check(await act(c,{action:'invite',code}),404);
  check(await act(c,{action:'accept',id}),404);
  check(await act(a,{action:'accept',id}),404);
  check(await act(a,{action:'publish',id,days:4,goal:3}),404);
  assert.deepEqual(check(await get(b)).partners[0],{id,name:'Test Alpha',state:'received',own:null,partner:null});
  assert.equal(check(await act(b,{action:'accept',id})).partners[0].state,'connected');

  check(await act(a,{action:'publish',id,days:4,goal:3,wellness:'do not ingest'}),400);
  check(await act(a,{action:'publish',id,days:8,goal:3}),400);
  assert.equal(check(await get(b)).partners[0].partner,null);
  check(await act(a,{action:'publish',id,days:4,goal:3}));
  check(await act(b,{action:'publish',id,days:0,goal:2}));
  const before=check(await get(b)).partners[0];
  assert.deepEqual(Object.keys(before.partner).sort(),['days','expires','goal']);
  assert.equal(before.partner.days,4);
  assert.equal(before.own.days,0);
  assert.deepEqual(check(await get(c)).partners,[]);
  assert.equal((await stat(join(dir,'vital-accountability.json'))).mode & 0o777,0o600);
  assert.ok(!(await readFile(join(dir,'vital-accountability.json'),'utf8')).includes('Test Alpha'));

  await server.stop(); server=await boot(dir);
  assert.deepEqual(check(await get(b)).partners[0],before);
  check(await act(a,{action:'withdraw',id}));
  assert.equal(check(await get(b)).partners[0].partner,null);
  check(await act(a,{action:'publish',id,days:4,goal:3}));
  check(await act(b,{action:'block',id}));
  assert.deepEqual(check(await get(a)).partners,[]);
  assert.deepEqual(check(await get(b)).partners[0],{id,name:'Test Alpha',state:'blocked',own:null,partner:null});
  check(await act(a,{action:'unblock',id}),404);
  const newCode=check(await act(b,{action:'code'})).receive;
  check(await act(a,{action:'invite',code:newCode}),404);
  assert.equal(check(await get(b)).receive,newCode);
  check(await act(b,{action:'unblock',id}));
  const nextId=check(await act(c,{action:'invite',code:newCode})).partners[0].id;
  check(await act(b,{action:'accept',id:nextId}));
  check(await act(b,{action:'disconnect',id:nextId}));
  assert.deepEqual(check(await get(c)).partners,[]);
  const final=check(await act(b,{action:'code'})).receive;
  check(await act(a,{action:'invite',code:final}));
  check(await req('/api/account/delete',{name:'Test Bravo',current:password},b));
  assert.deepEqual(check(await get(a)).partners,[]);
  assert.deepEqual(JSON.parse(await readFile(join(dir,'vital-accountability.json'),'utf8')),{codes:[],pairs:[]});
});

test('real server defaults off even to a signed-in account', async t=>{
  const server=await boot(await dirFor(t),'');
  t.after(()=>server.stop());
  const r=await server.send('/api/register/password',{name:'Off test',password});
  assert.ok(r.cookie);
  assert.equal(check(await server.send('/api/config',undefined,r.cookie)).vital_accountability,undefined);
  assert.equal((await server.send(route,undefined,r.cookie)).status,404);
});

test('local clock: receive code and pending invitation expire; explicit snapshots time out independently', async t=>{
  const dir=await dirFor(t);
  const day=86400000;
  let at=0;
  const store=createAccountabilityStore(dir,atomicWrite,id=>({id,name:id}),()=>at);
  const act=(id,action)=>store.run(id,action).body;
  const first=act('b',{action:'code'}).receive;
  at=day;
  assert.equal(act('b').receive,null);
  assert.equal(store.run('a',{action:'invite',code:first}).status,404);
  const code=act('b',{action:'code'}).receive;
  act('a',{action:'invite',code});
  at+=7*day;
  assert.deepEqual(act('b').partners,[]);
  const next=act('b',{action:'code'}).receive;
  const id=act('a',{action:'invite',code:next}).partners[0].id;
  act('b',{action:'accept',id});
  act('a',{action:'publish',id,days:2,goal:3});
  at+=day;
  act('b',{action:'publish',id,days:5,goal:5});
  at+=6*day;
  assert.equal(act('b').partners[0].partner,null);
  assert.equal(act('b').partners[0].own.days,5);
  at+=day;
  assert.equal(act('b').partners[0].own,null);
  assert.equal(act('b').partners[0].state,'connected');
});


test('private room and challenge use bilateral acceptance, allowlisted fields and account-scoped session IDs', async t=>{
  const dir=await dirFor(t);
  let server=await boot(dir,'1','1'); t.after(()=>server.stop());
  const register=async name=>(await server.send('/api/register/password',{name,password})).cookie;
  const a=await register('Room Alpha'), b=await register('Room Bravo'), c=await register('Room Charlie');
  assert.equal(check(await server.send('/api/config',undefined,a)).vital_connected,true);
  assert.equal(check(await server.send('/api/config')).vital_connected,undefined);
  const act=(cookie,body)=>server.send(route,body,cookie);
  const get=cookie=>server.send(route,undefined,cookie);
  const code=check(await act(b,{action:'code'})).receive;
  const id=check(await act(a,{action:'invite',code})).partners[0].id;
  check(await act(a,{action:'roomInvite',id}),404);
  check(await act(b,{action:'accept',id}));
  const started=check(await act(a,{action:'roomInvite',id})).partners[0].room;
  assert.equal(started.state,'sent');
  assert.equal(check(await get(b)).partners[0].room.state,'received');
  assert.deepEqual(check(await get(c)).partners,[]);
  const session=started.id;
  check(await act(c,{action:'roomAccept',id,session}),404);
  check(await act(a,{action:'roomAccept',id,session}),404);
  check(await act(a,{action:'roomProgress',id,session,done:1,total:3}),404);
  check(await act(b,{action:'roomAccept',id,session}));
  check(await act(a,{action:'roomProgress',id,session,done:1,total:3,weight:55}),400);
  check(await act(a,{action:'roomProgress',id,session,done:4,total:3}),400);
  check(await act(a,{action:'roomProgress',id,session,done:1,total:3}));
  check(await act(b,{action:'roomCheer',id,session,kind:'user free text'}),400);
  check(await act(b,{action:'roomCheer',id,session,kind:'nice'}));
  const peer=check(await get(b)).partners[0].room;
  assert.deepEqual(Object.keys(peer.partner).sort(),['done','expires','total']);
  assert.equal(peer.partner.done,1);
  assert.equal(check(await get(a)).partners[0].room.partnerCheer,'nice');
  await server.stop(); server=await boot(dir,'1','1');
  assert.equal(check(await get(b)).partners[0].room.partner.done,1);
  // A fresh rate window after restart, then revoke progress and the entire room.
  check(await act(a,{action:'roomClear',id,session}));
  assert.equal(check(await get(b)).partners[0].room.partner,null);
  check(await act(b,{action:'roomEnd',id,session}));
  assert.equal(check(await get(a)).partners[0].room,null);
  const next=check(await act(a,{action:'roomInvite',id})).partners[0].room.id;
  assert.notEqual(next,session);
  check(await act(a,{action:'roomEnd',id,session}),404);
  check(await act(b,{action:'roomAccept',id,session:next}));
  const challengeId=check(await act(b,{action:'challengeInvite',id})).partners[0].challenge.id;
  check(await act(b,{action:'challengeScore',id,session:challengeId,days:1}),404);
  check(await act(a,{action:'challengeAccept',id,session:challengeId}));
  check(await act(a,{action:'challengeScore',id,session:challengeId,days:7}),400);
  check(await act(a,{action:'challengeScore',id,session:challengeId,days:1}));
  check(await act(b,{action:'challengeScore',id,session:challengeId,days:0}));
  const challenge=check(await get(b)).partners[0].challenge;
  assert.equal(challenge.partner,1); assert.equal(challenge.own,0);
  assert.equal(challenge.start,challenge.through);
  assert.equal((Date.parse(challenge.end)-Date.parse(challenge.start))/86400000,6);
  check(await act(a,{action:'challengeClear',id,session:challengeId}));
  assert.equal(check(await get(b)).partners[0].challenge.partner,null);
  check(await act(b,{action:'block',id}));
  assert.deepEqual(check(await get(a)).partners,[]);
  assert.equal(check(await get(b)).partners[0].room,undefined);
  assert.equal(check(await get(b)).partners[0].challenge,undefined);
  check(await act(a,{action:'roomProgress',id,session:next,done:2,total:3}),404);
  const stored=JSON.parse(await readFile(join(dir,'vital-accountability.json'),'utf8'));
  assert.equal(stored.pairs[0].room,undefined); assert.equal(stored.pairs[0].challenge,undefined);
});

test('connected feature defaults off with accountability enabled; disable clears prior active scopes', async t=>{
  const dir=await dirFor(t);
  let server=await boot(dir,'1','1'); t.after(()=>server.stop());
  const a=(await server.send('/api/register/password',{name:'Off Alpha',password})).cookie;
  const b=(await server.send('/api/register/password',{name:'Off Bravo',password})).cookie;
  const act=(cookie,body)=>server.send(route,body,cookie);
  const id=check(await act(a,{action:'invite',code:check(await act(b,{action:'code'})).receive})).partners[0].id;
  check(await act(b,{action:'accept',id}));
  const session=check(await act(a,{action:'roomInvite',id})).partners[0].room.id;
  check(await act(b,{action:'roomAccept',id,session}));
  await server.stop(); server=await boot(dir,'','');
  assert.equal((await server.send(route,undefined,a)).status,404);
  assert.equal(JSON.parse(await readFile(join(dir,'vital-accountability.json'),'utf8')).pairs[0].room,undefined);
  await server.stop(); server=await boot(dir,'1','');
  assert.equal(check(await server.send('/api/config',undefined,a)).vital_connected,undefined);
  check(await act(a,{action:'roomInvite',id}),404);
  assert.equal(check(await server.send(route,undefined,a)).partners[0].room,undefined);
  await server.stop(); server=await boot(dir,'1','1');
  assert.equal(check(await server.send(route,undefined,a)).partners[0].room,null);
  check(await act(b,{action:'roomAccept',id,session}),404);
});

test('clock: private room invite, live progress, session and challenge expire and old action IDs cannot revive them', async t=>{
  const dir=await dirFor(t); let at=0;
  const store=createAccountabilityStore(dir,atomicWrite,id=>({id,name:id}),()=>at,true);
  const act=(uid,input)=>check(store.run(uid,input));
  const id=act('a',{action:'invite',code:act('b',{action:'code'}).receive}).partners[0].id;
  act('b',{action:'accept',id});
  const old=act('a',{action:'roomInvite',id}).partners[0].room.id;
  at+=15*60000;
  assert.equal(act('b').partners[0].room,null);
  check(store.run('b',{action:'roomAccept',id,session:old}),404);
  const session=act('a',{action:'roomInvite',id}).partners[0].room.id;
  act('b',{action:'roomAccept',id,session});
  act('a',{action:'roomProgress',id,session,done:2,total:3});
  at+=5*60000;
  assert.equal(act('b').partners[0].room.partner,null);
  at+=2*60*60000;
  assert.equal(act('b').partners[0].room,null);
  check(store.run('a',{action:'roomCheer',id,session,kind:'nice'}),404);
  const c=act('a',{action:'challengeInvite',id}).partners[0].challenge.id;
  act('b',{action:'challengeAccept',id,session:c});
  at+=6*86400000;
  act('a',{action:'challengeScore',id,session:c,days:7});
  at+=86400000;
  assert.equal(act('b').partners[0].challenge,null);
  check(store.run('a',{action:'challengeScore',id,session:c,days:1}),404);
  store.remove('a'); assert.deepEqual(act('b').partners,[]);
});
