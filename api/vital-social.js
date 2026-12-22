import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { createWindow } from './rate-limit.js';

const DAY = 86400000;
const HOUR = 3600000;
const token = () => randomBytes(16).toString('hex');
const isToken = x => typeof x === 'string' && /^[a-f0-9]{32}$/.test(x);
const exact = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));
const int = (n,min,max) => Number.isInteger(n) && n>=min && n<=max;
const plain = (s,max) => typeof s==='string' && s.length<=max && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s);
const dayOf = at => new Date(at).toISOString().slice(0,10);
const midnight = at => Math.floor(at/DAY)*DAY;
const no = (status=404, error='Private social action unavailable.') => ({status,body:{error}});
const ok = body => ({status:200,body});
const CHEERS=['nice','keepGoing','wellDone'];
const fields=['profiles','follows','blocks','posts','messages','groups'];
const empty=()=>Object.fromEntries(fields.map(k=>[k,[]]));
const between=(x,a,b)=>x.from===a&&x.to===b||x.from===b&&x.to===a;
const blocked=(s,a,b)=>s.blocks.some(x=>between(x,a,b));
const follows=(s,a,b)=>s.follows.some(x=>x.from===a&&x.to===b&&x.accepted);
const mutual=(s,a,b)=>!blocked(s,a,b)&&follows(s,a,b)&&follows(s,b,a);
const canSee=(s,a,b)=>a===b||!blocked(s,a,b)&&(s.profiles.some(x=>x.user===b&&x.visibility==='public')||follows(s,a,b));
const peer=(x,u)=>x.from===u?x.to:x.from;
const member=(g,u)=>g.members.find(m=>m.user===u);
const joined=(g,u)=>member(g,u)?.accepted;
const groupFields=['groupAutoStart','groupAutoProgress','groupAutoStop','groupCreate','groupInvite','groupAccept','groupLeave','groupRemove','groupEnd','groupProgress','groupClear','groupCheer','groupScore'];

