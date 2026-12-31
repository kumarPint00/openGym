// Explicit allowlist for the assistant mirror. No raw profile, notes, media, credentials or active workout.
const number = v => typeof v === 'number' && Number.isFinite(v) ? v : null
const label = v => typeof v === 'string' ? v.slice(0, 160) : null
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v
const rows = v => Array.isArray(v) ? v : []
const range = (v, min, max) => number(v) !== null && v >= min && v <= max ? v : null
const setOf = (s, health, nested = false) => {
  if (!s || typeof s !== 'object') return null
  const sides = !nested && s.sides ? Object.fromEntries(['L','R'].map(k => [k, setOf(s.sides[k], health, true)]).filter(([,v])=>v)) : null
  if (s.done !== true && !Object.keys(sides || {}).length) return null
  return { weight: number(s.w), reps: number(s.r), seconds: number(s.sec), metres: number(s.m),
    cardio_minutes: number(s.min), kilometres: number(s.km), speed_kmh: number(s.speed),
    warmup: s.phase === 'warmup' || (!s.phase && s.warmup === true),
    shape: ['straight','dropset','restpause'].includes(s.type) ? s.type : null,
    ...(sides && Object.keys(sides).length ? { sides } : {}),
    ...(Array.isArray(s.drops) ? { drops: s.drops.map(d=>({weight:number(d?.w),reps:number(d?.r)})) } : {}),
    ...(health ? { heart_rate_bpm:range(s.hr,25,250), rest_heart_rate_bpm:range(s.restHr,25,250) } : {}) }
}
export function fitnessSnapshot(state, catalogue, health, options = {}, now = new Date()) {
  const localDay = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
  const start = new Date(now); start.setDate(start.getDate()-89)
  const cutoff = localDay(start)
  const today = localDay(now)
  const inside = d => date(d) && d >= cutoff && d <= today
  const includeHealth = options.health === true
  const all = rows(state?.workouts).filter(w=>inside(w?.d) && typeof w.id === 'string')
    .sort((a,b)=>b.d.localeCompare(a.d) || (number(b.end)||0)-(number(a.end)||0))
  const workouts = all.slice(0,250).map(w=>({
    id: label(w.id), date:w.d, duration_minutes: number(w.start) !== null && number(w.end) !== null && w.end >= w.start ? Math.round((w.end-w.start)/60000) : null,
    logged_volume: number(w.vol), entries:rows(w.entries).filter(e=>typeof e?.id==='string').map(e=>{
      const ex = Object.hasOwn(catalogue || {}, e.id) ? catalogue[e.id] : null
      return { exercise_id:label(e.id), exercise_name:label(ex?.n), muscle:label(ex?.tg), equipment:label(ex?.eq),
        sets:rows(e.sets).map(s=>setOf(s,includeHealth)).filter(Boolean) }
    }),
    ...(includeHealth ? { heart_rate: w.hr && typeof w.hr==='object' ? { average_bpm:range(w.hr.avg,25,250), max_bpm:range(w.hr.max,25,250), source: ['watch','health','healthconnect','apple','android','ios'].includes(w.hr.src) ? w.hr.src : null } : null } : {})
  }))
  const vitals = includeHealth && health?.readVitals === true ? Object.entries(health?.vitals?.days || {}).filter(([d])=>inside(d)).sort(([a],[b])=>b.localeCompare(a)).map(([d,v])=>({
    date:d, sleep_minutes:range(v?.sleepMin,0,1440), resting_hr_bpm:range(v?.rhr,25,250), hrv_ms:range(v?.hrv,3,300), steps:range(v?.steps,0,150000)
  })) : []
  return { version:1, period_start:cutoff, weight_unit:state?.unit === 'lb'?'lb':'kg', health_included:includeHealth,
    workouts, workouts_truncated:all.length>250, vitals, vitals_source:includeHealth?'phone_health_hub':null,
    hrv_kind:includeHealth && ['rmssd','sdnn'].includes(health?.vitals?.hrvKind)?health.vitals.hrvKind:null,
    bodyweight:includeHealth?rows(state?.bodyweight).filter(b=>inside(b?.d) && number(b?.w)!==null).map(b=>({date:b.d,weight:b.w})):[] }
}
