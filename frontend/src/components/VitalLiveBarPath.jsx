import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from './ui.jsx'
import { t } from '../lib/i18n.js'
import { BAR_MAX_FRAMES, BAR_SAMPLE_SECONDS, barTemplate, findBar, calibrationScale, barSummary, equipmentStroke, projectStrokePoint, guidedStrokeSummary } from '../lib/vital-bar-path.js'
import VitalBarMetrics from './VitalBarMetrics.jsx'
import VitalCameraRepReview from './VitalCameraRepReview.jsx'
import './VitalBarPath.css'

const MAX_SETUP_MS=120000, MAX_TRACK_SEC=20, MAX_WORK_SET_SEC=75, MAX_REVIEW=32
const fnum=n=>Number.isFinite(n)?n.toFixed(2):'–'
const stopTracks=s=>s?.getTracks().forEach(tr=>tr.stop())
function cameraFrame(video,canvas) {
  if(video.readyState<2||!video.videoWidth||!video.videoHeight) return null
  const scale=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight))
  const w=Math.max(1,Math.round(video.videoWidth*scale)),h=Math.max(1,Math.round(video.videoHeight*scale))
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(video,0,0,w,h)
  return ctx.getImageData(0,0,w,h)
}
const messages={
  'low-texture':'The chosen marker has too little texture. Select a clear edge or pattern.',
  ambiguous:'Tracking stopped: similar-looking markers became ambiguous.',
  lost:'Tracking stopped: the marked point could no longer be found with sufficient contrast.',
  'too-fast':'Tracking stopped: the marker moved outside the search area.',
  gap:'Tracking stopped: live frame timestamps were discontinuous.',
  stalled:'Tracking stopped: the camera stopped delivering frames.',
  'setup-timeout':'Camera setup timed out. Open the camera again to retry.',
  reference:'Tracking stopped: the fixed calibration reference moved or became ambiguous. Recalibrate.',
  dimensions:'Tracking stopped: the camera frame size changed.',
  interrupted:'Camera stopped because the app became hidden.',
  ended:'Camera stream ended.',
  cancelled:'Live tracking stopped. Review the accepted samples.',
  finished:'Live analysis finished. Review the accepted samples.'
}

