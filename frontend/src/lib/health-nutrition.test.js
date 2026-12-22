import {describe,it,expect} from 'vitest'
import { nutritionSnapshot } from './health-nutrition.js'
import { wellnessTrainingDays } from './vital-analytics.js'
import { capsOf,gatedHealth } from './health-caps.ts'
describe('nutrition cache',()=>{
  it('validates date and amount, preserves explicit zero, never sums duplicate aggregate rows',()=>{
    expect(nutritionSnapshot({rows:[{d:'2026-12-22',kcal:100,protein:0,carbs:50,fat:10},{d:'2026-12-22',kcal:200},{d:'2026-12-99',protein:4},{d:'2026-12-21',kcal:null,protein:-1},{d:'2026-12-20',kcal:'42'}]},'2026-12-01','2026-12-31')).toEqual({days:{'2026-12-22':{kcal:200,protein:0,carbs:50,fat:10}}})
  })
  it('uses manual journal as a whole-day override, never fills partial journal from duplicate aggregate',()=>{
    const device={days:{'2026-12-21':{kcal:1100,protein:60},'2026-12-22':{kcal:2000,protein:120}}}
    const [a,b]=wellnessTrainingDays({}, {'2026-12-21':{foods:[{kcal:500}]}},'2026-12-21','2026-12-22',null,device)
    expect(a.kcal).toEqual({value:500,partial:false}); expect(a.protein).toBeNull()
    expect(b.kcal).toEqual({value:2000,partial:false,source:'device'})
  })
  it('gates personal and ordinary Play permissions without mutating local consent file',()=>{
    const f={readNutrition:true}
    expect(gatedHealth(f,capsOf({available:['sleep']})).readNutrition).toBe(false)
    expect(gatedHealth(f,capsOf({available:['sleep','nutrition']})).readNutrition).toBe(true)
    expect(f.readNutrition).toBe(true)
  })
})

// Keep the public Google Play scope restricted while granting only the two additional
// capabilities in the private personal package, including the no-background-location variant.
it('declares nutrition in main and excludes it from ordinary Play variants', async()=>{
  const {readFileSync}=await import('node:fs')
  const read=flavor=>readFileSync(new URL('../../android/app/src/'+flavor+'/AndroidManifest.xml', import.meta.url),'utf8')
  expect(read('main')).toContain('android.permission.health.READ_NUTRITION')
  for(const flavor of ['play','playNoBackgroundLocation']) {
    expect(read(flavor)).toContain('android.permission.health.READ_NUTRITION" tools:node="remove"')
    expect(read(flavor)).toContain('android.permission.health.READ_SLEEP" tools:node="remove"')
    expect(read(flavor+'VitalPersonal')).not.toContain('android.permission.health.READ_NUTRITION" tools:node="remove"')
    expect(read(flavor+'VitalPersonal')).not.toContain('android.permission.health.READ_SLEEP" tools:node="remove"')
    for(const perm of ['READ_STEPS','READ_TOTAL_CALORIES_BURNED','READ_DISTANCE']){
      expect(read('main')).toContain('android.permission.health.'+perm)
      expect(read(flavor)).toContain('android.permission.health.'+perm+'" tools:node="remove"')
      expect(read(flavor+'VitalPersonal')).not.toContain('android.permission.health.'+perm+'" tools:node="remove"')
    }
  }
})
it('clears cached sleep on Android revocation while preserving other vitals',async()=>{
  const {mergeVitals}=await import('./vitals.js')
  const a=mergeVitals({days:{'2026-12-21':{sleepMin:420,steps:100}}},{sleepGranted:false},{from:'2026-12-20',today:'2026-12-22'})
  expect(a.days['2026-12-21']).toEqual({steps:100})
})
