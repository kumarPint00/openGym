import { describe, it, expect } from 'vitest'
import data from '../data/strength-cohorts.json'
import { competitionRank, loggedCompetitionRank } from './competition-strength.js'
import { wellnessAssociations, wellnessCoverage, wellnessRange, wellnessTrainingDays } from './vital-analytics.js'
describe('public-domain competition strength distributions',()=>{
  it('contains only non-sparse cohorts and complete sorted positive counts',()=>{
    expect(data.sourceFile).toMatch(/^openpowerlifting.*\.csv$/)
    expect(data.sha256).toMatch(/^[a-f0-9]{64}$/)
    expect(Object.keys(data.cohorts).length).toBeGreaterThan(100)
    for(const [n,hist] of Object.values(data.cohorts)){
      expect(n).toBeGreaterThanOrEqual(100)
      expect(hist.reduce((s,[,c])=>s+c,0)).toBe(n)
      expect(hist.every(([w,c],i)=>w>0&&c>0&&(!i||w>hist[i-1][0]))).toBe(true)
    }
  })
  it('uses cohort data and ties rather than fabricated ranks, invariant under unit conversion',()=>{
    const inp={lift:'bench',sex:'male',age:32,bodyweight:80,estimated:100}
    const r=competitionRank(inp)
    expect(r.n).toBeGreaterThan(100)
    expect(r.less+r.equal+r.above).toBe(r.n)
    expect(r.percentile).toBeCloseTo(100*(r.less+r.equal/2)/r.n)
    const lb=competitionRank({...inp,bodyweight:80*2.2046226218487757,estimated:100*2.2046226218487757,unit:'lb'})
    expect(lb.percentile).toEqual(r.percentile)
    expect(competitionRank({...inp,estimated:400}).percentile).toBeGreaterThan(r.percentile)
    expect(competitionRank({...inp,lift:'curl'})).toBe(null)
    expect(competitionRank({...inp,age:17})).toBe(null)
    const level={lift:'bench',sex:'male',bw:80,e1rm:100,d:'2026-12-22'}
    expect(loggedCompetitionRank(level,{birthYear:1994,unit:'kg'})).toEqual(r)
    expect(loggedCompetitionRank(level,{birthYear:1996,unit:'kg'})).toBeNull()
    expect(loggedCompetitionRank({...level,approx:true},{birthYear:1994,unit:'kg'})).toBeNull()
  })
})
describe('wellness completeness and longer horizons',()=>{
  it('does not truncate yearly or all-history data',()=>{
    const from=wellnessRange('2026-12-22','365',[],{},null)
    expect(wellnessTrainingDays({}, {},from,'2026-12-22')).toHaveLength(365)
    expect(wellnessRange('2026-12-22','all',[],{'2024-01-01':{}},null)).toBe('2024-01-01')
  })
  it('uses only complete paired training days and rejects insufficient/constant data',()=>{
    const rows=Array.from({length:12},(_,i)=>({volume:i,workouts:1,volumeCoverage:1,sleep:{minutes:i+400},kcal:{value:500,partial:false},protein:{value:i,partial:i>7}}))
    rows.push({volume:9999,workouts:2,volumeCoverage:1,sleep:{minutes:20},kcal:{value:1},protein:{value:1}})
    expect(wellnessAssociations(rows)).toEqual([{key:'sleep',n:12,r:1},{key:'kcal',n:12,r:null},{key:'protein',n:8,r:null},{key:'carbs',n:0,r:null},{key:'fat',n:0,r:null}])
    expect(wellnessCoverage(rows)).toMatchObject({days:13,volume:12,sleep:13})
  })
})
