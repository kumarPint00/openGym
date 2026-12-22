import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createSocialStore} from '../vital-social.js';
import {atomicWrite} from '../durable.js';
import {boundPort} from './helpers.mjs';

const route='/api/vital/social';
const password='qa-isolated-social-4321!';
const check=(r,status=200)=>{assert.equal(r.status,status,JSON.stringify(r.body));return r.body};
const dirFor=async t=>{const d=await mkdtemp(join(tmpdir(),'vital-social-qa-'));t.after(()=>rm(d,{recursive:true,force:true}));return d};

async function boot(dir,on='1'){
  const child=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,PORT:'0',LISTEN_HOST:'127.0.0.1',DATA_DIR:dir,ORIGIN:'http://localhost:8080',RP_ID:'localhost',PASSWORD_LOGIN:'1',INVITE_ONLY:'0',AUDIT_LOG:'0',VITAL_SOCIAL:on},stdio:['ignore','pipe','pipe']});
  const stop=()=>new Promise(resolve=>{if(child.exitCode!==null||child.signalCode!==null)return resolve();child.once('close',resolve);child.kill()});
  let log='';child.stdout.on('data',c=>log+=c);child.stderr.on('data',c=>log+=c);
  let base;try{base='http://127.0.0.1:'+await boundPort(child,()=>log)}catch(e){await stop();throw e}
  const send=async(path,body,cookie,headers={})=>{
    const r=await fetch(base+path,{method:body===undefined?'GET':'POST',...(body!==undefined&&{body:JSON.stringify(body)}),headers:{'Content-Type':'application/json',...(cookie&&{Cookie:cookie}),...headers}});
    return {status:r.status, body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0],headers:r.headers};
  };
  return {send,stop};
}
test('real server: private profiles, public/follower feed, mutual direct messages, multi-account groups, blocking and teardown',async t=>{
  const dir=await dirFor(t);let server=await boot(dir);t.after(()=>server.stop());
  const reg=async name=>(await server.send('/api/register/password',{name,password})).cookie;
  const a=await reg('Social Alpha'),b=await reg('Social Bravo'),c=await reg('Social Charlie'),d=await reg('Social Delta');
  const act=(cookie,input,headers)=>server.send(route,input,cookie,headers),get=cookie=>server.send(route,undefined,cookie);
  check(await get(),401);assert.equal(check(await server.send('/api/config')).vital_social,undefined);
  assert.deepEqual(check(await get(a)),{profile:null});assert.equal(check(await server.send('/api/config',undefined,a)).vital_social,true);
  check(await act(a,{action:'profile',visibility:'public',bio:'a'},{'X-OpenGym-Account':'bad'}),409);
  check(await act(a,{action:'profile',visibility:'public',bio:'a'},{Origin:'https://other.invalid'}),403);
  const aid=check(await act(a,{action:'profile',visibility:'private',bio:'Alpha bio'})).profile.id;
  const bid=check(await act(b,{action:'profile',visibility:'public',bio:'Bravo bio'})).profile.id;
  const cid=check(await act(c,{action:'profile',visibility:'public',bio:''})).profile.id;
  check(await act(d,{action:'profile',visibility:'private',bio:''}));
  assert.equal(check(await get(b)).directory.some(p=>p.id===aid),false);
  check(await act(b,{action:'follow',person:aid}),404);
  const code=check(await act(a,{action:'code'})).profile.code;
  check(await act(b,{action:'followCode',code}));
  check(await act(d,{action:'followCode',code}),404);
  assert.equal(check(await get(a)).relationships[0].accepted,false);
  check(await act(b,{action:'message',person:aid,text:'no'}),404);
  check(await act(a,{action:'acceptFollow',person:bid}));
  check(await act(a,{action:'follow',person:bid}));
  check(await act(a,{action:'post',days:2,text:'private post',audience:'followers'}));
  assert.equal(check(await get(b)).feed[0].text,'private post');
  assert.equal(check(await get(c)).feed.some(x=>x.text==='private post'),false);
  check(await act(a,{action:'post',days:2,text:'private cannot publish public',audience:'public'}),400);
  check(await act(b,{action:'post',days:3,text:'public post',audience:'public'}));
  assert.equal(check(await get(d)).feed.some(x=>x.text==='public post'),true);
  check(await act(a,{action:'message',person:bid,text:'synthetic DM'}));
  assert.equal(check(await get(b)).messages[0].text,'synthetic DM');
  assert.deepEqual(check(await get(c)).messages,[]);
  check(await act(a,{action:'message',person:bid,text:'nested leak',workout:{}}),400);
  // Charlie mutual with private Alpha via explicit code and follow.
  const code2=check(await act(a,{action:'code'})).profile.code;check(await act(c,{action:'followCode',code:code2}));
  check(await act(a,{action:'acceptFollow',person:cid}));check(await act(a,{action:'follow',person:cid}));
  const room=check(await act(a,{action:'groupCreate',kind:'room',title:'Synthetic group'})).groups[0].id;
  check(await act(a,{action:'groupInvite',group:room,person:bid}));check(await act(a,{action:'groupInvite',group:room,person:cid}));
  check(await act(d,{action:'groupAccept',group:room}),404);
  check(await act(b,{action:'groupProgress',group:room,done:1,total:2}),404);
  check(await act(b,{action:'groupAccept',group:room}));check(await act(c,{action:'groupAccept',group:room}));
  check(await act(b,{action:'groupProgress',group:room,done:1,total:2}));check(await act(c,{action:'groupCheer',group:room,cheer:'nice'}));
  assert.equal(check(await get(a)).groups[0].members.length,3);assert.equal(check(await get(c)).groups[0].members.find(m=>m.person.id===bid).progress.done,1);
  assert.deepEqual(check(await get(d)).groups,[]);
  // Restart resets rate window but preserves consenting active rooms.
  await server.stop();server=await boot(dir);
  assert.equal(check(await get(b)).groups[0].members.length,3);
  const challenge=check(await act(a,{action:'groupCreate',kind:'challenge',title:'Three week challenge',days:21,goal:12})).groups.find(g=>g.kind==='challenge').id;
  check(await act(a,{action:'groupInvite',group:challenge,person:bid}));check(await act(a,{action:'groupInvite',group:challenge,person:cid}));
  check(await act(b,{action:'groupAccept',group:challenge}));check(await act(c,{action:'groupAccept',group:challenge}));
  check(await act(a,{action:'groupScore',group:challenge,days:1}));check(await act(b,{action:'groupScore',group:challenge,days:0}));
  check(await act(c,{action:'groupScore',group:challenge,days:30}),400);
  const g=check(await get(c)).groups.find(g=>g.id===challenge);assert.equal(g.goal,12);assert.equal(g.members.find(m=>m.person.id===aid).score,1);
  // Block separates users even when they share groups; no old message/feed.
  check(await act(b,{action:'block',person:aid}));
  assert.equal(check(await get(b)).groups.length,0);assert.deepEqual(check(await get(b)).messages,[]);
  assert.equal(check(await get(b)).feed.some(x=>x.text==='private post'),false);
  assert.equal(check(await get(a)).groups.find(g=>g.id===room).members.length,2);
  check(await act(b,{action:'groupAccept',group:room}),404);
  check(await act(a,{action:'groupInvite',group:room,person:bid}),404);
  check(await act(a,{action:'groupEnd',group:room}));assert.equal(check(await get(c)).groups.some(g=>g.id===room),false);
  check(await act(c,{action:'groupLeave',group:challenge}));check(await act(a,{action:'groupEnd',group:challenge}));
  check(await act(a,{action:'disable'}));assert.deepEqual(check(await get(a)),{profile:null});
  const stored=JSON.parse(await readFile(join(dir,'vital-social.json'),'utf8'));assert.equal(stored.posts.some(p=>p.text==='private post'),false);assert.equal((await stat(join(dir,'vital-social.json'))).mode&0o777,0o600);
});