// Profile IDs are random social IDs, separate from account IDs; the file contains internal IDs
// but responses project only opted-in profile fields and scoped social data. One process owns it.
export function createSocialStore(dir, write, userById, now=Date.now, enabled=false) {
  const file=path.join(dir,'vital-social.json');
  const read=()=>{try{const s=JSON.parse(fs.readFileSync(file,'utf8'));if(!fields.every(k=>Array.isArray(s[k])))throw Error('bad social store');return s;}catch(e){if(e.code==='ENOENT')return empty();throw e;}};
  const save=s=>write(file,JSON.stringify(s),0o600);
  const active=u=>{const x=userById(u);return !!x&&!x.disabled};
  const profile=(s,u)=>s.profiles.find(p=>p.user===u);
  const byId=(s,id)=>s.profiles.find(p=>p.id===id)?.user;
  const card=(s,u,full=true)=>{const p=profile(s,u);return p&&{id:p.id,name:userById(u)?.name||'',...(full?{bio:p.bio,visibility:p.visibility}:{})}};
  const remove=(s,u,deleted=true)=>{
    s.profiles=s.profiles.filter(x=>x.user!==u);
    s.follows=s.follows.filter(x=>x.from!==u&&x.to!==u);
    if(deleted)s.blocks=s.blocks.filter(x=>x.from!==u&&x.to!==u);
    s.posts=s.posts.filter(x=>x.user!==u);
    s.messages=s.messages.filter(x=>x.from!==u&&x.to!==u);
    s.groups=s.groups.filter(g=>g.host!==u);
    for(const g of s.groups)g.members=g.members.filter(m=>m.user!==u);
  };
  const prune=(s,at)=>{
    for(const p of [...s.profiles])if(!active(p.user))remove(s,p.user);
    s.blocks=s.blocks.filter(b=>active(b.from)&&active(b.to));
    const exists=u=>!!profile(s,u);
    for(const p of s.profiles)if(p.code&&p.codeExpires<=at){delete p.code;delete p.codeExpires}
    s.follows=s.follows.filter(f=>exists(f.from)&&exists(f.to)&&!blocked(s,f.from,f.to)&&(f.accepted||f.expires>at));
    s.messages=s.messages.filter(m=>m.at>at-30*DAY&&mutual(s,m.from,m.to));
    s.posts=s.posts.filter(p=>exists(p.user)&&p.at>at-30*DAY);
    s.groups=s.groups.filter(g=>exists(g.host)&&g.expires>at);
    for(const g of s.groups){
      g.members=g.members.filter(m=>exists(m.user)&&(m.user===g.host||mutual(s,m.user,g.host))&&(m.accepted||m.expires>at));
      // If participants block one another, the block action removes one from their shared group.
      // Defensive check on access also fails closed on old persisted conflicts.
      const kept=[];
      for(const m of g.members){if(!kept.some(k=>blocked(s,k.user,m.user)))kept.push(m)}
      g.members=kept;
      for(const m of g.members){
        if(m.auto&&(!enabled||m.auto.expires<=at)){delete m.auto;if(m.progress?.auto)delete m.progress}
        if(m.progress&&m.progress.expires<=at)delete m.progress;
      }
    }
    return s;
  };
  const view=(s,u,at)=>{
    const me=profile(s,u);
    if(!me)return {profile:null};
    const rel=s.follows.filter(f=>f.from===u||f.to===u).map(f=>({person:card(s,peer(f,u),f.accepted),direction:f.from===u?'following':'follower',accepted:f.accepted}));
    const directory=s.profiles.filter(p=>p.user!==u&&p.visibility==='public'&&!blocked(s,u,p.user)).slice(0,100).map(p=>card(s,p.user));
    const feed=s.posts.filter(p=>!blocked(s,u,p.user)&&(p.user===u||follows(s,u,p.user)||(p.audience==='public'&&profile(s,p.user)?.visibility==='public')))
      .sort((a,b)=>b.at-a.at).slice(0,100).map(p=>({id:p.id,author:card(s,p.user),mine:p.user===u,days:p.days,text:p.text,audience:p.audience,at:p.at}));
    const groupView=g=>{
      const m=member(g,u), isHost=g.host===u;
      const show=!!m.accepted;
      return {id:g.id,kind:g.kind,title:g.title,host:card(s,g.host,false),mine:isHost,accepted:show,expires:g.expires,
        ...(g.kind==='challenge'?{goal:g.goal,start:dayOf(g.start),through:dayOf(Math.min(at,g.expires-1)),end:dayOf(g.expires-1)}:{}),
        members:show?g.members.filter(x=>x.accepted||isHost).map(x=>({person:card(s,x.user,false),accepted:!!x.accepted,own:x.user===u,
          ...(x.progress?{progress:{done:x.progress.done,total:x.progress.total,expires:x.progress.expires}}:{}),...(x.user===u&&x.auto?{auto:true}:{}),...(x.cheer?{cheer:x.cheer}:{}),
          ...(x.score!=null?{score:x.score,badge:x.score>=g.goal}:{} )})):[]};
    };
    return {profile:{...card(s,u),code:me.code||null},directory,relationships:rel,
      blocks:s.blocks.filter(x=>x.from===u&&profile(s,x.to)).map(x=>card(s,x.to,false)),
      feed,messages:s.messages.filter(x=>x.from===u||x.to===u).slice(-200).map(m=>({id:m.id,person:card(s,peer(m,u),false),mine:m.from===u,text:m.text,at:m.at})),
      groups:s.groups.filter(g=>member(g,u)).map(groupView)};
  };
  return {
    sweep(){const before=read(),str=JSON.stringify(before),s=prune(before,now());if(str!==JSON.stringify(s))save(s)},
    remove(u){const s=read();remove(s,u);save(s)},
    isBlocked(a,b){try{return blocked(read(),a,b)}catch{return true}},
    run(u,input){
      if(!enabled)return no();
      const at=now(),s=prune(read(),at);
      if(input===undefined)return ok(view(s,u,at));
      const a=input?.action;
      if(a==='profile'&&exact(input,['action','visibility','bio'])&&['private','public'].includes(input.visibility)&&plain(input.bio,240)){
        let p=profile(s,u);
        if(!p){if(s.profiles.length>=2000)return no(429,'Social profile capacity reached.');p={id:token(),user:u};s.profiles.push(p)}
        if(p.visibility==='public'&&input.visibility==='private'){
          // Public followers were not individually accepted; discard them, all public posts,
          // and dependent communications/groups on the next prune.
          s.follows=s.follows.filter(x=>x.to!==u||x.explicit===true);
          s.posts=s.posts.filter(x=>x.user!==u||x.audience!=='public');
        }
        p.visibility=input.visibility;p.bio=input.bio.trim();
      } else {
        const me=profile(s,u);if(!me)return no();
        if(a==='disable'&&exact(input,['action']))remove(s,u,false);
        else if(a==='code'&&exact(input,['action'])){me.code=token();me.codeExpires=at+DAY}
        else if(a==='closeCode'&&exact(input,['action'])){delete me.code;delete me.codeExpires}
        else if((a==='follow'||a==='followCode')&&exact(input,a==='follow'?['action','person']:['action','code'])){
          const p=a==='follow'?s.profiles.find(x=>x.id===input.person&&x.visibility==='public'):s.profiles.find(x=>x.code===input.code&&x.codeExpires>at);
          if(!p||p.user===u||blocked(s,u,p.user)||s.follows.some(x=>x.from===u&&x.to===p.user))return no();
          if(s.follows.filter(x=>x.from===u||x.to===p.user).length>=100||s.follows.length>=10000)return no(429,'Follow limit reached.');
          s.follows.push({from:u,to:p.user,accepted:a==='follow',explicit:false,expires:at+7*DAY});
          if(a==='followCode'){delete p.code;delete p.codeExpires}
        } else if(['acceptFollow','rejectFollow','unfollow','removeFollower','block','unblock'].includes(a)&&exact(input,['action','person'])&&isToken(input.person)){
          const target=byId(s,input.person);if(!target||target===u)return no();
          if(a==='block'){
            // Only an identity already visible or known in a relationship can be blocked.
            if(!canSee(s,u,target)&&!s.follows.some(x=>between(x,u,target))&&!s.groups.some(g=>member(g,u)?.accepted&&member(g,target)?.accepted))return no();
            if(!s.blocks.some(x=>x.from===u&&x.to===target)){if(s.blocks.filter(x=>x.from===u).length>=200)return no(429,'Block list full.');s.blocks.push({from:u,to:target})}
            s.follows=s.follows.filter(x=>!between(x,u,target));
            for(const g of s.groups)if(member(g,u)&&member(g,target))g.members=g.members.filter(m=>m.user!==(g.host===u?target:u));
          } else if(a==='unblock')s.blocks=s.blocks.filter(x=>!(x.from===u&&x.to===target));
          else {
            const incoming=['acceptFollow','rejectFollow','removeFollower'].includes(a);
            const f=s.follows.find(x=>incoming?x.from===target&&x.to===u:x.from===u&&x.to===target);
            if(!f||blocked(s,u,target))return no();
            if(a==='acceptFollow'){if(f.accepted)return no();f.accepted=true;f.explicit=true}
            else s.follows=s.follows.filter(x=>x!==f);
          }
        } else if(a==='post'&&exact(input,['action','days','text','audience'])&&int(input.days,0,7)&&plain(input.text,240)&&['followers','public'].includes(input.audience)){
          if(input.audience==='public'&&me.visibility!=='public')return no(400,'Enable a public profile before a public post.');
          if(s.posts.length>=10000||s.posts.filter(p=>p.user===u).length>=100)return no(429,'Post limit reached; withdraw an old post.');
          s.posts.push({id:token(),user:u,days:input.days,text:input.text.trim(),audience:input.audience,at});
        } else if(a==='withdrawPost'&&exact(input,['action','id'])&&isToken(input.id)){
          if(!s.posts.some(x=>x.user===u&&x.id===input.id))return no();s.posts=s.posts.filter(x=>x.id!==input.id);
        } else if(a==='message'&&exact(input,['action','person','text'])&&isToken(input.person)&&plain(input.text,500)&&input.text.trim()){
          const target=byId(s,input.person);if(!target||!mutual(s,u,target))return no();
          if(s.messages.length>=20000||s.messages.filter(m=>between(m,u,target)).length>=200)return no(429,'Message history full; withdraw old messages.');
          s.messages.push({id:token(),from:u,to:target,text:input.text.trim(),at});
        } else if(a==='withdrawMessage'&&exact(input,['action','id'])&&isToken(input.id)){
          if(!s.messages.some(x=>x.from===u&&x.id===input.id))return no();s.messages=s.messages.filter(x=>x.id!==input.id);
        } else if(groupFields.includes(a)){
          const result=groupAction(s,u,input,at,byId);
          if(result)return result;
        } else return no(400,'Invalid social action.');
      }
      const next=prune(s,at);save(next);return ok(view(next,u,at));
    }
  };
}

