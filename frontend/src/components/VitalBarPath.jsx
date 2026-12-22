import { useEffect, useMemo, useRef, useState } from 'react'
import { t } from '../lib/i18n.js'
import { useUI } from '../store/useUI.js'
import { Button } from './ui.jsx'
import { BAR_SAMPLE_SECONDS, BAR_MAX_FRAMES, validBarVideo, validBarDuration, barTemplate, findBar, addBarPoint, calibrationScale, barSummary } from '../lib/vital-bar-path.js'
import './VitalBarPath.css'

const abortError = () => new DOMException('Cancelled', 'AbortError')
// Exact frame time is read only when the WebView presents us with frame metadata. Otherwise a
// seek position is approximate; the summary explicitly suppresses calibrated velocity for it.
function frameAt(video, decoder, target, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(abortError()); return }
    let cb, fallback, deadline, done = false
    function clean() {
      clearTimeout(fallback); clearTimeout(deadline)
      video.removeEventListener('seeked', seeked); video.removeEventListener('error', failed)
      signal.removeEventListener('abort', aborted)
      if (cb != null) video.cancelVideoFrameCallback?.(cb)
    }
    function finish(error, frame) {
      if (done) return
      done = true; clean()
      if (error) reject(error); else resolve(frame)
    }
    const aborted = () => finish(abortError())
    const failed = () => finish(new Error('decode'))
    function capture(time, exact) {
      try {
        const ctx = decoder.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(video, 0, 0, decoder.width, decoder.height)
        finish(null, { image: ctx.getImageData(0, 0, decoder.width, decoder.height), t: time, exact })
      } catch (err) { finish(err) }
    }
    function seeked() {
      // Give the frame callback a chance to report the displayed timestamp, but never hang on
      // mobile browsers which do not dispatch callbacks while paused.
      fallback = setTimeout(() => capture(video.currentTime, false), 160)
    }
    function onFrame(_now, meta) {
      if (done) return
      if (Number.isFinite(meta.mediaTime) && Math.abs(meta.mediaTime - target) < 0.12)
        capture(meta.mediaTime, true)
      else cb = video.requestVideoFrameCallback(onFrame)
    }
    video.addEventListener('error', failed); signal.addEventListener('abort', aborted, { once: true })
    deadline = setTimeout(failed, 3500)
    if (Math.abs(video.currentTime - target) < 0.0001 && video.readyState >= 2 && !video.seeking) {
      capture(video.currentTime, false); return
    }
    if (typeof video.requestVideoFrameCallback === 'function') cb = video.requestVideoFrameCallback(onFrame)
    video.addEventListener('seeked', seeked, { once: true })
    try { video.currentTime = target } catch (err) { finish(err) }
  })
}

const num = (n, d = 2) => Number.isFinite(n) ? n.toFixed(d) : '–'
export const vitalBarPathSheet = () => useUI.getState().openSheet(() => <VitalBarPath />)

