import { uid } from './format.ts'
import { starterProgrammeOptions, buildStarterProgramme, buildStarterPlan, starterPlanOptions, starterEntry } from './starter.js'

const tags = {
  'strength-4': { goal: 'strength', level: 'intermediate', equipment: 'gym' },
  'hypertrophy-6': { goal: 'muscle', level: 'intermediate', equipment: 'gym' },
  'linear-12': { goal: 'strength', level: 'beginner', equipment: 'gym' },
  'vital-home-4': { goal: 'basics', level: 'beginner', equipment: 'bodyweight' },
  'vital-dumbbell-4': { goal: 'muscle', level: 'beginner', equipment: 'dumbbells' },
  'vital-band-4': { goal: 'basics', level: 'beginner', equipment: 'bands' },
  'vital-floor-4': { goal:'basics', level:'beginner', equipment:'bodyweight' },
  'vital-db-split-5': { goal:'muscle', level:'intermediate', equipment:'dumbbells' },
  'vital-machine-4': { goal:'strength', level:'beginner', equipment:'gym' },
  'vital-powerlifting-6': { goal:'powerlifting', level:'intermediate', equipment:'gym', requiresPreview:true },
  'vital-weightlifting-technique-4': { goal:'weightlifting', level:'advanced', equipment:'gym', requiresPreview:true },
  'vital-functional-4': { goal:'conditioning', level:'beginner', equipment:'bodyweight', requiresPreview:true },
  'vital-full-body-4': { goal: 'strength', level: 'beginner', equipment: 'gym' },
}
const newProgrammes = {
  'vital-home-4': { plan: 'home-bw', weeks: [{}, {}, {}, {}] },
  'vital-dumbbell-4': { plan: 'dumbbells', weeks: [{ rpe: 7 }, { rpe: 7.5 }, { rpe: 8 }, { rpe: 6, deload: true }] },
  'vital-band-4': { plan: 'bands', weeks: [{ rpe: 6 }, { rpe: 6.5 }, { rpe: 7.5 }, { rpe: 6, deload: true }] },
  'vital-full-body-4': { plan: 'full-body', weeks: [{ rpe: 6 }, { rpe: 7 }, { rpe: 7.5 }, { rpe: 6, deload: true }] },
}

// Original templates; only reviewed movements already in the bundled catalogue.
const customProgrammes = {
  // Technique and submaximal work, not a peaking/competition prescription; weights are all unset.
  'vital-powerlifting-6': { weeks:[{rpe:6},{rpe:6},{rpe:7},{rpe:7},{rpe:7.5},{rpe:6,deload:true}], sessions:[
    {name:'Squat and bench technique',days:[1],moves:[['0043',3,5],['0025',3,5],['0027',2,8]]},
    {name:'Deadlift technique',days:[3],moves:[['0032',3,3],['0047',2,8],['0586',2,10]]},
    {name:'Bench and squat practice',days:[5],moves:[['0025',3,5],['0042',2,5],['0198',2,8]]},
  ]},
  // For an already trained weightlifter with coaching, a suitable platform and light weights.
  'vital-weightlifting-technique-4': { weeks:[{rpe:6},{rpe:6},{rpe:6},{rpe:6,deload:true}], sessions:[
    {name:'Clean pull and front squat',days:[1],moves:[['1517',3,3],['0029',3,4],['0276',2,8]]},
    {name:'Snatch technique and overhead squat',days:[4],moves:[['1530',4,2],['0069',2,3],['1197',2,8]]},
  ]},
  // Deliberately not a race: quality repetitions, rests as needed, no prescribed high-intensity target.
  'vital-functional-4': {weeks:[{},{},{},{}],sessions:[
    {name:'Functional strength and stability A',days:[1],moves:[['1197',2,8],['3211',2,6],['0463',2,20,'time'],['0630',2,10]]},
    {name:'Functional strength and stability B',days:[4],moves:[['0781',2,8],['3211',2,6],['0276',2,8],['0463',2,20,'time']]},
  ]},
  'vital-floor-4': { weeks:[{}, {}, {}, {}], sessions:[
    { name:'Floor foundation A', days:[1], moves:[['1197',2,8],['3211',2,8],['2471',2,10],['5822',2,8],['0276',2,8]] },
    { name:'Floor foundation B', days:[4], moves:[['0781',2,8],['3211',2,8],['5555',2,10],['5822',2,8],['1241',2,8]] },
  ] },
  'vital-db-split-5': { weeks:[{rpe:6},{rpe:7},{rpe:7},{rpe:7.5},{rpe:6,deload:true}], sessions:[
    { name:'Dumbbell upper', days:[1,4], moves:[['3668',3,10],['0293',3,10],['0334',2,12],['0294',2,12]] },
    { name:'Dumbbell lower', days:[2,5], moves:[['1760',3,10],['1459',3,10],['3335',2,12],['0276',2,8]] },
  ] },
  'vital-machine-4': { weeks:[{rpe:6},{rpe:6.5},{rpe:7},{rpe:6,deload:true}], sessions:[
    { name:'Machines A', days:[1,5], moves:[['0739',2,8],['0577',2,8],['2330',2,10],['0276',2,8]] },
    { name:'Machines B', days:[3], moves:[['0739',2,8],['0577',2,8],['1323',2,10],['0463',2,20,'time']] },
  ] },
}

export function exploreProgrammeOptions(filters = {}) {
  const planDays = Object.fromEntries(starterPlanOptions().map(o => [o.id, o.days]))
  const programmes = [
    ...starterProgrammeOptions().filter(o => Object.hasOwn(tags, o.id)),
    ...Object.entries(customProgrammes).map(([id, def]) => ({ id, days:def.sessions.reduce((n,s)=>n+s.days.length,0), weeks:def.weeks.length })),
    ...Object.entries(newProgrammes).map(([id, def]) => ({ id, days: planDays[def.plan], weeks: def.weeks.length })),
  ]
  return programmes.map(o => ({ ...o, ...tags[o.id] }))
    .filter(o => ['goal', 'level', 'equipment'].every(k => !filters[k] || o[k] === filters[k]))
}

export function buildExploreProgramme(id, name, now = Date.now()) {
  if (!Object.hasOwn(tags, id)) return null
  if (Object.hasOwn(customProgrammes,id)) {
    const def = customProgrammes[id]
    const routines = def.sessions.map(s=>({id:uid(),name:s.name,emoji:'figureStrength',ex:s.moves.map(starterEntry)}))
    const days = Object.fromEntries(def.sessions.flatMap((s,i)=>s.days.map(d=>[d,[routines[i].id]])))
    return {routines, programme:{id:uid(),name,at:now,src:id,days,weeks:def.weeks.map(w=>({...w}))}}
  }
  if (!Object.hasOwn(newProgrammes, id)) return buildStarterProgramme(id, name, now)
  const def = newProgrammes[id]
  const plan = buildStarterPlan(def.plan)
  if (!plan?.schedule.length) return null
  const days = {}
  for (const { day, routineId } of plan.schedule) (days[day] ||= []).push(routineId)
  return { routines: plan.routines, programme: { id: uid(), name, at: now, src: id, days, weeks: def.weeks.map(week => ({ ...week })) } }
}
