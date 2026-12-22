import data from '../data/strength-cohorts.json'
import { LB_PER_KG } from './calculators.js'
export const competitionMeta = { sourceFile:data.sourceFile, eligibleMeetRows:data.eligibleMeetRows, from:data.from, cohorts:Object.keys(data.cohorts).length, minN:data.minN }
const band = (v, intervals, body=false) => intervals.findIndex(([lo,hi])=>v>=lo && (body?v<hi+1:v<=hi))
export function competitionRank({ lift, sex, age, bodyweight, estimated, unit='kg' }) {
  if(!['squat','bench','deadlift'].includes(lift)||!['male','female'].includes(sex)) return null
  const factor=unit==='lb'?LB_PER_KG:1
  const bw=Number(bodyweight)/factor, kg=Number(estimated)/factor
  if(!Number.isFinite(kg)||kg<=0||!Number.isInteger(Number(age))||!Number.isFinite(bw))return null
  const ai=band(Number(age),data.ageBands),bi=band(bw,data.bodyweightBands,true)
  if(ai<0||bi<0) return null
  const row=data.cohorts[(sex==='male'?'M':'F')+':'+ai+':'+bi+':'+lift]
  if(!row) return null
  const [n,hist]=row
  let less=0,equal=0
  for(const [w,c] of hist){if(w/10<kg-1e-8)less+=c;else if(Math.abs(w/10-kg)<1e-8)equal+=c}
  function quantile(q) {
    let count=0
    for(const [w,c] of hist){count+=c;if(count>=Math.ceil(n*q))return w/10*factor}
    return null
  }
  return {n,percentile:100*(less+equal/2)/n,less,equal,above:n-less-equal,
    ageBand:data.ageBands[ai],bodyBand:data.bodyweightBands[bi],
    landmarks:[.2,.5,.8,.95].map(q=>({q,value:quantile(q)}))}
}

// Profile stores birth year only. Require both possible ages to land in the same
// cohort, and reject stale body-weight stand-ins rather than asserting a rank.
export function loggedCompetitionRank(level, profile) {
  const year = Number(level?.d?.slice(0,4)), birth = Number(profile?.birthYear)
  if(!Number.isInteger(year)||!Number.isInteger(birth)||level?.approx) return null
  const input = {lift:level.lift,sex:level.sex,bodyweight:level.bw,estimated:level.e1rm,unit:profile.unit}
  const a=competitionRank({...input,age:year-birth})
  const b=competitionRank({...input,age:year-birth-1})
  return a && b && a.ageBand[0]===b.ageBand[0] ? a : null
}
