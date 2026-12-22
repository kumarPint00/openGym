import {describe,it,expect} from 'vitest'
import {cameraRepTarget,sameCameraRepTarget,prefillCameraReps,reviewedCameraRepCount} from './vital-camera-reps.js'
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
