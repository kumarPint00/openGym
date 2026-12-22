import {describe,it,expect} from 'vitest'
import {cameraRepTarget,sameCameraRepTarget,prefillCameraReps,reviewedCameraRepCount,cameraRepMode} from './vital-camera-reps.js'
function state(id='0025'){
  return {active:{id:'workout',start:123,cur:0,entries:[{id,target:{sets:2,reps:8},sets:[{r:8,w:60,done:false},{r:8,w:60,done:false}]}]}}
}
describe('camera reps guarded prefill',()=>{
  it('fills only current matching bilateral barbell draft without logging',()=>{
    const s=state();const target=cameraRepTarget(s,{},false,'0025')
    expect(target).toMatchObject({exerciseId:'0025',idx:0,i:0})
    expect(prefillCameraReps(s,target,2,{},false)).toBe(true)
    expect(s.active.entries[0].sets).toEqual([{r:2,w:60,done:false},{r:8,w:60,done:false}])
    expect(prefillCameraReps(s,target,3,{},false)).toBe(false)
  })
  it('rejects changed rows or exercise, pause, rest, circuit and complex forms',()=>{
    const s=state()
    expect(cameraRepTarget(s,{},false,'0043')).toBeNull()
    expect(cameraRepTarget(state('custom'),{},false,'custom')).toBeNull()
    expect(cameraRepTarget(s,{timer:{ready:false}},false,'0025')).toBeNull()
    expect(cameraRepTarget(s,{work:{}},false,'0025')).toBeNull()
    expect(cameraRepTarget(s,{},true,'0025')).toBeNull()
    const target=cameraRepTarget(s,{},false,'0025')
    s.active.entries[0].sets[0].r=11
    expect(sameCameraRepTarget(target,s,{},false)).toBe(false)
    s.active.entries[0].sets[0].type='dropset'
    expect(cameraRepTarget(s,{},false,'0025')).toBeNull()
    s.active.pausedAt=123
    expect(cameraRepTarget(s,{},false,'0025')).toBeNull()
  })
  it('only proposes reviewed exact guarded complete cycles after clean capture finish',()=>{
    const capture={summary:{samples:20,contiguous:true,metric:{vertical:.45},cycles:[{exact:true},{exact:true}],matchQuality:{samples:20}},reviewed:true,guard:'verified',timing:'frame',reason:'cancelled'}
    expect(reviewedCameraRepCount(capture)).toBe(2)
    for(const patch of [{reviewed:false},{guard:'manual'},{guard:'invalid'},{timing:'approx'},{reason:'lost'},{reason:'gap'}])expect(reviewedCameraRepCount({...capture,...patch})).toBeNull()
    expect(reviewedCameraRepCount({...capture,summary:{...capture.summary,metric:{vertical:.01}}})).toBeNull()
    expect(reviewedCameraRepCount({...capture,summary:{...capture.summary,contiguous:false}})).toBeNull()
  })
})

describe('guided equipment camera draft prefill',()=>{
  it('offers 22 reviewed non-barbell IDs and refuses unknown, timed, unilateral and arbitrary exercises',()=>{
    const ids=['0748','0757','0770','1595','0752','0766','0765','0755','0739','2224','0740','1575','0743','1992','1583','0744','4327','0198','0238','0201','0861','5090']
    expect(ids.every(id=>cameraRepTarget(state(id),{},false,id)?.mode===cameraRepMode(id))).toBe(true)
    expect(cameraRepMode('1425')).toBeNull() // single-leg variant
    expect(cameraRepMode('custom')).toBeNull()
  })
  it('requires the exact selected guided stroke format, not just any vertical movement',()=>{
    const target=cameraRepTarget(state('2224'),{},false,'2224')
    const capture={target,reviewed:true,guard:'verified',timing:'frame',reason:'finished',summary:{samples:24,contiguous:true,metric:{vertical:.25,motion:.4},cycles:[{exact:true}],matchQuality:{samples:24},guided:true,strokeValid:true}}
    expect(reviewedCameraRepCount(capture)).toBe(1)
    for(const patch of [{guided:false},{strokeValid:false},{metric:{vertical:.3,motion:.02}}])
      expect(reviewedCameraRepCount({...capture,summary:{...capture.summary,...patch}})).toBeNull()
  })
})
