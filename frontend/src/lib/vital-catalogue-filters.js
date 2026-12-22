// Evidence-backed movement taxonomy: exact review first, then conservative source-name/category rules.
import { movementFamilies, movementFamily } from './vital-exercise-guide.js'
import { SUBSTITUTE_FAMILIES } from './exercise-substitutes.js'
import { hasExplicitMuscleMetadata, musclesOf } from './muscles.ts'
import { isCustomEx, EXIDX } from './exercises.ts'
import { movementRuleOptions, movementEvidence } from './vital-movement-rules.js'
import { termMuscles } from './muscle-filter.js'

export const UNKNOWN = 'unclassified'
export const patternOptions = [...new Set([...movementFamilies.map(g=>g.title), ...Object.keys(SUBSTITUTE_FAMILIES), ...movementRuleOptions])]
const mechanics = new Map(Object.entries(SUBSTITUTE_FAMILIES).flatMap(([family, ids]) =>
  ids.map(id=>[id, ['flat press','incline press','decline press','overhead press','row','vertical pull','deadlift','romanian deadlift','squat','lunge'].includes(family) ? 'compound' : 'isolation'])))
const reviewedFamily = new Map(Object.entries(SUBSTITUTE_FAMILIES).flatMap(([family, ids]) => ids.map(id=>[id,family])))

const cache=new Map()
export function sourceClassification(ex) {
  if (!ex || isCustomEx(ex) || !EXIDX[ex.id] || ex.n!==EXIDX[ex.id].n) return {patterns:[],mechanics:UNKNOWN,evidence:'No original catalogue metadata',kind:'unclassified'}
  if(cache.has(ex.id)) return cache.get(ex.id)
  const derived=movementEvidence(EXIDX[ex.id])
  const reviewed=[movementFamily(ex.id)?.title,reviewedFamily.get(ex.id)].filter(Boolean)
  const result={...derived,patterns:[...new Set([...reviewed,...derived.patterns])],mechanics:mechanics.get(ex.id)||derived.mechanics,evidence:reviewed.length?`Reviewed ID ${ex.id}; ${derived.evidence}`:derived.evidence,kind:reviewed.length?'reviewed':derived.kind}
  cache.set(ex.id,result)
  return result
}
// A validated per-exercise profile preference; the existing authenticated profile sync and
// per-key edit stamps handle changes/deletions. Never mutate source metadata or workout history.
function validOverride(v){return !!v&&typeof v==='object'&&Array.isArray(v.patterns)&&v.patterns.length<=1&&v.patterns.every(p=>patternOptions.includes(p))&&['compound','isolation','mixed','not-applicable',UNKNOWN].includes(v.mechanics)}
export function saveClassification(S,id,value){
 if(!S||!Object.hasOwn(EXIDX,id)||!EXIDX[id]||isCustomEx(EXIDX[id])||(value!==null&&!validOverride(value)))return false
 const next={...(S.catalogueClassifications||{})};if(value===null)delete next[id];else next[id]={patterns:[...value.patterns],mechanics:value.mechanics}
 S.catalogueClassifications=next;return true
}
export function classificationOf(ex,overrides){const source=sourceClassification(ex),override=overrides?.[ex?.id];return !ex||isCustomEx(ex)||!validOverride(override)?source:{patterns:[...override.patterns],mechanics:override.mechanics,kind:'personal override',evidence:'Your private profile catalogue annotation; bundled source unchanged'}}
export const patternOf=(ex,overrides)=>classificationOf(ex,overrides).patterns
export const mechanicsOf=(ex,overrides)=>classificationOf(ex,overrides).mechanics
export function catalogueMatch(ex, { pattern='', mechanics='', muscle='', role='', classifications={} } = {}) {
  const patterns = patternOf(ex,classifications)
  if (pattern && (pattern === UNKNOWN ? patterns.length !== 0 : !patterns.includes(pattern))) return false
  if (mechanics && mechanicsOf(ex,classifications) !== mechanics) return false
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