test('clock and privacy: opt-in scope, one-time codes, public→private revocation, group expiry, goal badge, stale actions, deletion',async t=>{
  const dir=await dirFor(t);let at=0;
  const s=createSocialStore(dir,atomicWrite,id=>({id,name:id}),()=>at,true);
  const act=(u,x)=>check(s.run(u,x));
  const a=act('a',{action:'profile',visibility:'public',bio:''}).profile.id;
  const b=act('b',{action:'profile',visibility:'public',bio:''}).profile.id;
  act('a',{action:'follow',person:b});act('b',{action:'follow',person:a});act('a',{action:'message',person:b,text:'x'});
  act('a',{action:'post',days:1,text:'visible',audience:'public'});
  const room=act('a',{action:'groupCreate',kind:'room',title:'Room'}).groups[0].id;
  act('a',{action:'groupInvite',group:room,person:b});act('b',{action:'groupAccept',group:room});
  act('a',{action:'groupProgress',group:room,done:1,total:2});
  at+=5*60000;assert.equal(act('b').groups[0].members.find(m=>m.person.id===a).progress,undefined);
  at+=2*3600000;assert.deepEqual(act('a').groups,[]);check(s.run('a',{action:'groupProgress',group:room,done:1,total:2}),404);
  const c=act('a',{action:'groupCreate',kind:'challenge',title:'Three days',days:3,goal:1}).groups[0].id;
  act('a',{action:'groupInvite',group:c,person:b});act('b',{action:'groupAccept',group:c});
  act('a',{action:'groupScore',group:c,days:1});assert.equal(act('b').groups[0].members.find(m=>m.person.id===a).badge,true);
  act('a',{action:'profile',visibility:'private',bio:''});
  assert.deepEqual(act('b').messages,[]);assert.deepEqual(act('b').groups,[]);assert.equal(act('b').feed.some(p=>p.text==='visible'),false);
  const code=act('a',{action:'code'}).profile.code;at+=86400000;check(s.run('b',{action:'followCode',code}),404);
  at+=3*86400000;assert.deepEqual(act('a').groups,[]);
  s.remove('a');assert.equal(act('a').profile,null);
});