function groupAction(s,u,x,at,byId){
  const a=x.action;
  if(a==='groupCreate'){
    const challenge=x.kind==='challenge';
    if(!exact(x,challenge?['action','kind','title','days','goal']:['action','kind','title'])||!['room','challenge'].includes(x.kind)||!plain(x.title,60)||!x.title.trim()||(challenge&&(!int(x.days,3,30)||!int(x.goal,1,x.days))))return no(400,'Invalid group configuration.');
    if(s.groups.length>=1000||s.groups.filter(g=>g.host===u).length>=5)return no(429,'Group limit reached.');
    const start=challenge?midnight(at):at;
    s.groups.push({id:token(),host:u,kind:x.kind,title:x.title.trim(),start,expires:challenge?start+x.days*DAY:at+2*HOUR,...(challenge?{goal:x.goal}:{}),members:[{user:u,accepted:true}]});
    return;
  }
  const extra=a==='groupInvite'||a==='groupRemove'?['person']:['groupAutoStart','groupAutoProgress'].includes(a)?['lease','done','total']:a==='groupAutoStop'?['lease']:a==='groupProgress'?['done','total']:a==='groupCheer'?['cheer']:a==='groupScore'?['days']:[];
  if(!exact(x,['action','group',...extra])||!isToken(x.group))return no(400,'Invalid group action.');
  const g=s.groups.find(g=>g.id===x.group), m=g&&member(g,u);
  if(!g||!m)return no();
  if(a==='groupEnd'){if(g.host!==u)return no();s.groups=s.groups.filter(x=>x!==g);return}
  if(a==='groupLeave'){if(g.host===u)return no(400,'A host must end their group.');g.members=g.members.filter(x=>x!==m);return}
  if(a==='groupAccept'){
    if(m.accepted||g.members.some(n=>n.accepted&&blocked(s,u,n.user)))return no();
    m.accepted=true;delete m.expires;return;
  }
  if(!m.accepted)return no();
  if(a==='groupInvite'||a==='groupRemove'){
    const target=byId(s,x.person);if(g.host!==u||!target||target===u)return no();
    if(a==='groupRemove'){if(!member(g,target))return no();g.members=g.members.filter(x=>x.user!==target);return}
    if(!mutual(s,u,target)||member(g,target)||g.members.some(n=>blocked(s,target,n.user)))return no();
    if(g.members.length>=12)return no(429,'Group full (12 participants).');
    g.members.push({user:target,accepted:false,expires:Math.min(g.expires,at+(g.kind==='room'?15*60000:DAY))});
  } else if(a==='groupAutoStart'&&g.kind==='room'&&isToken(x.lease)&&int(x.total,1,200)&&int(x.done,0,x.total)){
    m.auto={lease:x.lease,expires:Math.min(g.expires,at+35_000),last:at};
    m.progress={done:x.done,total:x.total,expires:m.auto.expires,auto:true};
  } else if(a==='groupAutoProgress'&&g.kind==='room'&&isToken(x.lease)&&int(x.total,1,200)&&int(x.done,0,x.total)){
    if(!m.auto||m.auto.lease!==x.lease)return no(409,'Live sharing is no longer active.');
    if(at-m.auto.last<5000)return no(429,'Wait before refreshing live progress.');
    m.auto={lease:x.lease,expires:Math.min(g.expires,at+35_000),last:at};
    m.progress={done:x.done,total:x.total,expires:m.auto.expires,auto:true};
  } else if(a==='groupAutoStop'&&g.kind==='room'&&isToken(x.lease)){
    if(!m.auto||m.auto.lease!==x.lease)return no(409,'Live sharing is no longer active.');
    delete m.auto;if(m.progress?.auto)delete m.progress;
  } else if(a==='groupProgress'&&g.kind==='room'&&int(x.total,1,200)&&int(x.done,0,x.total)){delete m.auto;m.progress={done:x.done,total:x.total,expires:Math.min(g.expires,at+5*60000)};}
  else if(a==='groupCheer'&&g.kind==='room'&&CHEERS.includes(x.cheer))m.cheer=x.cheer;
  else if(a==='groupScore'&&g.kind==='challenge'&&int(x.days,0,Math.floor((midnight(at)-g.start)/DAY)+1))m.score=x.days;
  else if(a==='groupClear'){delete m.auto;delete m.progress;delete m.cheer;delete m.score}
  else return no(400,'Invalid group update.');
}

export function socialRoutes({store,json,readBody,readSession,wrongAccount,mismatch}){
  const reads=createWindow({max:60,windowMs:60000}),writes=createWindow({max:25,windowMs:60000});
  const handle=async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    const user=readSession(req);if(!user)return json(res,401,{error:'not signed in'});
    if(wrongAccount(req,user))return json(res,409,mismatch);
    const write=req.method==='POST';
    if((write?writes:reads).take(user.id))return json(res,429,{error:'Please wait before making another change.'});
    const input=write?await readBody(req,{maxBytes:2048}):undefined;
    if(readSession(req)!==user)return json(res,401,{error:'not signed in'});
    try{const result=store.run(user.id,input);return json(res,result.status,result.body)}
    catch{return json(res,503,{error:'Private social storage unavailable.'})}
  };
  return {
    'GET /api/vital/social': handle,
    'POST /api/vital/social': handle,
  };
}
