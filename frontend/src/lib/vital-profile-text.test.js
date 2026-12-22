import { it,expect } from 'vitest'
import { profileTextPrefill } from './vital-profile-text.js'
it('prefills explicit goal, equipment, dates and fit durations without saving',()=>{
  expect(profileTextPrefill('Beginner, build muscle, dumbbells only, 30 minutes, Monday and Thursday').values).toEqual({level:'beginner',goal:'muscle',equipment:'dumbbells',minutes:'30',days:[1,4]})
})
it('leaves ambiguous or unsupported options unfilled',()=>{
  const r=profileTextPrefill('beginner intermediate, full gym or no equipment, 25 minutes');expect(r.values).toEqual({});expect(r.ambiguous).toEqual(expect.arrayContaining(['level','equipment','minutes']))
})
it('does not infer negated equipment, days or medical limitations',()=>{
  expect(profileTextPrefill('beginner, build muscle, not Monday, full gym').values).toEqual({})
  expect(profileTextPrefill('beginner with knee pain, full gym').medical).toBe(true)
  expect(profileTextPrefill('beginner with knee pain, full gym').values).toEqual({})
})

it('prefills advanced and seven explicit weekdays',()=>{expect(profileTextPrefill('Advanced, build muscle, full gym, 60 minutes, Monday Tuesday Wednesday Thursday Friday Saturday Sunday').values).toMatchObject({level:'advanced',days:[0,1,2,3,4,5,6]})})
