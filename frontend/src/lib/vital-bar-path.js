// Local, deterministic template matching. Pixels and frame times remain in memory.
// No classification, diagnosis, pose estimation or user-data calls.
export const BAR_VIDEO_MAX_BYTES = 40 * 1024 * 1024
export const BAR_VIDEO_MAX_SECONDS = 25
export const BAR_SAMPLE_SECONDS = 0.125
export const BAR_MAX_FRAMES = 161

const finite = Number.isFinite
export const validBarVideo = file => !!file && file.size > 0 && file.size <= BAR_VIDEO_MAX_BYTES &&
  (file.type?.startsWith('video/') || (!file.type && /\.(mp4|mov|webm|m4v)$/i.test(file.name || '')))
export const validBarDuration = secs => finite(secs) && secs > 0 && secs <= BAR_VIDEO_MAX_SECONDS

// A 21×21 patch sampled every 2px, fixed against the first frame (no template drift).
const half = 10
function patch(frame, x, y) {
  x = Math.round(x); y = Math.round(y)
  if (x < half || y < half || x >= frame.width - half || y >= frame.height - half) return null
  const pixels = new Float64Array(121)
  let i = 0, sum = 0, squares = 0
  for (let dy = -half; dy <= half; dy += 2) for (let dx = -half; dx <= half; dx += 2) {
    const k = ((y + dy) * frame.width + x + dx) * 4
    const value = 0.299 * frame.data[k] + 0.587 * frame.data[k + 1] + 0.114 * frame.data[k + 2]
    pixels[i++] = value; sum += value; squares += value * value
  }
  const mean = sum / i
  const deviation = Math.sqrt(Math.max(0, squares / i - mean ** 2))
  if (deviation < 12) return null // too uniform to track reliably
  for (let k = 0; k < i; k++) pixels[k] = (pixels[k] - mean) / deviation
  return pixels
}
export const barTemplate = (frame, point) => patch(frame, point.x, point.y)
const correlation = (a, b) => {
  if (!a || !b) return -1
  let cross = 0
  for (let i = 0; i < a.length; i++) cross += a[i] * b[i]
  return cross / a.length
}

// Local search around the last accepted position. Independent second peak checks protect against
// confusing similar weights or stationary background details. Stop at an edge, not extrapolate.
export function findBar(frame, previous, template, radius = 34) {
  if (!template) return { ok: false, reason: 'low-texture' }
  const x0 = Math.round(previous.x), y0 = Math.round(previous.y)
  let best = { score: -1 }
  const candidates = []
  const rate = (x, y) => {
    const score = correlation(template, patch(frame, x, y))
    const p = { x, y, score }
    candidates.push(p)
    if (score > best.score) best = p
  }
  for (let dy = -radius; dy <= radius; dy += 2) for (let dx = -radius; dx <= radius; dx += 2) rate(x0 + dx, y0 + dy)
  const coarse = best
  if (coarse.score < 0.65) return { ok: false, reason: 'lost' }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) rate(coarse.x + dx, coarse.y + dy)
  if (best.score < 0.8) return { ok: false, reason: 'lost' }
  if (Math.abs(best.x - x0) >= radius - 2 || Math.abs(best.y - y0) >= radius - 2) return { ok: false, reason: 'too-fast' }
  // Refine the competing coarse peak too, otherwise an odd-pixel shift can hide an identical
  // second marker just because the coarse grid landed on the other one.
  const peak = best
  const rival = candidates.reduce((max, p) => Math.hypot(p.x - peak.x, p.y - peak.y) >= 9 && p.score > max.score ? p : max, { score: -1 })
  let second = rival.score
  if (rival.score > 0.55) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (Math.hypot(rival.x + dx - peak.x, rival.y + dy - peak.y) >= 9)
      second = Math.max(second, correlation(template, patch(frame, rival.x + dx, rival.y + dy)))
  }
  if (best.score - second < 0.055) return { ok: false, reason: 'ambiguous' }
  return { ok: true, ...best, margin: best.score - second }
}