export default function VitalBarPath() {
  const video = useRef(null), decoder = useRef(null), canvas = useRef(null)
  const job = useRef(null), urlRef = useRef(null), alive = useRef(true), loadingTimer = useRef(null)
  const fileInput = useRef(null), cameraInput = useRef(null)
  const [src, setSrc] = useState(null), [frame, setFrame] = useState(null), [length, setLength] = useState(0)
  const [points, setPoints] = useState([]), [anchor, setAnchor] = useState(null), [cursor, setCursor] = useState(null)
  const [mode, setMode] = useState('bar'), [a, setA] = useState(null), [b, setB] = useState(null)
  const [cm, setCm] = useState(''), [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false), [status, setStatus] = useState('')
  const [reviewed, setReviewed] = useState(false)
  const clearData = () => {
    job.current?.abort(); job.current = null
    clearTimeout(loadingTimer.current)
    setBusy(false); setFrame(null); setLength(0); setPoints([]); setAnchor(null); setCursor(null)
    setMode('bar'); setA(null); setB(null); setCm(''); setConfirmed(false); setReviewed(false)
  }
  const release = () => {
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = null }
  }
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false; clearTimeout(loadingTimer.current)
      job.current?.abort(); release()
    }
  }, [])
  const clear = () => { clearData(); release(); setSrc(null); setStatus('') }
  function choose(ev) {
    const file = ev.target.files?.[0]
    ev.target.value = ''
    if (!file) return
    clear()
    if (!validBarVideo(file)) { setStatus(t('Choose a video no larger than 40 MB.')); return }
    let url
    try { url = URL.createObjectURL(file) } catch { setStatus(t('This video could not be opened on this device.')); return }
    urlRef.current = url; setSrc(url)
    setStatus(t('Opening local video…'))
    loadingTimer.current = setTimeout(() => {
      if (alive.current && urlRef.current === url) fail()
    }, 10000)
  }
  function fail() { clear(); setStatus(t('This video could not be decoded on this device. Try a short MP4 or WebM.')) }
  async function ready(ev) {
    const v = ev.currentTarget
    // Ignore callbacks from a replaced source.
    if (v.src !== urlRef.current) return
    clearTimeout(loadingTimer.current)
    if (!validBarDuration(v.duration) || !v.videoWidth || !v.videoHeight) {
      clear(); setStatus(t('Choose a video up to 25 seconds long.')); return
    }
    if (frame || busy) return
    const scale = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight))
    decoder.current = document.createElement('canvas')
    decoder.current.width = Math.max(1, Math.round(v.videoWidth * scale))
    decoder.current.height = Math.max(1, Math.round(v.videoHeight * scale))
    setLength(v.duration)
    await position(Math.min(0.125, Math.max(0, v.duration - 0.03)), v.duration)
  }
  async function position(target, duration = length) {
    if (!video.current || !decoder.current || !duration || job.current) return
    const controller = new AbortController()
    job.current = controller; setBusy(true)
    try {
      const f = await frameAt(video.current, decoder.current, Math.min(Math.max(0, target), Math.max(0, duration - 0.02)), controller.signal)
      if (alive.current && job.current === controller) {
        setFrame(f); setCursor(null); setStatus(t('Choose the same visible bar or marker point on the frame.'))
      }
    } catch (e) {
      if (alive.current && job.current === controller) setStatus(e.name === 'AbortError' ? t('Cancelled') : t('Could not read this frame. Try a different time.'))
    } finally {
      if (job.current === controller) { job.current = null; if (alive.current) setBusy(false) }
    }
  }
  function mark(p) {
    if (!frame || busy || !p) return
    setCursor(p)
    if (mode === 'a') { setA({ ...p, t: frame.t }); setB(null); setConfirmed(false); setMode('b'); return }
    if (mode === 'b') {
      if (!a || Math.abs(a.t-frame.t)>0.001) { setStatus(t('Mark both reference endpoints in the same video frame.')); setMode('a'); return }
      setB({ ...p, t: frame.t }); setConfirmed(false); setMode('bar'); return
    }
    const mark = { ...p, t: frame.t, exact: frame.exact }
    setPoints(old => addBarPoint(old, mark)); setAnchor({ point: mark, frame, template: barTemplate(frame.image, mark) })
    setReviewed(false)
    setStatus(t('Point marked. Track motion automatically or step to another frame and add a manual point.'))
  }
  async function track() {
    if (!anchor || !video.current || !decoder.current || busy || job.current) return
    if (!anchor.template) { setStatus(t('This point has too little texture. Pick a distinctive edge or manually mark each frame.')); return }
    const controller = new AbortController(), v = video.current, c = decoder.current
    job.current = controller; setBusy(true); setReviewed(false)
    let tracked = [...points.filter(p => p.t < anchor.point.t - 0.001), anchor.point], previous = anchor.point, stop = '', latest = anchor.frame
    const end = Math.min(length - 0.02, anchor.point.t + 20)
    try {
      for (let time = anchor.point.t + BAR_SAMPLE_SECONDS; time <= end && tracked.length < BAR_MAX_FRAMES; time += BAR_SAMPLE_SECONDS) {
        if (controller.signal.aborted) throw abortError()
        const f = await frameAt(v, c, time, controller.signal)
        if (f.t <= previous.t) continue
        if (f.t - previous.t > 0.3) { stop = 'gap'; break }
        const match = findBar(f.image, previous, anchor.template)
        if (!match.ok) { stop = match.reason; break }
        const p = { x: match.x, y: match.y, t: f.t, exact: f.exact }
        tracked.push(p); previous = p; latest = f
        if (alive.current && job.current === controller && tracked.length % 8 === 0) {
          setPoints([...tracked]); setFrame(f)
          setStatus(t('Tracking: {0} frames…', tracked.length))
        }
      }
    } catch (e) { stop = e.name === 'AbortError' ? 'cancelled' : 'decode' }
    finally {
      if (alive.current && job.current === controller) {
        setPoints(tracked); setFrame(latest); setCursor(null)
        setAnchor(null) // require a fresh mark before re-running; never track stale media
        const labels = {
          ambiguous: 'Tracking stopped: more than one similar-looking point. Mark manually.',
          lost: 'Tracking stopped: the selected point became hard to see. Mark manually.',
          'too-fast': 'Tracking stopped: the point moved beyond the search area. Mark manually.',
          gap: 'Tracking stopped: a gap between decoded frames. Mark manually.',
          decode: 'Tracking stopped: a frame could not be decoded. Mark manually.',
          cancelled: 'Tracking cancelled. Only accepted points are shown.'
        }
        setStatus(t(labels[stop] || 'Tracking finished. Check the marked path before using the measurements.'))
        job.current = null; setBusy(false)
      }
    }
  }
  const scale = calibrationScale(a, b, Number(cm), confirmed)
  const summary = useMemo(() => barSummary(points, reviewed ? scale : null), [points, scale, reviewed])
  useEffect(() => {
    if (!frame || !canvas.current) return
    const c = canvas.current, ctx = c.getContext('2d')
    c.width = frame.image.width; c.height = frame.image.height
    ctx.putImageData(frame.image, 0, 0)
    const path = (ps, color, line = 2) => {
      if (!ps.length) return
      ctx.strokeStyle = color; ctx.lineWidth = line; ctx.beginPath()
      ps.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x,p.y)); ctx.stroke()
    }
    const dot = (p, color, radius = 4) => {
      if (!p) return
      ctx.beginPath(); ctx.arc(p.x,p.y,radius,0,Math.PI*2); ctx.fillStyle=color; ctx.fill()
      ctx.lineWidth=1; ctx.strokeStyle='#121212'; ctx.stroke()
    }
    path(points,'#b9f526'); const current = points.find(p => Math.abs(frame.t-p.t) < 0.001)
    dot(current,'#b9f526',5); if (a && b) path([a,b],'#4adeff')
    dot(a,'#4adeff'); dot(b,'#4adeff'); dot(cursor,'#fff',3)
  }, [frame,points,a,b,cursor])
  function onCanvas(ev) {
    if (!frame || busy) return
    const r=ev.currentTarget.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) return
    mark({ x:Math.min(frame.image.width-1,Math.max(0,Math.round((ev.clientX-r.left)*frame.image.width/r.width))), y:Math.min(frame.image.height-1,Math.max(0,Math.round((ev.clientY-r.top)*frame.image.height/r.height))) })
  }
  function onKey(ev) {
    if (!frame || busy || !['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Enter',' '].includes(ev.key)) return
    ev.preventDefault()
    const p=cursor || {x:Math.round(frame.image.width/2),y:Math.round(frame.image.height/2)}
    if (ev.key==='Enter' || ev.key===' ') { mark(p); return }
    setCursor({x:Math.min(frame.image.width-1,Math.max(0,p.x+(ev.key==='ArrowRight'?1:ev.key==='ArrowLeft'?-1:0))),y:Math.min(frame.image.height-1,Math.max(0,p.y+(ev.key==='ArrowDown'?1:ev.key==='ArrowUp'?-1:0)))})
  }
  return <section className="vital-bar-path">
    <h3>{t('Bar path & tempo')}</h3>
    <p className="small muted">{t('Use a fixed side-on video showing a distinctive plate or bar marker. Video stays on this device and is not saved or uploaded. Maximum 25 seconds, 40 MB. This is 2D motion tracking, not a form diagnosis or validated velocity sensor.')}</p>
    <div className="row wrap vbp-row">
      <Button disabled={busy} onClick={()=>fileInput.current?.click()}>{t('Choose training video')}</Button>
      <Button disabled={busy} onClick={()=>cameraInput.current?.click()}>{t('Record training video')}</Button>
      {src && <Button variant="ghost" onClick={clear}>{t('Clear video')}</Button>}
    </div>
    <input ref={fileInput} type="file" accept="video/*" aria-label={t('Choose training video file')} hidden onChange={choose}/>
    <input ref={cameraInput} type="file" accept="video/*" capture="environment" aria-label={t('Record training video file')} hidden onChange={choose}/>
    {src && <video key={src} className="vbp-decoder" ref={video} src={src} muted playsInline preload="auto" aria-hidden="true" onLoadedData={ready} onError={ev=>{if(ev.currentTarget.src===urlRef.current) fail()}}/>}
    {frame && <>
      <canvas ref={canvas} className="vbp-frame" tabIndex={busy ? -1 : 0} role="button"
        aria-label={t('Video frame. Tap to mark a point, or use arrow keys and Enter.')} onClick={onCanvas} onKeyDown={onKey}/>
      <div className="small dim" data-testid="vbp-time">{num(frame.t)} s · {frame.exact ? t('Frame timestamp') : t('Approximate seek time')}</div>
      <label className="vbp-label">{t('Video time')} <input type="range" aria-label={t('Video time')} min="0" max={Math.max(0,length-0.02)} step={BAR_SAMPLE_SECONDS} value={frame.t} disabled={busy} onChange={e=>position(Number(e.target.value))}/></label>
      <div className="row wrap vbp-row">
        <Button disabled={busy} onClick={()=>position(frame.t-BAR_SAMPLE_SECONDS)}>{t('Previous frame sample')}</Button>
        <Button disabled={busy} onClick={()=>position(frame.t+BAR_SAMPLE_SECONDS)}>{t('Next frame sample')}</Button>
      </div>
      <fieldset disabled={busy} className="vbp-field">
        <legend>{t('What to mark')}</legend>
        {['bar','a','b'].map((id,i)=><label key={id}><input type="radio" name="vbp-mode" checked={mode===id} onChange={()=>setMode(id)}/> {t(['Bar point','Reference point A','Reference point B'][i])}</label>)}
      </fieldset>
      <p className="small muted">{t('Mark the bar point, then track up to 20 seconds (replacing later marks). If the point disappears or becomes ambiguous, tracking stops. You can step through the video and correct points by marking them yourself.')}</p>
      <div className="row wrap vbp-row">
        <Button variant="primary" disabled={busy || !anchor} onClick={track}>{t('Track motion')}</Button>
        <Button disabled={busy || !points.length} onClick={()=>{setPoints([]);setAnchor(null);setReviewed(false)}}>{t('Clear path')}</Button>
        {busy && <Button onClick={()=>job.current?.abort()}>{t('Stop analysis')}</Button>}
      </div>
      <details className="vbp-field">
        <summary>{t('Optional distance calibration')}</summary>
        <p className="small muted">{t('Mark two endpoints of a known length in the same plane as the bar. Enter its actual length, not an assumed plate diameter. Only use a fixed side-on camera without zoom or perspective changes.')}</p>
        <label className="vbp-label">{t('Known reference length (cm)')} <input aria-label={t('Known reference length (cm)')} className="input" type="number" min="1" max="1000" value={cm} disabled={busy} onChange={e=>{setCm(e.target.value);setConfirmed(false)}}/></label>
        <label><input type="checkbox" checked={confirmed} disabled={busy || !a || !b} onChange={e=>setConfirmed(e.target.checked)}/> {t('The known reference is in the bar plane and the camera is fixed.')}</label>
        <div className="small dim">{scale ? t('Scale accepted. Distances are projected onto the image plane.') : t('No valid scale. Results remain in image pixels.')}</div>
      </details>
    </>}
    <p role="status" aria-live="polite" className="small muted">{status}</p>
    {summary && <div className="vbp-results">
      <h4>{t('Observed path')}</h4>
      <label><input type="checkbox" disabled={busy} checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> {t('I checked that the recorded points follow the same bar marker.')}</label>
      <p>{summary.samples} {t('points')} · {num(summary.seconds)} s<br/>{t('Horizontal range')}: {num(summary.horizontal,1)} px{summary.metric ? ' ('+num(summary.metric.horizontal*100,1)+' cm)' : ''}<br/>{t('Vertical range')}: {num(summary.vertical,1)} px{summary.metric ? ' ('+num(summary.metric.vertical*100,1)+' cm)' : ''}</p>
      <h4>{t('Observed up/down movement phases')}</h4>
      <p className="small muted">{t('Not a verified repetition count. Clip edges can be partial movements. Speed is average projected vertical displacement divided by actual frame time, only with reviewed points, known scale and adequate timestamps.')}</p>
      {summary.phases.length ? <table className="vbp-table"><thead><tr><th>{t('Direction')}</th><th>{t('Time')}</th><th>{t('Avg vertical speed')}</th></tr></thead><tbody>
        {summary.phases.map((p,i)=><tr key={i}><td>{t(p.direction==='up'?'Up':'Down')}{p.edge?' *':''}</td><td>{p.exact?'':'≈'}{num(p.seconds)} s</td><td>{p.speed==null?'–':num(p.speed)+' m/s'}</td></tr>)}
      </tbody></table> : <p className="small muted">{t('Not enough vertical movement to identify phases.')}</p>}
      <div className="small dim">{t('* May be a partial phase at the edge of the selected clip.')}</div>
    </div>}
  </section>
}
