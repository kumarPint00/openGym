import { describe, expect, it } from 'vitest'
import { barTemplate, findBar, addBarPoint, calibrationScale, barSummary, equipmentStroke, guidedStrokeSummary, validBarVideo, validBarDuration, BAR_VIDEO_MAX_BYTES } from './vital-bar-path.js'
function frame(points = []) {
  const width = 150, height = 120, data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) { data[i*4+3] = 255; data.fill(15, i*4, i*4+3) }
  for (const [cx, cy] of points) for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
    const i = ((cy+y)*width+cx+x)*4
    data.fill((x<0 && y<0) || (x>1 && y>2) ? 245 : 95, i, i+3)
  }
  return { width, height, data }
}
describe('private bar-path analysis', () => {
  it('tracks a distinctive moving bar marker without moving the initial fixed template', () => {
    const t = barTemplate(frame([[55,80]]), {x:55,y:80})
    let prev = {x:55,y:80}
    for (const [x,y] of [[58,72],[62,64],[63,57],[64,49],[66,57],[67,65]]) {
      const found = findBar(frame([[x,y]]), prev, t)
      expect(found.ok).toBe(true); expect([found.x,found.y]).toEqual([x,y]); prev = found
    }
  })
  it('rejects low texture, disappearing marks, lookalikes and motion beyond the search bound', () => {
    const t = barTemplate(frame([[55,80]]), {x:55,y:80})
    expect(barTemplate(frame(), {x:50,y:50})).toBeNull()
    expect(findBar(frame(), {x:55,y:80}, t).ok).toBe(false)
    expect(findBar(frame([[44,70],[66,70]]), {x:55,y:80}, t).reason).toBe('ambiguous')
    expect(findBar(frame([[89,80]]), {x:55,y:80}, t).reason).toBe('too-fast')
  })
  it('measures projected excursion and vertical phase speed only with confirmed calibration and dense exact times', () => {
    const p = [80,70,60,50,60,70,80].map((y,i) => ({x:50,y,t:i*0.125,exact:true}))
    const scale = calibrationScale({x:20,y:20},{x:20,y:70},50,true)
    expect(scale).toBeCloseTo(0.01)
    const result = barSummary(p,scale)
    expect(result.metric.vertical).toBeCloseTo(0.3)
    expect(result.phases.map(v=>v.direction)).toEqual(['up','down'])
    expect(result.phases[0].seconds).toBeCloseTo(0.375)
    expect(result.phases[0].speed).toBeCloseTo(0.8)
    expect(barSummary(p,null).phases.every(v=>v.speed===null)).toBe(true)
    expect(barSummary(p.map(v=>({...v,exact:false})),scale).phases.every(v=>v.speed===null)).toBe(true)
    expect(barSummary(p.filter((_,i)=>i%3===0),scale).phases.every(v=>v.speed===null)).toBe(true)
    expect(calibrationScale({x:1,y:1},{x:2,y:2},50,true)).toBeNull()
    expect(calibrationScale({x:20,y:20},{x:20,y:70},50,false)).toBeNull()
  })
  it('sorts and replaces corrected marks; bounds file length and type', () => {
    let p=addBarPoint([], {x:1,y:2,t:1})
    p=addBarPoint(p,{x:2,y:3,t:0})
    p=addBarPoint(p,{x:4,y:5,t:1})
    expect(p.map(v=>v.x)).toEqual([2,4])
    expect(validBarVideo({type:'video/mp4',size:BAR_VIDEO_MAX_BYTES})).toBe(true)
    expect(validBarVideo({type:'video/mp4',size:BAR_VIDEO_MAX_BYTES+1})).toBe(false)
    expect(validBarVideo({type:'image/png',size:50})).toBe(false)
    expect(validBarDuration(Infinity)).toBe(false)
    expect(validBarDuration(26)).toBe(false)
  })
})