export function addBarPoint(points, p) {
  if (!p || ![p.x, p.y, p.t].every(finite) || p.t < 0) return points
  return [...points.filter(q => Math.abs(q.t - p.t) > 0.0001), p]
    .sort((a, b) => a.t - b.t).slice(0, BAR_MAX_FRAMES)
}

export function calibrationScale(a, b, cm, confirmed) {
  if (!confirmed || !a || !b || !finite(cm) || cm <= 0 || cm > 1000) return null
  if (finite(a.t) && finite(b.t) && Math.abs(a.t - b.t) > 0.001) return null
  const distancePx = Math.hypot(a.x - b.x, a.y - b.y)
  return distancePx >= 20 ? cm / 100 / distancePx : null
}

// Screen-space vertical reversals (never assume concentric versus eccentric).
// Dense, contiguous precise samples are needed for a defensible calibrated phase speed. Edges
// can be partial phases, and are explicitly labelled. Manual marks remain approximate.
export function barSummary(points, scale = null) {
  const p = points.filter(q => [q.x, q.y, q.t].every(finite))
  if (p.length < 2 || p.some((q, i) => i && q.t <= p[i - 1].t)) return null
  const horizontal = Math.max(...p.map(q => q.x)) - Math.min(...p.map(q => q.x))
  const vertical = Math.max(...p.map(q => q.y)) - Math.min(...p.map(q => q.y))
  const threshold = Math.max(7, vertical * 0.18)
  const marks = [0]
  let direction = 0, peak = 0
  for (let i = 1; i < p.length; i++) {
    const delta = p[i].y - p[peak].y
    if (!direction) {
      if (Math.abs(p[i].y - p[0].y) >= threshold) { direction = Math.sign(p[i].y - p[0].y); peak = i }
    } else if (Math.sign(delta) === direction) peak = i
    else if (Math.abs(delta) >= threshold) { marks.push(peak); direction *= -1; peak = i }
  }
  if (peak > marks.at(-1) && Math.abs(p[peak].y - p[marks.at(-1)].y) >= threshold) marks.push(peak)
  const phases = marks.slice(1).map((end, i) => {
    const extremum = marks[i]
    // Ignore waiting/holding at the starting extreme when measuring the moving phase.
    let start=extremum
    while(start+1<end && Math.abs(p[start+1].y-p[extremum].y)<=2) start++
    const a=p[start], b=p[end], seconds=b.t-a.t, displacement=Math.abs(a.y-b.y)
    const holdBefore=a.t-p[extremum].t
    const segment = p.slice(start, end + 1)
    const exact = segment.length >= 3 && segment.every((q, k) => q.exact === true && (!k || q.t - segment[k - 1].t <= 0.3))
    return { direction: b.y < a.y ? 'up' : 'down', seconds, exact, holdBefore, displacement, startY: p[extremum].y, endY: b.y,
      speed: exact && scale > 0 && seconds >= 0.24 ? displacement * scale / seconds : null,
      edge: i === 0 || end === marks.at(-1), start: a.t, end: b.t }
  })
  const contiguous = p.every((q,k) => !k || q.t-p[k-1].t <= 0.3)
  // A candidate repetition is a *closed* excursion, not just any adjacent up/down pair.
  // Both legs must be substantial; the return must be within a small tolerance of its
  // starting level. Starting midway through a rep or stopping short does not count it.
  const cycles = []
  const minimum = Math.max(12, vertical * 0.65)
  if (contiguous) for (let i=0; i+1<phases.length;) {
    const first=phases[i], second=phases[i+1]
    const smaller=Math.min(first.displacement,second.displacement)
    if (first.direction !== second.direction && smaller >= minimum &&
      first.seconds >= 0.24 && second.seconds >= 0.24 &&
      Math.abs(first.startY-second.endY) <= Math.max(3,smaller*0.12)) {
      cycles.push({ start:first.start, end:second.end, seconds:second.end-first.start,
        up: first.direction==='up'?first.seconds:second.seconds,
        down: first.direction==='down'?first.seconds:second.seconds,
        pause:second.holdBefore, exact:first.exact&&second.exact })
      i+=2
    } else i++
  }
  // Robust sampled peak: the largest absolute projected vertical displacement over at
  // least three consecutive actual timestamped frames, 0.2–0.5s window; not instantaneous speed.
  let peakWindowSpeed=null
  if (scale>0 && contiguous) for (let i=2;i<p.length;i++) {
    const a=p[i-2], b=p[i-1], c=p[i], dt=c.t-a.t
    if ([a,b,c].every(q=>q.exact===true) && dt>=0.2 && dt<=0.5) {
      peakWindowSpeed=Math.max(peakWindowSpeed||0,Math.abs(c.y-a.y)*scale/dt)
    }
  }
  const accepted=p.filter(q=>finite(q.score)&&finite(q.margin))
  const matchQuality=accepted.length?{samples:accepted.length,minScore:Math.min(...accepted.map(q=>q.score)),minMargin:Math.min(...accepted.map(q=>q.margin))}:null
  return { samples: p.length, horizontal, vertical, seconds: p.at(-1).t - p[0].t, phases,
    pairs: Math.floor(phases.length / 2), cycles, contiguous, peakWindowSpeed, matchQuality,
    metric: scale > 0 ? { horizontal: horizontal * scale, vertical: vertical * scale } : null }
}

