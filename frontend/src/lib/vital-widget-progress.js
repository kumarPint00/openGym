// Native Android home-screen summaries. Only small derived totals and dates cross the bridge;
// no exercise names, body measurements or raw workout entries. Supply the next week of dated
// display frames so the widget can roll the calendar forward while the app remains closed.
import { isoOf, weekStartOf, startOfWeek, fmtNum } from './format.ts'
import { sessionVolume, workoutDay, workoutDuration } from './history.ts'
import { dateLocale, t } from './i18n.js'
import { streakInfo } from './streak.ts'

const date = iso => new Date(iso + 'T12:00:00')
const shift = (iso, n) => { const d = date(iso); d.setDate(d.getDate() + n); return isoOf(d) }
const monthStart = iso => iso.slice(0,7)+'-01'
const previousMonth = iso => {const d=date(monthStart(iso));d.setMonth(d.getMonth()-1);return isoOf(d)}
const monthEnd = iso => {const d=date(monthStart(iso));d.setMonth(d.getMonth()+1);d.setDate(0);return isoOf(d)}
const min = (a,b) => a < b ? a : b
const zero = () => ({count:0,duration:0,volume:0,timed:0,measured:0})

function totals(byDay, from, to) {
  const result=zero()
  for (const [d,s] of byDay) if(d>=from&&d<=to) for(const k of Object.keys(result)) result[k]+=s[k]
  return result
}
function minutes(ms) {
  const m=Math.round(ms/60000), h=Math.floor(m/60), rest=m%60
  return h ? t('{0}h {1}m',fmtNum(h),fmtNum(rest)) : t('{0} min',fmtNum(m))
}
const volumeText=(n,unit)=>fmtNum(Math.round(n))+' '+unit
function delta(a,b,format,comparable=true) {
  if(!comparable) return '–'
  const n=a-b
  return (n>0?'+':n<0?'−':'')+format(Math.abs(n))
}
function metricRows(a,b,unit) {
  // Missing imported duration/volume is not a real zero. Mark incomplete values and never draw
  // an apparent comparison when either side lacks coverage.
  const timed=a.timed===a.count, priorTimed=b.timed===b.count
  const measured=a.measured===a.count, priorMeasured=b.measured===b.count
  const partial=(value,full,seen)=>full?value:seen?value+'*':'–'
  return [
    {label:t('Workouts'),value:fmtNum(a.count),delta:delta(a.count,b.count,fmtNum)},
    {label:t('Duration'),value:partial(minutes(a.duration),timed,a.timed),delta:delta(a.duration,b.duration,minutes,timed&&priorTimed)},
    {label:t('Volume'),value:partial(volumeText(a.volume,unit),measured,a.measured),delta:delta(a.volume,b.volume,n=>volumeText(n,unit),measured&&priorMeasured)},
  ]
}
export function buildVitalWidgetProgress(S, today, frameCount=8) {
  const ws=weekStartOf(S), unit=S.unit==='lb'?'lb':'kg'
  const byDay=new Map()
  const history=[]
  for(const workout of Array.isArray(S.workouts)?S.workouts:[]) {
    const d=workoutDay(workout)
    if(!d||d>today) continue // Future-dated history must not mark a day as trained.
    history.push(workout)
    // Need the previous period plus the current month. Keep the collection bounded.
    if(d<shift(today,-95)) continue
    const day=byDay.get(d)||zero()
    day.count++
    const time=workoutDuration(workout)
    if(Number.isFinite(time)&&time>0) {day.duration+=time;day.timed++}
    if(Array.isArray(workout.entries)||(workout.vol!=null&&Number.isFinite(Number(workout.vol)))) {
      const volume=sessionVolume(workout,S)
      if(Number.isFinite(volume)) {day.volume+=volume;day.measured++}
    }
    byDay.set(d,day)
  }
  const frames={}
  const weekDays=Array.from({length:7},(_,i)=>{
    // 2026-01-04 is Sunday; use the same week start as the app.
    return date(shift('2026-01-04',(ws+i)%7)).toLocaleDateString(dateLocale(),{weekday:'narrow'})
  })
  const bounded=Math.min(8,Math.max(1,Number.isInteger(frameCount)?frameCount:8))
  for(let i=0;i<bounded;i++){
    const iso=shift(today,i), first=monthStart(iso), prev=previousMonth(iso)
    const wf=isoOf(startOfWeek(iso,ws)), pw=shift(wf,-7)
    const elapsed=(date(iso).getDay()-ws+7)%7
    const dayNum=date(iso).getDate()
    const offset=(date(first).getDay()-ws+7)%7
    const end=date(monthEnd(iso)).getDate()
    const calendar=Array.from({length:42},(_,index)=>{
      const day=index-offset+1
      if(day<1||day>end)return null
      const d=first.slice(0,8)+String(day).padStart(2,'0')
      return {day,done:!!byDay.get(d)?.count,today:d===iso,future:d>iso}
    })
    const aWeek=totals(byDay,wf,iso), bWeek=totals(byDay,pw,shift(pw,elapsed))
    const aMonth=totals(byDay,first,iso), bMonth=totals(byDay,prev,min(shift(prev,dayNum-1),monthEnd(prev)))
    let streak=0
    try {streak=streakInfo({...S,workouts:history},iso).current}catch{}
    frames[iso]={
      month:date(iso).toLocaleDateString(dateLocale(),{month:'long'}),
      weekdays:weekDays,calendar,
      completedDays:calendar.filter(c=>c?.done).map(c=>fmtNum(c.day)).join(', '),
      streak:fmtNum(streak),
      streakLabel: t('Week streak'),
      weekly:metricRows(aWeek,bWeek,unit),
      monthly:metricRows(aMonth,bMonth,unit),
      weeklyPartial:aWeek.timed!==aWeek.count||aWeek.measured!==aWeek.count||bWeek.timed!==bWeek.count||bWeek.measured!==bWeek.count,
      monthlyPartial:aMonth.timed!==aMonth.count||aMonth.measured!==aMonth.count||bMonth.timed!==bMonth.count||bMonth.measured!==bMonth.count,
    }
  }
  return {version:1,locale:dateLocale(),frames,labels:{
    week:t('Weekly progress'),month:t('Monthly progress'),weekCompare:t('vs last week'),monthCompare:t('vs last month'),
    sameDays:t('Compared with the same elapsed days of the previous period'),
    start:t('Start Workout'),partial:t('* Some logged values are missing'),trainingDays:t('Workout days'),
    none:t('No workouts yet'),refresh:t('Open VITAL to refresh'),
  }}
}