test('social feature disabled by default; disabling retains old records, unauthenticated and stale requests rejected',async t=>{
  const dir=await dirFor(t);let server=await boot(dir,'1');t.after(()=>server.stop());
  const user=(await server.send('/api/register/password',{name:'Off social test',password})).cookie;
  check(await server.send(route,{action:'profile',visibility:'private',bio:''},user));
  await server.stop();server=await boot(dir,'');
  check(await server.send(route,undefined,user),404);assert.equal(check(await server.send('/api/config',undefined,user)).vital_social,undefined);
  assert.equal(JSON.parse(await readFile(join(dir,'vital-social.json'),'utf8')).profiles.length,1);
  await server.stop();server=await boot(dir,'1');
  assert.equal(check(await server.send(route,undefined,user)).profile.visibility,'private');
});

test('block survives social leave and re-enrolment',async t=>{
 const d=await dirFor(t);const s=createSocialStore(d,atomicWrite,id=>({id,name:id}),Date.now,true);
 const a=check(s.run('a',{action:'profile',visibility:'public',bio:''})).profile.id;
 const b=check(s.run('b',{action:'profile',visibility:'public',bio:''})).profile.id;
 check(s.run('a',{action:'block',person:b}));
 check(s.run('b',{action:'disable'}));assert.equal(s.isBlocked('a','b'),true);
 const newB=check(s.run('b',{action:'profile',visibility:'public',bio:''})).profile.id;
 assert.notEqual(newB,b);assert.deepEqual(check(s.run('b')).directory,[]);check(s.run('b',{action:'follow',person:a}),404);
 check(s.run('a',{action:'unblock',person:newB}));assert.equal(s.isBlocked('a','b'),false);
});

test('live consent lease, minimal payload, throttling, manual replacement and expiry; revoke stops stale clients',async t=>{
 const d=await dirFor(t);let at=100_000;const s=createSocialStore(d,atomicWrite,id=>({id,name:id}),()=>at,true);
 const a=check(s.run('a',{action:'profile',visibility:'public',bio:''})).profile.id;
 const b=check(s.run('b',{action:'profile',visibility:'public',bio:''})).profile.id;
 check(s.run('a',{action:'follow',person:b}));check(s.run('b',{action:'follow',person:a}));
 const group=check(s.run('a',{action:'groupCreate',kind:'room',title:'Live'})).groups[0].id;
 const lease='1'.repeat(32),other='2'.repeat(32);
 check(s.run('a',{action:'groupInvite',person:b,group}));
 const update={action:'groupAutoProgress',group,lease,done:1,total:5};
 check(s.run('b',update),404);check(s.run('b',{action:'groupAccept',group}));
 check(s.run('b',update),409);check(s.run('b',{...update,action:'groupAutoStart',weight:30}),400);
 check(s.run('b',{...update,action:'groupAutoStart'}));
 assert.deepEqual(check(s.run('a')).groups[0].members.find(m=>m.person.id===b).progress,{done:1,total:5,expires:at+35_000});
 assert.equal(check(s.run('a')).groups[0].members.find(m=>m.person.id===b).auto,undefined);
 check(s.run('b',update),429);at+=5000;check(s.run('b',{...update,done:2}));check(s.run('b',{...update,lease:other}),409);
 check(s.run('b',{action:'groupAutoStop',group,lease}));assert.equal(check(s.run('a')).groups[0].members.find(m=>m.person.id===b).progress,undefined);
 check(s.run('b',update),409);check(s.run('b',{...update,action:'groupAutoStart'}));at+=35_000;
 assert.equal(check(s.run('a')).groups[0].members.find(m=>m.person.id===b).progress,undefined);check(s.run('b',update),409);
 check(s.run('b',{...update,action:'groupAutoStart'}));check(s.run('b',{action:'groupProgress',group,done:3,total:5}));check(s.run('b',update),409);
 check(s.run('b',{...update,action:'groupAutoStart'}));check(s.run('a',{action:'block',person:b}));check(s.run('b',update),404);
});
