// The catalogue does not declare movement-pattern or mechanics fields. Only previously
// reviewed exact exercise IDs are classified; no substring/name or equipment inference.
import { movementFamilies, movementFamily } from './vital-exercise-guide.js'
import { SUBSTITUTE_FAMILIES } from './exercise-substitutes.js'
import { hasExplicitMuscleMetadata, musclesOf } from './muscles.ts'
import { isCustomEx } from './exercises.ts'
import { termMuscles } from './muscle-filter.js'

export const UNKNOWN = 'unclassified'
export const patternOptions = [...movementFamilies.map(g=>g.title), ...Object.keys(SUBSTITUTE_FAMILIES).filter(f=>!movementFamilies.some(g=>g.title===f))]
const mechanics = new Map(Object.entries(SUBSTITUTE_FAMILIES).flatMap(([family, ids]) =>
  ids.map(id=>[id, ['flat press','incline press','decline press','overhead press','row','vertical pull','deadlift','romanian deadlift','squat','lunge'].includes(family) ? 'compound' : 'isolation'])))
const reviewedFamily = new Map(Object.entries(SUBSTITUTE_FAMILIES).flatMap(([family, ids]) => ids.map(id=>[id,family])))

export function patternOf(ex) {
  if (!ex || isCustomEx(ex)) return []
  return [...new Set([movementFamily(ex.id)?.title, reviewedFamily.get(ex.id)].filter(Boolean))]
}
export const mechanicsOf = ex => !ex || isCustomEx(ex) ? UNKNOWN : mechanics.get(ex.id) || UNKNOWN
export function catalogueMatch(ex, { pattern='', mechanics='', muscle='', role='' } = {}) {
  const patterns = patternOf(ex)
  if (pattern && (pattern === UNKNOWN ? patterns.length !== 0 : !patterns.includes(pattern))) return false
  if (mechanics && mechanicsOf(ex) !== mechanics) return false
  if (muscle) {
    if (!hasExplicitMuscleMetadata(ex)) return false
    return roleMatches(musclesOf(ex), muscle, role)
  }
  return true
}
function roleMatches(weights, term, role) {
  return termMuscles(term).some(m => {
    const w=weights?.[m] || 0
    return role==='primary' ? w===1 : role==='secondary' ? w>0 && w<1 : w>0
  })
}
export function catalogueRoleMatch(ex, terms, match, role) {
  if (!hasExplicitMuscleMetadata(ex) || !terms.length) return false
  const weights=musclesOf(ex)
  const hit=term=>roleMatches(weights,term,role)
  return match==='any' ? terms.some(hit) : terms.every(hit)
}
export const hasCatalogueFilters = f => !!(f?.pattern || f?.mechanics || f?.muscle)
