import { describe, expect, it } from 'vitest'
import { vitalProgressSummary, vitalProgressTrend } from './vital-progress-summary.js'

const mk = (d, volume, mins) => ({d, vol:volume, ...(mins ? {start:1, end:1+mins*60000} : {})})

describe('VITAL progress-period comparisons', () => {
  it('uses adjacent equal local-date windows and excludes future and older records', () => {
    const S={workouts:[
      mk('2026-03-08',100,30), mk('2026-03-14',200,60),
      mk('2026-03-01',300,45), mk('2026-03-07',400,50),
      mk('2026-02-28',500,70), mk('2026-03-15',600,90),
    ]}
    expect(vitalProgressSummary(S,'2026-03-14')).toEqual({
      days:7, current:{from:'2026-03-08',to:'2026-03-14',count:2,volume:300,duration:90*60000,timed:2,measured:2},
      previous:{from:'2026-03-01',to:'2026-03-07',count:2,volume:700,duration:95*60000,timed:2,measured:2},
    })
  })

  it('keeps workouts with missing clocks but does not treat unknown duration or volume as measured zero', () => {
    const S = {workouts:[mk('2026-12-17',null), mk('2026-12-18',0,20), { d:'2026-02-30' }, null]}
    const {current,previous}=vitalProgressSummary(S,'2026-12-21',28)
    expect(current).toMatchObject({count:2,volume:0,measured:1,duration:20*60000,timed:1})
    expect(previous).toMatchObject({count:0,volume:0,measured:0,duration:0,timed:0})
  })

  it('uses actual completed sets and the profile volume settings', () => {
    const w={d:'2026-12-19',entries:[{id:'0025',sets:[{w:30,r:5,done:true,phase:'warmup'},{w:100,r:5,done:true},{w:120,r:4,done:false}]}]}
    expect(vitalProgressSummary({workouts:[w]},'2026-12-21').current.volume).toBe(500)
    expect(vitalProgressSummary({workouts:[w],volumeWarmups:true},'2026-12-21').current.volume).toBe(650)
  })
})

it('keeps the 12 equal weeks aligned with the 84-day total across New Year', () => {
  const S={workouts:[mk('2026-12-31',10,1),mk('2027-01-01',null),mk('2027-01-20',50,2)]}
  const trend=vitalProgressTrend(S,'2027-01-06',84)
  expect(trend).toHaveLength(12)
  expect(trend.at(-1)).toMatchObject({from:'2026-12-31',to:'2027-01-06',count:2,timed:1,measured:1,volume:10})
  expect(trend.reduce((n,b)=>n+b.count,0)).toBe(vitalProgressSummary(S,'2027-01-06',84).current.count)
})
