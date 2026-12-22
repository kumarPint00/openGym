import { expect, it } from 'vitest'
import { readProgrammePreferences, recommendProgrammes, programmeShelves, programmeGearMatches } from './vital-programme-recommendations.js'
import { exploreProgrammeOptions, buildExploreProgramme } from './vital-programme-explore.js'

const options=exploreProgrammeOptions()
const ids=Object.fromEntries(options.map(o=>[o.id,buildExploreProgramme(o.id,'',0).routines.flatMap(r=>r.ex.map(e=>e.id))]))
const local=(profile,key='vital-planner-profile-v2:guest')=>({getItem:k=>k===key?JSON.stringify(profile):null})
it('uses only opt-in saved planning fields isolated to the exact guest/account and omits sensitive answers',()=>{
  const p={goal:'muscle', level:'intermediate', equipment:'dumbbells', days:[1,3,5,3],age:'32',weight:'72',sleep:'5',avoid:[]}
  expect(readProgrammePreferences(null,false,local(p))).toBeNull()
  expect(readProgrammePreferences('another',true,local(p))).toBeNull()
  expect(readProgrammePreferences(null,true,local(p))).toEqual({goal:'muscle',level:'intermediate',equipment:'dumbbells',days:3,hasRestrictions:false})
  expect(readProgrammePreferences('owner',false,local(p,'vital-planner-profile-v2:owner'))?.goal).toBe('muscle')
})
it('filters recommendations by explicit schedule, experience and equipment and never presumptively recommends technique tracks',()=>{
  const p={goal:'muscle',level:'intermediate',equipment:'dumbbells',days:3}
  const rec=recommendProgrammes(options,{},p,ids)
  expect(rec.length).toBeGreaterThan(0)
  expect(rec.every(o=>o.goal==='muscle'&&o.days<=3&&o.equipment==='dumbbells'&&o.level!=='advanced')).toBe(true)
  expect(recommendProgrammes(options,{},null,ids)).toEqual([])
  expect(recommendProgrammes(options,{}, {...p,hasRestrictions:true},ids)).toEqual([])
})
it('checks real programme movements against the active gym inventory and uses beginner defaults rather than assuming experience',()=>{
  const body={equipFilterOn:true,activeEquipId:'home',equipProfiles:[{id:'home',name:'Floor',equipment:[],accV:2}]}
  expect(programmeGearMatches(options.find(o=>o.id==='vital-full-body-4'),ids['vital-full-body-4'],body)).toBe(false)
  const rec=recommendProgrammes(options,body,null,ids)
  expect(rec.length).toBeGreaterThan(0)
  expect(rec.every(o=>o.level==='beginner'&&programmeGearMatches(o,ids[o.id],body))).toBe(true)
})
it('keeps all twenty-four programme IDs, exactly once across shelves and recommended cards',()=>{
  const featured=options.slice(0,4)
  const shelves=programmeShelves(options,featured)
  expect(new Set([...featured,...shelves.flatMap(s=>s.items)].map(o=>o.id)).size).toBe(24)
  expect(featured.length+shelves.flatMap(s=>s.items).length).toBe(24)
})