export default function VitalLiveBarPath({onBack,targetSet,exerciseName,close}) {
  const videoRef=useRef(null), displayRef=useRef(null), session=useRef(null), mounted=useRef(true)
  const snapshots=useRef([])
  // Ordinary analytical clips retain the original 20s bound. A selected workout set
  // gets a longer, still bounded sampling window for normal slower lifting cadence.
  const guided=!!(targetSet?.mode&&targetSet.mode!=='barbell')
  const maxSec=targetSet?MAX_WORK_SET_SEC:MAX_TRACK_SEC
  const maxFrames=targetSet?Math.ceil(maxSec/BAR_SAMPLE_SECONDS)+1:BAR_MAX_FRAMES
  const snapshotStride=targetSet?Math.max(6,Math.ceil(maxFrames/(MAX_REVIEW-1))):6
  const [stage,setStage]=useState('idle'), [status,setStatus]=useState(''), [image,setImage]=useState(null)
  const [points,setPoints]=useState([]),[cursor,setCursor]=useState(null),[target,setTarget]=useState(null)
  const [mode,setMode]=useState('bar'),[a,setA]=useState(null),[b,setB]=useState(null),[cm,setCm]=useState('')
  const [strokeStart,setStrokeStart]=useState(null),[strokeTurn,setStrokeTurn]=useState(null),[strokeConfirmed,setStrokeConfirmed]=useState(false)
  const stroke=useMemo(()=>equipmentStroke(strokeStart,strokeTurn),[strokeStart,strokeTurn])
  const [confirmed,setConfirmed]=useState(false),[reviewed,setReviewed]=useState(false),[reviewIndex,setReviewIndex]=useState(-1),[reviewCount,setReviewCount]=useState(0)
  const [timing,setTiming]=useState(''), [guard,setGuard]=useState(''), [stopReason,setStopReason]=useState('')
  const reset=()=>{
    snapshots.current=[];setImage(null);setPoints([]);setCursor(null);setTarget(null);setMode('bar')
    setA(null);setB(null);setStrokeStart(null);setStrokeTurn(null);setStrokeConfirmed(false);setCm('');setConfirmed(false);setReviewed(false);setReviewIndex(-1);setReviewCount(0);setTiming('');setGuard('');setStopReason('')
  }
  function cleanup(s) {
    if(!s)return
    s.closed=true; clearTimeout(s.timeout); clearTimeout(s.watchdog); clearTimeout(s.timer)
    const v=videoRef.current
    if(s.callback!=null&&v)v.cancelVideoFrameCallback?.(s.callback)
    s.stream?.getTracks().forEach(tr=>tr.removeEventListener('ended',s.ended))
    stopTracks(s.stream)
    if(v){v.pause();v.srcObject=null}
    if(session.current===s) session.current=null
  }
  function finish(s,reason) {
    if(!s||s.closed||session.current!==s)return
    const pts=s.points||[]
    if(s.lastImage&&pts.length){
      const end=pts.at(-1)
      if(!snapshots.current.length||snapshots.current.at(-1).t!==end.t) saveSnapshot(s.lastImage,end,true)
      setImage(s.lastImage)
    }
    cleanup(s)
    if(!mounted.current)return
    setPoints([...pts]);setReviewed(false);setReviewCount(snapshots.current.length);setReviewIndex(-1)
    setStage(pts.length?'review':'idle');setStopReason(reason)
    setStatus(t(messages[reason]||'Camera stopped. Try again.'))
  }
  useEffect(()=>{
    mounted.current=true
    const hide=()=>{if(document.hidden&&session.current)finish(session.current,'interrupted')}
    const pagehide=()=>{if(session.current)finish(session.current,'interrupted')}
    document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',pagehide)
    return ()=>{mounted.current=false;document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',pagehide);cleanup(session.current);snapshots.current=[]}
  },[])
  async function open() {
    if(session.current)return
    reset();setStatus(t('Opening camera…'));setStage('opening')
    if(!navigator.mediaDevices?.getUserMedia){setStage('idle');setStatus(t('Live camera not available here. Use a recorded clip instead.'));return}
    const s={stream:null,closed:false,decoder:document.createElement('canvas'),points:[]}
    session.current=s
    s.timeout=setTimeout(()=>finish(s,'setup-timeout'),MAX_SETUP_MS)
    try {
      // Ask only after the user taps Open. No microphone or external image processing.
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:640,max:1280},height:{ideal:480,max:1280},frameRate:{ideal:24,max:30}},audio:false})
      if(s.closed||session.current!==s||!mounted.current){stopTracks(stream);return}
      s.stream=stream;s.ended=()=>finish(s,'ended')
      stream.getTracks().forEach(tr=>tr.addEventListener('ended',s.ended))
      const v=videoRef.current
      if(!v){cleanup(s);setStage('idle');return}
      v.srcObject=stream;await v.play()
      if(s.closed||session.current!==s)return
      setStage('preview');setStatus(t('Set the phone on a fixed support, with the bar side-on. Freeze a frame to mark the target.'))
    }catch(e){
      if(s.closed||session.current!==s)return
      cleanup(s);setStage('idle')
      setStatus(t(e?.name==='NotAllowedError'||e?.name==='SecurityError'?'Camera permission denied. Allow it and retry, or choose a recorded clip.':'Could not start the camera. Try a recorded clip.'))
    }
  }
  function freeze(){
    const s=session.current,v=videoRef.current
    if(!s||s.closed||!v)return
    try{
      const f=cameraFrame(v,s.decoder)
      if(!f){setStatus(t('Waiting for the first camera frame. Try again.'));return}
      s.frozen=f;setImage(f);setTarget(null);setCursor(null);setMode('bar');setA(null);setB(null);setStrokeStart(null);setStrokeTurn(null);setStrokeConfirmed(false);setConfirmed(false)
      setStage('frozen');setStatus(t('Mark the bar point. Optional calibration uses two reference endpoints on this same frame.'))
    }catch{finish(s,'stalled')}
  }
  function mark(p) {
    if(stage!=='frozen'||!image||!p)return
    setCursor(p)
    if(mode==='strokeStart'){setStrokeStart(p);setStrokeTurn(null);setStrokeConfirmed(false);setMode('strokeTurn')}
    else if(mode==='strokeTurn'){setStrokeTurn(p);setStrokeConfirmed(false);setMode('bar')}
    else if(mode==='a'){setA(p);setB(null);setMode('b');setConfirmed(false)}
    else if(mode==='b'){if(!a){setMode('a');return}setB(p);setMode('bar');setConfirmed(false)}
    else {
      const template=barTemplate(image,p)
      if(!template){setTarget(null);setStatus(t(messages['low-texture']));return}
      setTarget({point:p,template});setStatus(t('Target ready. Keep the bar in view at the marked position until you start live tracking.'))
    }
  }
  function tap(ev){
    if(!image||stage!=='frozen')return
    const r=ev.currentTarget.getBoundingClientRect()
    if(!r.width||!r.height)return
    mark({x:Math.min(image.width-1,Math.max(0,Math.round((ev.clientX-r.left)*image.width/r.width))),
      y:Math.min(image.height-1,Math.max(0,Math.round((ev.clientY-r.top)*image.height/r.height)))})
  }
  function key(ev){
    if(!image||stage!=='frozen'||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(ev.key))return
    ev.preventDefault()
    const p=cursor||{x:Math.round(image.width/2),y:Math.round(image.height/2)}
    if(ev.key==='Enter'||ev.key===' ')mark(p)
    else setCursor({x:Math.max(0,Math.min(image.width-1,p.x+(ev.key==='ArrowRight'?1:ev.key==='ArrowLeft'?-1:0))),
      y:Math.max(0,Math.min(image.height-1,p.y+(ev.key==='ArrowDown'?1:ev.key==='ArrowUp'?-1:0)))})
  }
  // Bounded representative frame snapshots from accepted samples. Each is downscaled to
  // <=240px so reviewing a clip does not retain a full-resolution frame archive.
  function saveSnapshot(frame,p,force=false) {
    if(snapshots.current.length>=MAX_REVIEW&&!force)return
    const review=document.createElement('canvas');const sc=Math.min(1,240/Math.max(frame.width,frame.height))
    review.width=Math.max(1,Math.round(frame.width*sc));review.height=Math.max(1,Math.round(frame.height*sc))
    const src=document.createElement('canvas');src.width=frame.width;src.height=frame.height;src.getContext('2d').putImageData(frame,0,0)
    const ctx=review.getContext('2d');ctx.drawImage(src,0,0,review.width,review.height)
    const snap={image:ctx.getImageData(0,0,review.width,review.height),t:p.t,w:frame.width,h:frame.height}
    if(snapshots.current.length>=MAX_REVIEW)snapshots.current[MAX_REVIEW-1]=snap
    else snapshots.current.push(snap)
  }
  function start(){
    const s=session.current,v=videoRef.current
    if(stage!=='frozen'||!target||!s||s.closed||!v)return
    if(guided){
      const startPoint=stroke&&projectStrokePoint(target.point,stroke)
      if(!strokeConfirmed||!startPoint||Math.abs(startPoint.along)>stroke.length*.15||Math.abs(startPoint.across)>stroke.length*.16){
        setStatus(t('Mark the full equipment stroke and select the moving marker at its starting position.'));return
      }
    }
    const frozen=s.frozen
    // If calibration endpoints are distinctive fixed references, monitor those same
    // templates as well. A camera shift, lost or ambiguous reference invalidates scale.
    const refs=(calibrationScale(a,b,Number(cm),confirmed)?[a,b]:[]).map(point=>({point,template:barTemplate(frozen,point)}))
    const guarded=refs.length===2&&refs.every(r=>r.template&&findBar(frozen,r.point,r.template,10).ok)
    setGuard(refs.length?(guarded?'verified':'manual'):'')
    s.points=[];let prev=target.point, origin=null, last=null, clock=null
    const exactMode=typeof v.requestVideoFrameCallback==='function'
    setTiming(exactMode?'frame':'approx')
    setPoints([]);setReviewed(false);setStage('tracking');setStatus(t('Live tracking is running. Keep the phone fixed.'))
    clearTimeout(s.timeout);s.timeout=setTimeout(()=>finish(s,'finished'),(maxSec+1)*1000)
    const watchdog=()=>{clearTimeout(s.watchdog);s.watchdog=setTimeout(()=>finish(s,'stalled'),1100)}
    const next=()=>{
      if(s.closed)return
      if(exactMode)s.callback=v.requestVideoFrameCallback((_,meta)=>sample(meta?.mediaTime, true))
      else s.timer=setTimeout(()=>sample(performance.now()/1000,false),BAR_SAMPLE_SECONDS*1000)
    }
    function sample(raw, exact){
      if(s.closed||session.current!==s)return
      try{
        if(!Number.isFinite(raw)){finish(s,'gap');return}
        if(clock===null)clock=exact
        if(clock!==exact){finish(s,'gap');return}
        if(last!==null&&raw<last){finish(s,'gap');return}
        // Sample no faster than ~8 fps; allow normal frame-rate rounding.
        if(last!==null && raw-last < BAR_SAMPLE_SECONDS-0.012){next();return}
        if(last!==null&&raw-last>0.3){finish(s,'gap');return}
        const f=cameraFrame(v,s.decoder)
        if(!f){finish(s,'stalled');return}
        if(f.width!==frozen.width||f.height!==frozen.height){setConfirmed(false);finish(s,'dimensions');return}
        if(guarded&&(guided||s.points.length%6===0) && refs.some(r=>{
          const q=findBar(f,r.point,r.template,10)
          return !q.ok||Math.hypot(q.x-r.point.x,q.y-r.point.y)>3
        })){setConfirmed(false);setGuard('invalid');finish(s,'reference');return}
        const m=findBar(f,prev,target.template)
        if(!m.ok){finish(s,m.reason);return}
        if(origin===null)origin=raw
        const p={x:m.x,y:m.y,t:raw-origin,exact,score:m.score,margin:m.margin}
        prev=p;last=raw;s.points.push(p);s.lastImage=f;watchdog()
        if((s.points.length-1)%snapshotStride===0)saveSnapshot(f,p)
        setPoints([...s.points]);setImage(f)
        if(p.t>=maxSec-0.14||s.points.length>=maxFrames){finish(s,'finished');return}
        next()
      }catch{finish(s,'stalled')}
    }
    watchdog();next()
  }
  const scale=calibrationScale(a,b,Number(cm),confirmed)
  const summary=useMemo(()=>guided?guidedStrokeSummary(points,reviewed?scale:null,stroke):barSummary(points,reviewed?scale:null),[points,reviewed,scale,guided,stroke])
  const previewSpeed=useMemo(()=>stage==='tracking'&&scale&&!guided?barSummary(points.slice(-6),scale)?.peakWindowSpeed:null,[stage,scale,points,guided])
  useEffect(()=>{
    const selected=reviewIndex>=0?snapshots.current[reviewIndex]:null
    const f=selected?.image||image,c=displayRef.current
    if(!f||!c)return
    c.width=f.width;c.height=f.height
    const ctx=c.getContext('2d');ctx.putImageData(f,0,0)
    const sx=selected?f.width/selected.w:1,sy=selected?f.height/selected.h:1
    const line=(ps,color)=>{if(!ps.length)return;ctx.lineWidth=2;ctx.strokeStyle=color;ctx.beginPath();ps.forEach((p,i)=>i?ctx.lineTo(p.x*sx,p.y*sy):ctx.moveTo(p.x*sx,p.y*sy));ctx.stroke()}
    const dot=(p,color)=>{if(!p)return;ctx.beginPath();ctx.arc(p.x*sx,p.y*sy,4,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='#111';ctx.stroke()}
    const path=selected?points.filter(p=>p.t<=selected.t):points
    line(path,'#b9f526');dot(path.at(-1)||target?.point,'#b9f526')
    if(a&&b)line([a,b],'#4adeff')
    if(strokeStart&&strokeTurn)line([strokeStart,strokeTurn],'#ffd34e')
    dot(strokeStart,'#ffd34e');dot(strokeTurn,'#ffd34e')
    dot(a,'#4adeff');dot(b,'#4adeff')
    if(stage==='frozen')dot(cursor,'#fff')
  },[image,points,target,a,b,strokeStart,strokeTurn,cursor,stage,reviewIndex])
  return <section className="vital-bar-path">
    <h3>{t('Live bar path & velocity')}</h3>
    {guided&&<p className="small muted">{t(targetSet.mode==='stack'?'Track a visible mark on the translating weight stack, not the handle or your body. Never touch a moving part.':'Track a visible mark on the moving carriage or bar that follows the guide rail. Never touch a moving part.')}</p>}
    <p className="small muted">{t('Live camera analysis stays entirely on this device. No microphone, saved video or upload. Use a fixed side-on view and a distinctive bar or plate marker. For safe gym use, set the phone before lifting; never handle it during a set.')}</p>
    <div className="row wrap vbp-row">
      <Button disabled={stage!=='idle'&&stage!=='review'} variant="primary" onClick={open}>{t('Open live camera')}</Button>
      <Button onClick={onBack}>{t('Use a recorded clip instead')}</Button>
      {session.current&&<Button variant="tinted" onClick={()=>finish(session.current,'cancelled')}>{t(stage==='tracking'?'Stop live tracking':'Close camera')}</Button>}
    </div>
    <video ref={videoRef} className={stage==='preview'?'vbp-live-preview':'vbp-decoder'} muted playsInline autoPlay aria-label={t('Live camera preview')}/>
    {stage==='preview'&&<Button variant="primary" onClick={freeze}>{t('Freeze frame and mark bar')}</Button>}
    {image&&<canvas ref={displayRef} className="vbp-frame" tabIndex={stage==='frozen'?0:-1} role={stage==='frozen'?'button':'img'} aria-label={t(stage==='frozen'?'Frozen camera frame. Tap to mark a point, or use arrow keys and Enter.':'Live bar path preview')} onClick={tap} onKeyDown={key}/>}
    {stage==='frozen'&&<>
      <fieldset className="vbp-field"><legend>{t('What to mark')}</legend>
        {(guided?['bar','a','b','strokeStart','strokeTurn']:['bar','a','b']).map((id,i)=><label key={id}><input type="radio" name="live-vbp-mark" checked={mode===id} onChange={()=>setMode(id)}/> {t(['Bar point','Reference point A','Reference point B','Stroke start','Stroke turn'][i])}</label>)}
      </fieldset>
      {guided&&<div className="vbp-field">
        <p className="small muted">{t('Mark the marker position at the start and the expected far end of a full controlled repetition along the guide. Stay clear of moving equipment. These marks are not the fixed distance reference.')}</p>
        <label><input type="checkbox" disabled={!stroke} checked={strokeConfirmed} onChange={e=>setStrokeConfirmed(e.target.checked)}/> {t('I marked the expected full straight stroke from start to turn.')}</label>
      </div>}
      <details className="vbp-field"><summary>{t('Optional distance calibration')}</summary>
        <p className="small muted">{t('Choose both reference endpoints in the same image plane as the bar. Enter their measured distance. A fixed side-on camera and no zoom or perspective change are required.')}</p>
        <label className="vbp-label">{t('Known reference length (cm)')} <input aria-label={t('Known reference length (cm)')} className="input" type="number" min="1" max="1000" value={cm} onChange={e=>{setCm(e.target.value);setConfirmed(false)}}/></label>
        <label><input type="checkbox" disabled={!a||!b} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> {t('The known reference is in the bar plane and the camera is fixed.')}</label>
        <p className="small muted">{t(scale?'Scale accepted.':'No scale: physical speed will be withheld.')}</p>
      </details>
      <div className="row wrap vbp-row"><Button variant="primary" disabled={!target||(guided&&(!stroke||!strokeConfirmed))} onClick={start}>{t('Start live tracking')}</Button><Button onClick={()=>{setImage(null);setTarget(null);setStage('preview')}}>{t('Retake reference frame')}</Button></div>
    </>}
    {stage==='tracking'&&<div className="card">
      <b>{t('Live movement')}: {fnum(points.at(-1)?.t)} s · {points.length} {t('points')}</b>
      <p>{t(timing==='frame'?'Actual camera frame timestamps':'Approximate sample timing; calibrated speed disabled')}</p>
      {previewSpeed!=null&&<p>{t('Unreviewed sampled speed preview')}: {fnum(previewSpeed)} m/s</p>}
      <p className="small muted">{t(targetSet?'Maximum 75 seconds for the selected workout set. Tracking stops at ambiguity, loss, discontinuous timestamps or camera interruption.':'Maximum 20 seconds. Tracking stops at ambiguity, loss, discontinuous timestamps or camera interruption.')}</p>
    </div>}
    <p role="status" aria-live="polite" className="small muted">{status}</p>
    {guard&&<p className="small muted">{t(guard==='verified'?'Fixed reference endpoints are being checked periodically during tracking.':guard==='invalid'?'Reference check failed; physical speed and distance withheld.':'Reference endpoints are not distinctive enough for automated drift detection; scale is based on your manual confirmation.')}</p>}
    {stage==='review'&&reviewCount>0&&<div className="vbp-field">
      <h4>{t('Review accepted camera samples')}</h4>
      <label className="vbp-label">{t('Sample preview')} <input type="range" aria-label={t('Sample preview')} min="0" max={reviewCount-1} step="1" value={reviewIndex>=0?reviewIndex:reviewCount-1} onChange={e=>setReviewIndex(Number(e.target.value))}/></label>
      <p>{fnum(snapshots.current[reviewIndex>=0?reviewIndex:reviewCount-1]?.t)} s</p>
      <Button onClick={()=>{reset();setStage('idle');setStatus('')}}>{t('Clear live analysis')}</Button>
    </div>}
    <VitalBarMetrics summary={summary} busy={stage==='tracking'} reviewed={reviewed} setReviewed={setReviewed}/>
    {stage==='review'&&targetSet&&<VitalCameraRepReview target={targetSet} exerciseName={exerciseName}
      summary={summary} reviewed={reviewed} guard={guard} timing={timing} reason={stopReason} close={close}/>}
  </section>
}
