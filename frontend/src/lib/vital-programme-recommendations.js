// The discovery shelf is an offline, read-only view of the existing starter catalogue.
// No popularity scores or community statistics are fabricated.
import { activeProfile, exAvailable } from './equipment.js'
import { EXIDX } from './exercises.ts'

const GOALS = { basics:'basics', strength:'strength', muscle:'muscle', fitness:'conditioning' }
const levels = ['beginner','intermediate','advanced']
const equipmentFits = (preference, programmeGear) => !preference || preference === 'gym' ||
  preference === programmeGear || (preference === 'dumbbells' && programmeGear === 'bodyweight')

export function readProgrammePreferences(userId, guest, storage = globalThis.localStorage) {
  const key = userId ? 'vital-planner-profile-v2:' + encodeURIComponent(userId) :
    guest ? 'vital-planner-profile-v2:guest' : null
  if (!key) return null
  try {
    const profile = JSON.parse(storage.getItem(key) || 'null')
    if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return null
    const goal = GOALS[profile.goal] || null
    const level = levels.includes(profile.level) ? profile.level : null
    const equipment = ['bodyweight','dumbbells','gym'].includes(profile.equipment) ? profile.equipment : null
    const days = Array.isArray(profile.days) ? new Set(profile.days.filter(d=>Number.isInteger(d)&&d>=0&&d<=6)).size : 0
    // When an exclusion exists, the custom planner is the appropriate route; the starter
    // shelves do not pretend to check injuries/contraindications or classify a restriction.
    const hasRestrictions = Array.isArray(profile.avoid) && profile.avoid.length > 0
    return goal || level || equipment || days || hasRestrictions ? { goal,level,equipment,days,hasRestrictions } : null
  } catch { return null }
}

export function programmeGearMatches(option, exercises, S) {
  if (!activeProfile(S)) return null
  return exercises.length > 0 && exercises.every(id=>EXIDX[id] && exAvailable(S,EXIDX[id]))
}
export function recommendProgrammes(options, S, profile, exerciseIdsByProgramme) {
  const hasGear = !!activeProfile(S)
  const hasPreferences = !!profile && !!(profile.goal || profile.equipment || profile.days || profile.level)
  if ((!hasGear && !hasPreferences) || profile?.hasRestrictions) return []
  return options.filter(o => (
    // Specialist templates never show as automatic recommendations. Level is not
    // inferred from weight or history; an explicit saved experience level is required.
    o.goal !== 'powerlifting' && o.goal !== 'weightlifting' &&
    (profile?.level ? levels.indexOf(o.level) <= levels.indexOf(profile.level) : o.level === 'beginner') &&
    (!profile?.goal || o.goal === profile.goal) &&
    (!profile?.days || o.days <= profile.days) &&
    equipmentFits(profile?.equipment, o.equipment) &&
    (!hasGear || programmeGearMatches(o, exerciseIdsByProgramme[o.id] || [], S) === true)
  )).sort((a,b)=>Number(b.level===profile?.level)-Number(a.level===profile?.level) || a.days-b.days || a.weeks-b.weeks || a.id.localeCompare(b.id)).slice(0,5)
}

// Each cover belongs to exactly one browse shelf, for predictable navigation and a single
// keyboard/list-focus target. Recommended choices are moved to the top, not duplicated.
export function programmeShelves(options, featured = []) {
  const used = new Set(featured.map(o=>o.id))
  const shelves = [
    ['muscle', o=>o.goal==='muscle'],
    ['strength', o=>o.goal==='strength'],
    ['home', o=>o.equipment!=='gym'],
    ['technique', o=>o.goal==='powerlifting'||o.goal==='weightlifting'],
    ['conditioning', o=>o.goal==='conditioning'],
    ['foundations', ()=>true],
  ]
  return shelves.map(([id, match])=>{
    const items=options.filter(o=>!used.has(o.id)&&match(o))
    items.forEach(o=>used.add(o.id))
    return {id,items}
  }).filter(s=>s.items.length)
}
