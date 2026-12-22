import { reviewedVitalGroupOf } from './vital-constrained-plan.js'
import { VITAL_MOVEMENTS } from './vital-movement-data.js'
// Workout selection uses the exact reviewed exercise categories, not inferred medical advice.
// A movement lacking evidence is not a suitable candidate when the user excludes a group.
export function vitalExerciseAllowed(ex,p){
 if(!p?.vitalPlan)return true
 if(!ex||!ex.id)return false
 if(p.equipment?.length&&!p.equipment.includes(ex.eq))return false
 if((p.vitalGear==='bodyweight'||p.vitalGear==='dumbbells')&&/\b(?:bench|pull[ -]?up|chin[ -]?up|hanging|rack|barf?bell|parallel|chair|machine|cable|inverted row|exercise ball|stability ball|suspension|step[ -]?up)\b/i.test(ex.n))return false
 const avoid=Array.isArray(p.vitalAvoid)?p.vitalAvoid:[]
 const movement=VITAL_MOVEMENTS[ex.id]
 const reviewed=reviewedVitalGroupOf(ex.id)
 if(avoid.length&&(reviewed?avoid.includes(reviewed):!movement?.known||movement.groups.some(g=>avoid.includes(g))))return false
 return true
}
