import { PROFILE_DURATIONS, PROFILE_MAX_DAYS } from './vital-profile-planner.js'
const DAY_WORDS=[/\bsun(?:day)?\b/,/\bmon(?:day)?\b/,/\btue(?:sday)?\b/,/\bwed(?:nesday)?\b/,/\bthu(?:rsday)?\b/,/\bfri(?:day)?\b/,/\bsat(?:urday)?\b/]
// A local, deterministic prefill helper, not a medical or generative AI system.
// Only recognize unambiguous phrases; the user confirms the actual form.
export function profileTextPrefill(text) {
  const s=String(text??'').trim().toLowerCase().slice(0,500)
  const values={}, ambiguous=[]
  const one=(field,choices)=>{const m=choices.filter(([,re])=>re.test(s)); if(m.length===1)values[field]=m[0][0];else if(m.length>1)ambiguous.push(field)}
  one('goal',[['strength',/\b(?:gain strength|get stronger|strength training|strength)\b/],['muscle',/\b(?:build muscle|hypertrophy|muscle gain)\b/],['basics',/\b(?:habit|get started|consistency)\b/],['fitness',/\b(?:general fitness|endurance)\b/],['fat-loss',/\b(?:fat loss|lose fat)\b/]])
  one('level',[['beginner',/\b(?:beginner|new to training|returning)\b/],['intermediate',/\b(?:intermediate|training regularly|experienced)\b/],['advanced',/\badvanced\b/]])
  one('equipment',[['bodyweight',/\b(?:bodyweight only|no equipment|without equipment)\b/],['dumbbells',/\b(?:dumbbells? only|only dumbbells?|dumbbells? and floor)\b/],['gym',/\b(?:full gym|commercial gym|machines and free weights)\b/]])
  const durations=[...new Set([...s.matchAll(/\b(\d{1,3})\s*(?:min(?:ute)?s?)\b/g)].map(m=>Number(m[1])))]
  if (durations.length===1&&PROFILE_DURATIONS.includes(durations[0]))values.minutes=String(durations[0]);else if(durations.length)ambiguous.push('minutes')
  const days=DAY_WORDS.flatMap((re,i)=>re.test(s)?[i]:[])
  // Negative phrasing may refer to days/equipment to avoid. Do not infer a plan from it.
  if(days.length&&!/\b(?:except|avoid|not|can't|cannot|don't|no)\s+(?:on\s+)?(?:sun|mon|tue|wed|thu|fri|sat)/.test(s)&&days.length<=PROFILE_MAX_DAYS)values.days=days
  else if(days.length)ambiguous.push('days')
  // Keep the form's avoidance controls explicit; an injury cannot be safely interpreted by keyword.
  const medical=/\b(?:pain|injur(?:y|ed|ies)|surgery|rehab|medical|pregnan\w*)\b/.test(s)
  const negation=/\b(?:not|don't|without|avoid|can't|cannot|except|no)\b/.test(s.replace(/\b(?:no|without) equipment\b/g,''))
  if(negation&&!medical) { for(const k of Object.keys(values))if(k!=='minutes')delete values[k];ambiguous.push('review') }
  if(medical)return {values:{},ambiguous:['review'],medical:true}
  return {values,ambiguous,medical:false}
}