// Project a tracked point onto a manually marked straight equipment stroke. The
// guide marks are NOT a distance calibration: a separate fixed reference is still
// required for physical speed and active-set prefill. The full path must remain
// in the corridor and return to the chosen start, not merely reverse anywhere.
export function equipmentStroke(start, turn) {
  if(!start||!turn||![start.x,start.y,turn.x,turn.y].every(finite))return null
  const dx=turn.x-start.x,dy=turn.y-start.y,length=Math.hypot(dx,dy)
  return length>=30?{x:start.x,y:start.y,ux:dx/length,uy:dy/length,length}:null
}
export function projectStrokePoint(p, stroke) {
  const dx=p.x-stroke.x,dy=p.y-stroke.y
  return {along:dx*stroke.ux+dy*stroke.uy,across:dx*stroke.uy-dy*stroke.ux}
}
export function guidedStrokeSummary(points,scale,stroke) {
  if(!stroke)return null
  const raw=barSummary(points,scale)
  if(!raw)return null
  const L=stroke.length, startTolerance=Math.max(4,L*.15), corridor=Math.max(5,L*.16)
  const coords=points.map(p=>projectStrokePoint(p,stroke))
  const projected=points.map((p,i)=>({...p,x:coords[i].across,y:-coords[i].along}))
  const phase=barSummary(projected,scale)
  if(!phase)return null
  const strokeValid=raw.contiguous&&
    Math.abs(coords[0].along)<=startTolerance&&
    coords.every(({along,across})=>Math.abs(across)<=corridor&&along>=-startTolerance&&along<=L*1.18)
  const cycles=strokeValid?phase.cycles.filter(c=>{
    const indices=points.map((p,i)=>i).filter(i=>points[i].t>=c.start-1e-6&&points[i].t<=c.end+1e-6)
    if(indices.length<3)return false
    const motion=indices.map(i=>coords[i].along)
    return Math.abs(motion[0])<=startTolerance&&Math.abs(motion.at(-1))<=startTolerance&&
      Math.max(...motion)>=L*.8
  }):[]
  return {...raw,guided:true,strokeValid,
    motion:phase.vertical,metric:raw.metric?{...raw.metric,motion:phase.vertical*scale}:null,
    cycles,phases:strokeValid?phase.phases:[],peakWindowSpeed:strokeValid?phase.peakWindowSpeed:null}
}
