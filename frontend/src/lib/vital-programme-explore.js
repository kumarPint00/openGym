import { uid } from './format.ts'
import { starterProgrammeOptions, buildStarterProgramme, buildStarterPlan, starterPlanOptions } from './starter.js'

const tags = {
  'strength-4': { goal: 'strength', level: 'intermediate', equipment: 'gym' },
  'hypertrophy-6': { goal: 'muscle', level: 'intermediate', equipment: 'gym' },
  'linear-12': { goal: 'strength', level: 'beginner', equipment: 'gym' },
  'vital-home-4': { goal: 'basics', level: 'beginner', equipment: 'bodyweight' },
  'vital-dumbbell-4': { goal: 'muscle', level: 'beginner', equipment: 'dumbbells' },
  'vital-band-4': { goal: 'basics', level: 'beginner', equipment: 'bands' },
  'vital-full-body-4': { goal: 'strength', level: 'beginner', equipment: 'gym' },
}
const newProgrammes = {
  'vital-home-4': { plan: 'home-bw', weeks: [{}, {}, {}, {}] },
  'vital-dumbbell-4': { plan: 'dumbbells', weeks: [{ rpe: 7 }, { rpe: 7.5 }, { rpe: 8 }, { rpe: 6, deload: true }] },
  'vital-band-4': { plan: 'bands', weeks: [{ rpe: 6 }, { rpe: 6.5 }, { rpe: 7.5 }, { rpe: 6, deload: true }] },
  'vital-full-body-4': { plan: 'full-body', weeks: [{ rpe: 6 }, { rpe: 7 }, { rpe: 7.5 }, { rpe: 6, deload: true }] },
}

export function exploreProgrammeOptions(filters = {}) {
  const planDays = Object.fromEntries(starterPlanOptions().map(o => [o.id, o.days]))
  const programmes = [
    ...starterProgrammeOptions().filter(o => Object.hasOwn(tags, o.id)),
    ...Object.entries(newProgrammes).map(([id, def]) => ({ id, days: planDays[def.plan], weeks: def.weeks.length })),
  ]
  return programmes.map(o => ({ ...o, ...tags[o.id] }))
    .filter(o => ['goal', 'level', 'equipment'].every(k => !filters[k] || o[k] === filters[k]))
}

export function buildExploreProgramme(id, name, now = Date.now()) {
  if (!Object.hasOwn(tags, id)) return null
  if (!Object.hasOwn(newProgrammes, id)) return buildStarterProgramme(id, name, now)
  const def = newProgrammes[id]
  const plan = buildStarterPlan(def.plan)
  if (!plan?.schedule.length) return null
  const days = {}
  for (const { day, routineId } of plan.schedule) (days[day] ||= []).push(routineId)
  return { routines: plan.routines, programme: { id: uid(), name, at: now, src: id, days, weeks: def.weeks.map(week => ({ ...week })) } }
}
