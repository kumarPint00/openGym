// A full Coach intake, not a text classifier posing as a generative AI. Nothing is sent
// merely by building this draft; the existing Coach consent and proposal screen govern it.
const goals={basics:'general',strength:'strength',muscle:'muscle',fitness:'general','fat-loss':'fatloss'}
const levels={beginner:'new',intermediate:'regular',advanced:'advanced'}
const gear={bodyweight:['body weight'],dumbbells:['body weight','dumbbell'],gym:['body weight','dumbbell','barbell','cable','leverage machine','sled machine','smith machine','kettlebell']}
const limits={squat:'squats and lunges',hinge:'hip hinges and bridges',push:'pressing',pull:'pulling and upper back',core:'core work',bonus:'accessory exercises'}
const bounded=(v,min,max)=>v!==''&&v!=null&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):null
const word=(v,allowed)=>allowed.includes(v)?v:null
export function toCoachIntake(profile,description=''){
  const days=[...new Set((Array.isArray(profile?.days)?profile.days:[]).filter(d=>Number.isInteger(d)&&d>=0&&d<=6))].sort()
  const minutes=bounded(profile?.minutes,10,180)
  const goal=goals[profile?.goal],experience=levels[profile?.level],equipment=gear[profile?.equipment]
  if(!goal||!experience||!equipment||!days.length||!minutes)return null
  const personal=[]
  const age=bounded(profile.age,18,100),height=bounded(profile.height,100,250),weight=bounded(profile.weight,30,300)
  if(age!==null)personal.push('Age '+age)
  if(height!==null)personal.push('Height '+height+' cm')
  if(weight!==null)personal.push('Weight '+weight+' kg')
  for(const [key,label,allowed] of [
    ['diet','Diet',['mixed','vegetarian','vegan','other']],
    ['workActivity','Work activity',['desk','active','physical']],
    ['workSchedule','Work schedule',['regular','night','rotating']],
    ['sleep','Typical sleep',['short','moderate','adequate']],
    ['recovery','Recovery',['low','normal']]
  ]){const v=word(profile[key],allowed);if(v)personal.push(label+': '+v)}
  const avoid=(Array.isArray(profile.avoid)?profile.avoid:[]).filter(k=>Object.hasOwn(limits,k)).map(k=>limits[k])
  const limited=profile.workActivity==='physical'||profile.sleep==='short'||profile.recovery==='low'
  const context=personal.join('; ')
  return {goal,experience,daysPerWeek:days.length,preferredDays:days,sessionMin:minutes,equipment:[...equipment],
    limitations:avoid.length?'Exclude '+avoid.join(', '):'',likes:'',dislikes:'',
    notes:[context,String(description).trim()].filter(Boolean).join('\n').slice(0,600),
    vitalPlan:true,vitalReduced:limited,vitalGear:profile.equipment,vitalAvoid:avoid.map(x=>Object.keys(limits).find(k=>limits[k]===x)).filter(Boolean)}
}
