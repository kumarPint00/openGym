import { describe, expect, it } from 'vitest'
import { challengeProgress, readChallenge, saveChallenge } from './vital-challenge.js'

describe('private training challenge', () => {
  const goal = { from:'2026-12-30', target:2 }
  const logs = ['2026-12-29','2026-12-30','2026-12-30','2026-12-31','2027-01-05','2027-01-06','2026-12-32'].map(d => ({d}))
  it('counts distinct dates from start across a year boundary, with no future credit', () => {
    expect(challengeProgress(logs,goal,'2026-12-30')).toMatchObject({count:1,to:'2027-01-05',reached:false,ended:false})
    expect(challengeProgress(logs,goal,'2026-12-31')).toMatchObject({count:2,reached:true,ended:false})
    expect(challengeProgress(logs,goal,'2027-01-16')).toMatchObject({count:3,reached:true,ended:true})
  })
  it('rejects corrupt goals', () => {
    expect(challengeProgress(logs,{...goal,target:0},'2027-01-03')).toBeNull()
    expect(challengeProgress(logs,{...goal,from:'2026-02-30'},'2027-01-03')).toBeNull()
  })
  it('keeps profiles separate and supports deletion', () => {
    const data = new Map()
    const storage = {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
    saveChallenge('guest',goal,storage)
    expect(readChallenge('guest',storage)).toEqual(goal)
    expect(readChallenge('other',storage)).toBeNull()
    saveChallenge('guest',null,storage)
    expect(readChallenge('guest',storage)).toBeNull()
  })
})
