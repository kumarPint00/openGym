import { describe, it, expect } from 'vitest'
import { summarizePlannedDays } from './vital-programme-tracking.js'

const mon = '2026-12-28', tue = '2026-12-29', wed = '2026-12-30'
describe('programme tracker adherence', () => {
  it('does not credit irrelevant logs or future-dated logs', () => {
    const out = summarizePlannedDays([{iso: mon, sessions: [['push']]}, {iso: tue, sessions: [['pull']]}, {iso: wed, sessions: [['legs']]}],
      [{d:mon,routineId:'freestyle'}, {d:tue,routineId:'pull'}, {d:wed,routineId:'legs'}], tue)
    expect(out.sessions.map(x => x.state)).toEqual(['missed','done','upcoming'])
    expect([out.done,out.missed,out.pending,out.total]).toEqual([1,1,1,3])
  })
  it('requires all parts of a combined session; repeated logs do not inflate credit', () => {
    const days = [{iso:tue,sessions:[['a','b'],['c']]}]
    expect(summarizePlannedDays(days,[{d:tue,routineId:'a'}],tue).done).toBe(0)
    expect(summarizePlannedDays(days,[{d:tue,routineId:'a'},{d:tue,routineIds:['a','b']},{d:tue,routineId:'b'}],tue).done).toBe(1)
  })
  it('credits split sessions once and handles an empty week', () => {
    expect(summarizePlannedDays([{iso:tue,sessions:[['a'],['b']]}],[{d:tue,routineIds:['a','b']}],tue).done).toBe(2)
    expect(summarizePlannedDays([],[],tue).total).toBe(0)
  })
})
