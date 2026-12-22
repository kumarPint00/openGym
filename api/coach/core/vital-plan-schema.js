// Short, constrained response for local model throughput. The normal plan validator
// remains the gate; compact replies are expanded, never bypassed.
export const VITAL_PLAN_SCHEMA={
 type:'object',properties:{
  coach_contract:{type:'integer'}, name:{type:'string'},summary:{type:'string'},
  sessions:{type:'array',minItems:1,maxItems:7,items:{type:'object',properties:{
    day:{type:'integer'},name:{type:'string'},ex:{type:'array',minItems:1,maxItems:10,items:{type:'object',properties:{
      id:{type:'string'},sets:{type:'integer'},reps:{type:'integer'},sec:{type:'integer'},min:{type:'integer'},speed:{type:'number'}
    },required:['id','sets']}}
  },required:['day','name','ex']}}
 },required:['coach_contract','name','sessions']
}
export function expandVitalPlan(data,profile){
 if(!Array.isArray(data?.sessions))return data
 const week=Object.fromEntries(Array.from({length:7},(_,d)=>[d,'rest']))
 const routines=[]
 for(const [i,s] of data.sessions.entries()){
  if(!Number.isInteger(s?.day)||s.day<0||s.day>6||week[s.day]!=='rest'||typeof s.name!=='string'||!Array.isArray(s.ex))return {}
  const id='r'+(i+1);week[s.day]=id
  const ex=[]
  for(const e of s.ex){
    if(typeof e?.id!=='string'||!Number.isInteger(e?.sets)||e.sets<1||e.sets>10)return {}
    const modes=[e.reps!=null,e.sec!=null,e.min!=null].filter(Boolean).length
    if(modes!==1)return {}
    const mode=e.min!=null?'cardio':e.sec!=null?'time':'reps'
    const good=mode==='cardio'?Number.isInteger(e.min)&&e.min>0&&e.min<=180&&Number.isFinite(e.speed)&&e.speed>0:mode==='time'?Number.isInteger(e.sec)&&e.sec>=5&&e.sec<=3600:Number.isInteger(e.reps)&&e.reps>=1&&e.reps<=100
    if(!good)return {}
    ex.push({id:e.id,sets:e.sets,mode,...(mode==='cardio'?{min:e.min,speed:e.speed}:mode==='time'?{sec:e.sec}:{reps:e.reps}),
      prog:mode==='reps'?(profile?.vitalReduced?'steady':profile?.goal==='strength'?'linear':'double'):'off'})
  }
  routines.push({id,name:s.name,ex})
 }
 return {coach_contract:data.coach_contract,opengym_plan:1,name:data.name,summary:data.summary,basedOn:'Your profile, available equipment and selected training days',week,routines,customEx:[]}
}
