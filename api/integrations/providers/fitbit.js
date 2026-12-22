// Google Health API v4 (Fitbit successor; legacy Fitbit API switched off 2026-11-02).
// Keep the provider ID for import history/connection migration, but never send old tokens
// to Google. Owner-only opt-in, no location scope, no automatic health writes.
import {localTime} from './strava.js';
const BASE='https://health.googleapis.com/v4/users/me/dataTypes/';
const IDENTITY='https://health.googleapis.com/v4/users/me/identity';
const TOKEN='https://oauth2.googleapis.com/token';
const AUTH='https://accounts.google.com/o/oauth2/v2/auth';
const PREFIX='https://www.googleapis.com/auth/googlehealth.';
export const SCOPES={activity:'activity_and_fitness.readonly',sleep:'sleep.readonly',nutrition:'nutrition.readonly',weight:'health_metrics_and_measurements.readonly',upload:'activity_and_fitness.writeonly'};
const day=ms=>new Date(ms).toISOString().slice(0,10);
const problem=(status,message,code='vendor')=>Object.assign(new Error(message),{status,code});
const finite=v=>typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v));
const seconds=v=>typeof v==='string'&&/^-?\d+(?:\.\d+)?s$/.test(v)?Number(v.slice(0,-1)):NaN;
const instant=v=>typeof v==='string'&&/(?:Z|[+-]\d\d:\d\d)$/.test(v)?Date.parse(v):NaN;
const number=(v,max)=>finite(v)&&Number(v)>=0&&Number(v)<=max?Number(v):null;
function civil(ts,offset) {
 const ms=instant(ts),s=seconds(offset);
 return Number.isFinite(ms)&&Math.abs(s)<=18*3600?day(ms+s*1000):null;
}
function sleepMetrics(row,days) {
 const s=row.sleep, d=civil(s?.interval?.endTime,s?.interval?.endUtcOffset);
 if(!d||!days(d)||s.metadata?.processed===false)return [];
 const min=number(s.summary?.minutesAsleep,1440);if(min===null)return [];
 const result=[{date:d,type:'sleep session',value:min,unit:'min'}];
 for(const a of Array.isArray(s.summary?.stagesSummary)?s.summary.stagesSummary:[]) {
  const v=number(a.minutes,1440);if(v!==null&&['AWAKE','LIGHT','DEEP','REM','ASLEEP','RESTLESS'].includes(a.type)) result.push({date:d,type:'sleep '+a.type.toLowerCase(),value:v,unit:'min'});
 }
 return result;
}
function activity(row,days) {
 const a=row.exercise,i=a?.interval,start=instant(i?.startTime),end=instant(i?.endTime),d=civil(i?.startTime,i?.startUtcOffset);
 const id=row.dataPointName||row.name;
 if(typeof id!=='string'||!id||id.length>256||!d||!days(d)||!(end>start)||typeof a.exerciseType!=='string')return null;
 const km=number(a.metricsSummary?.distanceMillimeters,2e9);
 return {id,name:String(a.displayName||a.exerciseType.replaceAll('_',' ')),sport:a.exerciseType.replaceAll('_',' '),date:d,start,seconds:(end-start)/1000,...(km!==null?{km:km/1e6}:{})};
}
function nutritionMetrics(rows,days) {
 const out=new Map();
 for(const row of rows) {
  const a=row.nutritionLog||row.hydrationLog,d=civil(a?.interval?.startTime,a?.interval?.startUtcOffset);if(!d||!days(d))continue;
  const nutrients=Array.isArray(a.nutrients)?a.nutrients:[];
  const values=row.nutritionLog?[['calories',a.energy?.kcal,'kcal',100000],['protein',nutrients.find(n=>n?.nutrient==='PROTEIN')?.quantity?.grams,'g',100000],['carbohydrates',a.totalCarbohydrate?.grams,'g',100000],['fat',a.totalFat?.grams,'g',100000]]:[['water',a.amountConsumed?.milliliters,'ml',100000]];
  for(const [type,value,unit,max] of values){const v=number(value,max);if(v!==null){const key=d+':'+type;const old=out.get(key);out.set(key,{date:d,type,value:Math.round(((old?.value||0)+v)*100)/100,unit});}}
 }
 return [...out.values()];
}
function bodyMetric(row,days) {
 const b=row.weight||row.bodyFat,d=civil(b?.sampleTime?.physicalTime,b?.sampleTime?.utcOffset);if(!d||!days(d))return null;
 const type=row.weight?'weight':'body fat',v=number(row.weight?b.weightGrams:b.percentage,row.weight?500000:100);
 if(v===null)return null;
 return {date:d,type,value:row.weight?v/1000:v,unit:row.weight?'kg':'%'};
}
function uploadedWorkout(w) {
 const start=instant(w?.startedAt),end=instant(w?.endedAt);
 if(!(end>start)||end-start>86400_000)return null;
 const zone=w.timeZone;if(!zone)return null; // no guessed local date on old records
 let startLocal,endLocal;try{startLocal=localTime(start,zone);endLocal=localTime(end,zone);}catch{return null;}
 const strength=(w.exercises||[]).some(e=>(e.sets||[]).some(s=>s.reps>0||s.sides?.left?.reps>0||s.sides?.right?.reps>0));
 const names=(w.exercises||[]).map(e=>String(e.name||'')).join(' ');
 const type=strength?'STRENGTH_TRAINING':/run|jog|treadmill/i.test(names)?'RUNNING':/bike|cycl/i.test(names)?'BIKING':/walk/i.test(names)?'WALKING':'WORKOUT';
 const offset=(local,ms)=>Math.round((Date.parse(local+'Z')-Math.floor(ms/1000)*1000)/1000)+'s';
 const distance=(w.exercises||[]).flatMap(e=>e.sets||[]).reduce((sum,s)=>sum+(number(s.distanceKm,500)||0),0);
 return {startLocal,exercise:{interval:{startTime:new Date(start).toISOString(),endTime:new Date(end).toISOString(),startUtcOffset:offset(startLocal,start),endUtcOffset:offset(endLocal,end)},exerciseType:type,displayName:String(w.name||type.replaceAll('_',' ')).slice(0,80),metricsSummary:!strength&&distance>0&&type!=='WORKOUT'?{distanceMillimeters:Math.round(distance*1e6)}:{}}};
}
export function fitbitProvider({env,fetchFn,now=Date.now}) {
 const client=env.GOOGLE_HEALTH_CLIENT_ID,secret=env.GOOGLE_HEALTH_CLIENT_SECRET,owner=String(env.FITBIT_PERSONAL_OWNER_ID||'').trim();
 const allowUpload=env.GOOGLE_HEALTH_ALLOW_WORKOUT_UPLOAD==='1';
 const requested=Object.entries(SCOPES).filter(([key])=>key!=='upload'||allowUpload);
 const granted=(t)=>requested.filter(([,scope])=>String(t.scope||'').split(/\s+/).includes(PREFIX+scope)).map(([key])=>key);
 const ensureGoogle=info=>{if(info?.api!=='google-health-v4')throw problem(409,'The legacy Fitbit API is retired. Reconnect with Google Health.','reconnect');};
 const token=async fields=>{
  const r=await fetchFn(TOKEN,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({client_id:client,client_secret:secret,...fields}).toString()});
  if(r.status!==200)throw problem(r.status===429?429:502,'Google Health authorization failed ('+r.status+').','reconnect');
  const t=await r.json();if(typeof t.access_token!=='string'||!t.access_token)throw problem(502,'Google Health did not return usable tokens.','reconnect');
  return t;
 };
 async function getIdentity(accessToken){
  const r=await fetchFn(IDENTITY,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+accessToken,Accept:'application/json'}});
  if(r.status!==200)throw problem(r.status===400?409:r.status===429?429:502,'Google Health account not linked or identity could not be verified. Sign into the Google Health app, then retry.','reconnect');
  const identity=await r.json();
  if(typeof identity.healthUserId!=='string'||!/^[A-Za-z0-9-]{1,63}$/.test(identity.healthUserId))throw problem(502,'Google Health did not return a valid linked account identity.','reconnect');
  return identity.healthUserId;
 }
 const storeTokens=(t,reseal)=>reseal({access:t.access_token,...(typeof t.refresh_token==='string'&&t.refresh_token?{refresh:t.refresh_token}:{}),expires:String(now()+Math.min(Number(t.expires_in)||3600,86400)*1000)});
 async function access(reveal,reseal,force=false){
  if(!force&&reveal('access')&&Number(reveal('expires'))-now()>120000)return reveal('access');
  if(!reveal('refresh'))throw problem(409,'Reconnect Google Health to grant offline access.','reconnect');
  const t=await token({grant_type:'refresh_token',refresh_token:reveal('refresh')});storeTokens(t,reseal);return t.access_token;
 }
 async function call(path,reveal,reseal,{method='GET',body}={}){
  const make=a=>fetchFn(BASE+path,{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+a,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  let r=await make(await access(reveal,reseal));if(r.status===401)r=await make(await access(reveal,reseal,true));
  if(r.status!==200&&r.status!==201)throw problem(r.status===429?429:502,'Google Health API refused the request ('+r.status+').',r.status===403?'scope':'vendor');
  return r.json();
 }
 const pathOf=(type,field,from,to,reconcile=false,onlyOwn=false)=>({type,filter:field+' >= "'+from+'" AND '+field+' < "'+to+'"',reconcile,onlyOwn});
 async function pages(q,reveal,reseal,size,maxPages=4){
  const rows=[],seen=new Set();let pageToken='',truncated=false;
  for(let i=0;i<maxPages;i++){
   const params=new URLSearchParams({filter:q.filter,pageSize:String(size),...(pageToken?{pageToken}:{}),...(q.onlyOwn?{dataSourceFamily:'users/me/dataSourceFamilies/self-sources'}:{})});
   const data=await call(q.type+'/dataPoints'+(q.reconcile?':reconcile':'')+'?'+params,reveal,reseal);
   if(!Array.isArray(data.dataPoints))throw problem(502,'Google Health returned an invalid data list.');
   for(const r of data.dataPoints.slice(0,size)){const id=r.name||r.dataPointName;if(id&&seen.has(id))continue;if(id)seen.add(id);rows.push(r);}
   pageToken=typeof data.nextPageToken==='string'&&data.nextPageToken.length<=2048?data.nextPageToken:'';
   if(!pageToken)break;
   truncated=i===maxPages-1;
  }
  return {rows,truncated};
 }
 return {id:'fitbit',kind:'oauth',category:'health',events:['workout.finished'],env:['GOOGLE_HEALTH_CLIENT_ID','GOOGLE_HEALTH_CLIENT_SECRET','FITBIT_PERSONAL_OWNER_ID'],configured:()=>!!client&&!!secret&&!!owner,owner,max:1,rate:{capacity:10,refillMs:6000},connRate:{capacity:3,refillMs:60000},
  authorizeUrl({state,redirectUri}){return AUTH+'?'+new URLSearchParams({client_id:client,response_type:'code',scope:requested.map(([,s])=>PREFIX+s).join(' '),access_type:'offline',prompt:'consent',redirect_uri:redirectUri,state}).toString();},
  async callback(q,{redirectUri,previous,revealPrevious}={}){
   if(q.error||!q.code||!redirectUri)throw problem(400,'Google Health sign-in was not completed.','denied');
   const t=await token({grant_type:'authorization_code',code:String(q.code).slice(0,1000),redirect_uri:redirectUri});
   const scopes=granted(t);
   if(!scopes.includes('activity'))throw problem(403,'Allow Google Health activity read access.','scope');
   if(typeof t.refresh_token!=='string'||!t.refresh_token)throw problem(409,'Google Health offline access was not granted. Reconnect.','reconnect');
   const account=await getIdentity(t.access_token);
   if(previous?.info?.api==='google-health-v4'&&revealPrevious?.('account')!==account)throw problem(409,'This is a different Google Health account. Disconnect the existing account before connecting another.','reconnect');
   let secrets;storeTokens(t,v=>{secrets=v;});secrets.account=account;
   return {label:'Fitbit / Google Health',info:{api:'google-health-v4',scopes:scopes.join(' '),upload:'off'},events:[],secrets};
  },
  update(input,rec){
   const patch={};if(typeof input.paused==='boolean')patch.paused=input.paused;
   if(typeof input.upload==='boolean'){ensureGoogle(rec.info);if(input.upload&&(!allowUpload||!String(rec.info.scopes).split(' ').includes('upload')||input.consent!==true))throw problem(400,'Confirm workout upload and grant Google Health write access.','scope');patch.info={...rec.info,upload:input.upload?'on':'off'};patch.events=input.upload?['workout.finished']:[];}return patch;
  },
  async pull(reveal,{reseal,info},{days,activityOnly=false}){
   ensureGoogle(info);const scopes=String(info.scopes||'').split(' ');
   const from=day(now()-(days-1)*86400000),to=day(now()+86400000),within=d=>d>=from&&d<to;
   const list=await pages(pathOf('exercise','exercise.interval.civil_start_time',from,to,true),reveal,reseal,25);
   const activities=list.rows.map(row=>activity(row,within)).filter(Boolean);
   const health=[];let truncated=list.truncated;
   if(activityOnly)return {activities,health,truncated};
   if(scopes.includes('sleep')){
    const sleep=await pages(pathOf('sleep','sleep.interval.civil_end_time',from,to,true),reveal,reseal,25);truncated||=sleep.truncated;
    for(const r of sleep.rows)health.push(...sleepMetrics(r,within));
   }
   if(scopes.includes('nutrition')){
    // Only actual logged items contribute; absent values stay absent, including no-record days.
    const nutrition=await pages(pathOf('nutrition-log','nutrition_log.interval.civil_start_time',from,to,true),reveal,reseal,100);
    const water=await pages(pathOf('hydration-log','hydration_log.interval.civil_start_time',from,to,true),reveal,reseal,100);
    truncated||=nutrition.truncated||water.truncated;
    health.push(...nutritionMetrics([...nutrition.rows,...water.rows],within));
   }
   if(scopes.includes('weight')){
    for(const [type,field] of [['weight','weight'],['body-fat','body_fat']]){
     const list=await pages(pathOf(type,field+'.sample_time.civil_time',from,to,true),reveal,reseal,100);truncated||=list.truncated;
     health.push(...list.rows.map(r=>bodyMetric(r,within)).filter(Boolean));
    }
   }
   return {activities,health,truncated};
  },
  async deliver(job,reveal,{reseal,info}){
   try{
    ensureGoogle(info);
    if(job.ev==='test'){const account=await getIdentity(await access(reveal,reseal));if(account!==reveal('account'))throw problem(409,'Connected Google Health account changed. Reconnect.','reconnect');return{ok:true,status:200};}
    if(info.upload!=='on'||!allowUpload||!String(info.scopes).split(' ').includes('upload'))return{ok:true,status:0};
    const made=uploadedWorkout(job.payload?.data?.workout);if(!made)return{ok:false,retry:false,code:'session',msg:'No complete dated workout with a device timezone; nothing uploaded.'};
    // Prior outbox attempt may have succeeded before a crash. Check own source and exact
    // interval before posting. Do not retry a write with an ambiguous result automatically.
    const {exercise,startLocal}=made;
    const endLocal=new Date(Date.parse(startLocal+'Z')+1000).toISOString().slice(0,19);
    const prior=await pages(pathOf('exercise','exercise.interval.civil_start_time',startLocal,endLocal,false,true),reveal,reseal,25,1);
    if(prior.rows.some(r=>r.exercise?.exerciseType===exercise.exerciseType&&instant(r.exercise?.interval?.startTime)===instant(exercise.interval.startTime)&&instant(r.exercise?.interval?.endTime)===instant(exercise.interval.endTime)))return{ok:true,status:200};
    if(prior.truncated)return{ok:false,retry:false,code:'duplicate-check',msg:'Could not finish the duplicate check; nothing uploaded.'};
    const op=await call('exercise/dataPoints',reveal,reseal,{method:'POST',body:{dataSource:{recordingMethod:'MANUALLY_ENTERED',platform:'GOOGLE_WEB_API'},exercise}});
    if(op.done===true&&!op.error&&typeof op.response?.name==='string')return{ok:true,status:201};
    return{ok:false,retry:false,code:'unconfirmed',msg:'Google Health did not confirm creation. Check your Google Health log before retrying.'};
   }catch(e){return{ok:false,retry:false,code:e.code||'vendor',msg:e.message||'Google Health delivery unconfirmed.'};}
  }
 };
}
