// Fitbit Web API, scoped personal OAuth. Never follows vendor-provided links or sends a token
// beyond the fixed API host. Logs and health summaries are capped; no secrets in response.
import { localTime } from './strava.js';
const BASE='https://api.fitbit.com';
const TOKEN=BASE+'/oauth2/token';
const AUTH='https://www.fitbit.com/oauth2/authorize';
const SCOPES=['activity','sleep','nutrition','weight'];
const date=ms=>new Date(ms).toISOString().slice(0,10);
const problem=(status,message,code='vendor')=>Object.assign(new Error(message),{status,code});
const metric=(d,type,v,unit)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Number(v))&&v!=null&&Number(v)>=0?{date:d,type,value:Number(v),unit}:null;
export function fitbitProvider({env,fetchFn,now=Date.now}){
 const client=env.FITBIT_CLIENT_ID, secret=env.FITBIT_CLIENT_SECRET, owner=String(env.FITBIT_PERSONAL_OWNER_ID||'').trim();
 const token=async fields=>{
  const r=await fetchFn(TOKEN,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Basic '+Buffer.from(client+':'+secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams(fields).toString()});
  if(r.status!==200) throw problem(r.status===429?429:502,'Fitbit authorization failed ('+r.status+').','reconnect');
  const t=await r.json();
  if(typeof t.access_token!=='string'||typeof t.refresh_token!=='string') throw problem(502,'Fitbit did not provide usable tokens.');
  return t;
 };
 const storeTokens=(t,reseal)=>reseal({access:t.access_token,refresh:t.refresh_token,expires:String(now()+Math.min(Number(t.expires_in)||3600,86400)*1000)});
 async function access(reveal,reseal,force=false){
  if(!force&&reveal('access')&&Number(reveal('expires'))-now()>120000) return reveal('access');
  const t=await token({grant_type:'refresh_token',refresh_token:reveal('refresh')});storeTokens(t,reseal);return t.access_token;
 }
 async function call(path,reveal,reseal,{method='GET',body}={}){
  const make=a=>fetchFn(BASE+path,{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+a,Accept:'application/json','Accept-Language':'en_GB',...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{})},...(body?{body:new URLSearchParams(body).toString()}:{})});
  let r=await make(await access(reveal,reseal));
  if(r.status===401) r=await make(await access(reveal,reseal,true));
  if(r.status!==200&&r.status!==201) throw problem(r.status===429?429:502,'Fitbit API refused the request ('+r.status+').',r.status===403?'scope':'vendor');
  return r.json();
 }
 return {id:'fitbit',kind:'oauth',category:'health',events:['workout.finished'],env:['FITBIT_CLIENT_ID','FITBIT_CLIENT_SECRET','FITBIT_PERSONAL_OWNER_ID'],configured:e=>!!e.FITBIT_CLIENT_ID&&!!e.FITBIT_CLIENT_SECRET&&!!owner,owner,max:1,rate:{capacity:10,refillMs:6000},connRate:{capacity:3,refillMs:60000},
  authorizeUrl({state,redirectUri}) {return AUTH+'?'+new URLSearchParams({client_id:client,response_type:'code',scope:SCOPES.join(' '),redirect_uri:redirectUri,state}).toString();},
  async callback(q,{redirectUri}={}){
   if(q.error||!q.code||!redirectUri)throw problem(400,'Fitbit sign-in was not completed.','denied');
   const t=await token({grant_type:'authorization_code',code:String(q.code).slice(0,500),redirect_uri:redirectUri});
   const scopes=String(t.scope||'').split(/\s+/).filter(s=>SCOPES.includes(s));
   if(!scopes.includes('activity'))throw problem(403,'Allow Fitbit activity access.','scope');
   let secrets;storeTokens(t,v=>{secrets=v;});
   return {label:'Fitbit personal',info:{scopes:scopes.join(' '),upload:'off'},events:[],secrets};
  },
  update(input,rec){const patch={};if(typeof input.paused==='boolean')patch.paused=input.paused;if(typeof input.upload==='boolean'){patch.info={...rec.info,upload:input.upload?'on':'off'};patch.events=input.upload?['workout.finished']:[];}return patch;},
  async pull(reveal,{reseal,info},{days,activityOnly=false}){
   const from=date(now()-(days-1)*86400_000),to=date(now());
   const scopes=String(info.scopes||'').split(' ');
   const list=await call('/1/user/-/activities/list.json?'+new URLSearchParams({afterDate:from,sort:'asc',offset:'0',limit:'100'}),reveal,reseal);
   if(!Array.isArray(list.activities))throw problem(502,'Fitbit returned no activity list.');
   const activities=list.activities.slice(0,100).map(a=>({id:a.logId,name:a.activityName,sport:a.activityName,date:String(a.startTime||'').slice(0,10),start:/[+-]\d\d:?\d\d$|Z$/.test(a.startTime||'')?Date.parse(a.startTime):NaN,seconds:Number(a.duration)/1000,km:a.distanceUnit==='Kilometer'?Number(a.distance):a.distanceUnit==='Mile'?Number(a.distance)*1.609344:undefined}));
   const health=[];
   if(activityOnly) return {activities,health,truncated:list.activities.length>=100};
   if(scopes.includes('sleep')){
    const data=await call('/1.2/user/-/sleep/date/'+from+'/'+to+'.json',reveal,reseal);
    for(const a of (data.sleep||[]).slice(0,60)) {const r=metric(a.dateOfSleep,'sleep',a.minutesAsleep,'min');if(r)health.push(r);}
   }
   if(scopes.includes('weight')){
    const body=await call('/1/user/-/body/log/weight/date/'+from+'/'+to+'.json',reveal,reseal);
    for(const a of (body.weight||[]).slice(0,60)){const r=metric(a.date,'weight',a.weight,'kg');if(r)health.push(r);}
    const fats=await call('/1/user/-/body/log/fat/date/'+from+'/'+to+'.json',reveal,reseal);
    for(const a of (fats.fat||[]).slice(0,60)){const r=metric(a.date,'body fat',a.fat,'%');if(r)health.push(r);}
   }
   if(scopes.includes('nutrition')){
    const food=await call('/1/user/-/foods/log/caloriesIn/date/'+from+'/'+to+'.json',reveal,reseal);
    for(const a of (food['foods-log-caloriesIn']||[]).slice(0,31)){const r=metric(a.dateTime,'calories',a.value,'kcal');if(r)health.push(r);}
    const water=await call('/1/user/-/foods/log/water/date/'+from+'/'+to+'.json',reveal,reseal);
    for(const a of (water['foods-log-water']||[]).slice(0,31)){const r=metric(a.dateTime,'water',a.value,'ml');if(r)health.push(r);}
   }
   return {activities,health,truncated:list.activities.length>=100};
  },
  async deliver(job,reveal,{reseal,info}){
   try{
    if(job.ev==='test'){await access(reveal,reseal,true);return{ok:true,status:200};}
    if(info.upload!=='on')return{ok:true,status:0};
    const w=job.payload?.data?.workout;if(!(w?.durationMin>0)||!w.startedAt)return{ok:true,status:0};
    const t=localTime(Date.parse(w.startedAt),w.timeZone||'UTC');
    // Use an official Fitbit activity ID, not an invented calorie estimate. Search the
    // vendor's own activity taxonomy and only post a known exact category.
    const list=await call('/1/activities.json',reveal,reseal);
    const all=[];
    const walk=(v,depth=0)=>{if(!v||typeof v!=='object'||depth>8||all.length>5000)return;if(Number.isInteger(v.id)&&typeof v.name==='string')all.push(v);for(const k of ['categories','activities','subCategories'])if(Array.isArray(v[k]))for(const x of v[k].slice(0,1000))walk(x,depth+1);};
    walk(list);
    const names=(w.exercises||[]).map(e=>String(e.name||'')).join(' ');
    const strength=(w.exercises||[]).some(e=>(e.sets||[]).some(s=>s.reps>0));
    const terms=strength?['weight lifting','weight training','strength training','weights']:/run|jog|treadmill/i.test(names)?['running','run','treadmill']:/bike|cycl/i.test(names)?['bicycling','cycling','bike']:/walk/i.test(names)?['walking','walk']:['workout','exercise'];
    const kind=terms.map(name=>all.find(x=>x.name.toLowerCase()===name)).find(Boolean);
    if(!kind)return {ok:false,retry:false,code:'activity-type',msg:'Fitbit has no matching activity type; nothing was uploaded.'};
    await call('/1/user/-/activities.json',reveal,reseal,{method:'POST',body:{activityId:String(kind.id),date:t.slice(0,10),startTime:t.slice(11,16),durationMillis:Math.round(w.durationMin*60000)}});
    return{ok:true,status:201};
   }catch(e){return{ok:false,retry:e.status===429,retryAfterMs:600000,code:e.code||'vendor',msg:e.message||'Fitbit delivery failed.'};}
  }
 };
}
