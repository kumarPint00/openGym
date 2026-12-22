// Official Garmin Connect Personal API, non-commercial private owner use, pull-only.
// Swagger: https://developer.garmin.com/gc-developer-program/personal/swagger-docs/
const BASE='https://personal.connectapi.garmin.com';
const date=ms=>new Date(ms).toISOString().slice(0,10);
const problem=(status,message,code='vendor')=>Object.assign(new Error(message),{status,code});
const metric=(d,type,v,unit)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&v!=null&&Number.isFinite(Number(v))&&Number(v)>=0?{date:d,type,value:Number(v),unit}:null;
export function garminProvider({env,fetchFn,now=Date.now}){
 const owner=String(env.GARMIN_PERSONAL_OWNER_ID||'').trim();
 const getToken=async (reveal,reseal,force=false)=>{
  if(!force&&reveal('access')&&Number(reveal('expires'))>now()+120000)return reveal('access');
  const r=await fetchFn(BASE+'/personalapitoken-service/personal-api/personal-api-key/token',{method:'POST',redirect:'error',headers:{Authorization:'ApiKey '+reveal('key'),Accept:'application/json'},signal:AbortSignal.timeout(15000)});
  if(r.status!==200)throw problem(r.status===429?429:502,'Garmin could not authorize this personal key ('+r.status+').','reconnect');
  const t=await r.json(),a=t.access_token;
  if(typeof a!=='string')throw problem(502,'Garmin did not return an access token.');
  reseal({access:a,expires:String(now()+Math.min(Number(t.expires_in)||86400,86400)*1000)});return a;
 };
 const get=async(path,reveal,reseal)=>{
  const request=a=>fetchFn(BASE+path,{headers:{Authorization:'Bearer '+a,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
  let r=await request(await getToken(reveal,reseal));if(r.status===401)r=await request(await getToken(reveal,reseal,true));
  if(r.status!==200)throw problem(r.status===429?429:502,'Garmin data request failed ('+r.status+').');
  return r.json();
 };
 return {id:'garmin',kind:'apikey',category:'health',events:[],env:['GARMIN_PERSONAL_OWNER_ID'],configured:()=>!!owner,owner,max:1,rate:{capacity:3,refillMs:10000},connRate:{capacity:1,refillMs:60000},
  connect(input){const key=String(input.key||'').trim();if(input.consent!==true||!key||key.length>1024||/\s/.test(key))throw problem(400,'Provide your own Personal API key and confirm personal use.');return{label:'Garmin Connect Personal',events:[],info:{mode:'personal read-only'},secrets:{key}};},
  update(input){return typeof input.paused==='boolean'?{paused:input.paused}:{};},
  async pull(reveal,{reseal},{days,activityOnly=false}){
   const from=date(now()-(days-1)*86400000),to=date(now());
   const list=await get('/activitylist-service/activities/search/activities?'+new URLSearchParams({start:'0',limit:'100',startDate:from,endDate:to}),reveal,reseal);
   if(!Array.isArray(list))throw problem(502,'Garmin returned an invalid activity list.');
   const activities=list.slice(0,100).map(a=>({id:a.activityId,name:a.activityName,sport:a.activityType?.typeKey,start:Date.parse(String(a.startTimeGMT||'').replace(' ','T').replace(/Z?$/,'Z')),date:String(a.startTimeLocal||'').slice(0,10),seconds:a.duration,km:Number(a.distance)/1000}));
   if(activityOnly)return {activities,health:[],truncated:list.length>=100};
   const sleep=await get('/sleep-service/sleep/dailySleepSummariesByDate?'+new URLSearchParams({startDate:from,endDate:to}),reveal,reseal);
   const steps=await get('/usersummary-service/stats/steps/daily/'+from+'/'+to,reveal,reseal);
   const health=[...(Array.isArray(sleep)?sleep.slice(0,31).map(a=>metric(a.calendarDate,'sleep',a.sleepTimeSeconds==null?null:a.sleepTimeSeconds/60,'min')):[]),...(Array.isArray(steps)?steps.slice(0,31).map(a=>metric(a.calendarDate,'steps',a.totalSteps,'steps')):[])].filter(Boolean);
   return{activities,health,truncated:list.length>=100};
  },
  async deliver(job,reveal,{reseal}){if(job.ev!=='test')return{ok:false,retry:false,msg:'Garmin Personal API is read-only.'};try{await getToken(reveal,reseal,true);return{ok:true,status:200}}catch(e){return{ok:false,retry:false,msg:e.message,code:e.code}}}
 };
}