describe('closed repetition cycles and velocity gates',()=>{
  const timed=(ys,exact=true)=>ys.map((y,i)=>({x:50,y,t:i*0.125,exact}))
  it('counts full excursions, excludes partial end segments and initial wait, reports turn pause',()=>{
    const r=barSummary(timed([80,80,80,70,60,50,50,50,60,70,80,80,80,70,60,50,60,70,80,70,60]),0.01)
    expect(r.cycles).toHaveLength(2)
    expect(r.cycles[0].up).toBeCloseTo(0.375)
    expect(r.cycles[0].down).toBeCloseTo(0.375)
    expect(r.cycles[0].pause).toBeCloseTo(0.25)
    expect(r.cycles[0].seconds).toBeCloseTo(1)
    expect(r.peakWindowSpeed).toBeCloseTo(0.8)
  })
  it('does not count incomplete excursions or gaps and withholds velocity without actual timestamps',()=>{
    expect(barSummary(timed([80,70,60,50,60,66])).cycles).toHaveLength(0)
    expect(barSummary(timed([80,79,80,78,80])).cycles).toHaveLength(0)
    const exact=[80,70,60,50,60,70,80]
    expect(barSummary(timed(exact,false),0.01).peakWindowSpeed).toBeNull()
    const gap=timed(exact).map((p,i)=>({...p,t:p.t+(i>=4?1:0)}))
    expect(barSummary(gap,0.01).cycles).toHaveLength(0)
    expect(barSummary(gap,0.01).peakWindowSpeed).toBeNull()
    expect(barSummary(timed(exact),null).peakWindowSpeed).toBeNull()
  })
})


describe('guided straight equipment stroke',()=>{
  const guide=equipmentStroke({x:40,y:80},{x:100,y:20})
  const series=(levels,offset=()=>0,exact=true)=>levels.map((n,i)=>({
    x:40+guide.ux*n+guide.uy*offset(i),
    y:80+guide.uy*n-guide.ux*offset(i),
    t:i*.125,exact,score:.95,margin:.2
  }))
  const L=guide.length, full=[0,.25,.5,.75,1,.75,.5,.25,0,.25,.5,.75,1,.75,.5,.25,0].map(v=>v*L)
  it('counts calibrated diagonal rail excursions, preserving screen-space metrics and projected speed',()=>{
    const r=guidedStrokeSummary(series(full),.005,guide)
    expect(r.strokeValid).toBe(true)
    expect(r.cycles).toHaveLength(2)
    expect(r.metric.motion).toBeCloseTo(L*.005)
    expect(r.metric.horizontal).toBeCloseTo(.3)
    expect(r.metric.vertical).toBeCloseTo(.3)
    expect(r.peakWindowSpeed).toBeCloseTo(L*.005/.5)
    expect(r.cycles.every(c=>c.exact)).toBe(true)
  })
  it('supports horizontal travel even when screen vertical motion is zero',()=>{
    const g=equipmentStroke({x:10,y:80},{x:90,y:80})
    const levels=[0,20,40,60,80,60,40,20,0]
    const r=guidedStrokeSummary(levels.map((n,i)=>({x:10+n,y:80,t:i*.125,exact:true})),.005,g)
    expect(r.metric.vertical).toBe(0)
    expect(r.metric.motion).toBeCloseTo(.4)
    expect(r.cycles).toHaveLength(1)
  })
  it('rejects truncated stroke, cross-axis movement, midstroke start, overshoot, gaps, and absent axis',()=>{
    expect(guidedStrokeSummary(series(full.map(x=>x*.5)),.005,guide).cycles).toHaveLength(0)
    for(const points of [
      series(full,i=>i===3?30:0),series(full.slice(2)),series(full.map(v=>v*1.4)),
      series(full).map((p,i)=>({...p,t:p.t+(i>3?1:0)}))
    ]){
      const r=guidedStrokeSummary(points,.005,guide)
      expect(r.strokeValid).toBe(false)
      expect(r.cycles).toHaveLength(0)
      expect(r.peakWindowSpeed).toBeNull()
    }
    expect(equipmentStroke({x:40,y:80},{x:40,y:82})).toBeNull()
    expect(guidedStrokeSummary(series(full),.005,null)).toBeNull()
    expect(guidedStrokeSummary(series(full,()=>0,false),.005,guide).peakWindowSpeed).toBeNull()
  })
})
