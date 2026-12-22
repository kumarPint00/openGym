// Deliberately closed grammar. No model, transcript storage or inferred numbers.
import { nextOpenSet } from './workout-keys.js'
import { modeOf } from './history.ts'
import { exUnitOf } from './ex-unit.js'
import { distUnitOf, fromDist } from './distance.js'
import { speedUnitOf, fromSpeed } from './speed.js'
import { isSideSet, isDropSet, isRestPauseSet, isWarmupRow, dropsOf, clustersOf, syncSideAggregate } from './workout-model.ts'

const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const TENS = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']
function wordsNumber(phrase) {
  if (/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(phrase)) return Number(phrase)
  const [whole, fractional, ...other] = phrase.split(' point ')
  if (other.length) return NaN
  function integer(s) {
    const words = s.split(' ')
    let n = 0
    if (words.length >= 2 && words[1] === 'hundred' && SMALL.indexOf(words[0]) >= 1 && SMALL.indexOf(words[0]) <= 9) {
      n = SMALL.indexOf(words[0]) * 100
      words.splice(0,2)
      if (words[0] === 'and') words.shift()
    }
    if (!words.length) return n
    if (words.length === 1 && SMALL.includes(words[0])) return n + SMALL.indexOf(words[0])
    if (words.length <= 2 && TENS.indexOf(words[0]) >= 2) {
      const t = TENS.indexOf(words[0]) * 10
      const u = words.length === 2 ? SMALL.indexOf(words[1]) : 0
      return u >= 0 && u <= 9 ? n+t+u : NaN
    }
    return NaN
  }
  const n = integer(whole)
  if (fractional === undefined) return n
  const digits = fractional.split(' ').map(w => SMALL.indexOf(w))
  if (!digits.length || digits.length > 3 || digits.some(d=>d<0 || d>9)) return NaN
  return n + Number('0.'+digits.join(''))
}
function normalize(s) {
  return String(s ?? '').toLowerCase().trim().replace(/[-–]/g,' ').replace(/\br\s+p\s+e\b/g,'rpe')
    .replace(/\br\s+i\s+r\b/g,'rir').replace(/\b(?:kilograms?|kilos?|kgs)\b/g,'kg')
    .replace(/\b(?:pounds?|lbs)\b/g,'lb').replace(/\brepetitions?\b/g,'reps')
    .replace(/\b(?:kilomet(?:er|re)s?)\b/g,'km')
    .replace(/\b(?:met(?:er|re)s?)\b/g,'m').replace(/\bmiles?\b/g,'mi')
    .replace(/\b(?:kilomet(?:er|re)s? per hour|km per hour|km\/h)\b/g,'kmh')
    .replace(/\bmiles? per hour\b/g,'mph').replace(/\bmi per hour\b/g,'mph')
    .replace(/\b(?:secs?|seconds?)\b/g,'seconds').replace(/\b(?:mins?|minutes?)\b/g,'minutes')
    .replace(/[,;!?]/g,' ').replace(/\.$/,'').replace(/\s+/g,' ').trim()
}
const number = phrase => wordsNumber(phrase.trim())
const bounded = (v,lo,hi,integer=false) => Number.isFinite(v) && v>=lo && v<=hi && (!integer || Number.isInteger(v))
const weighted = (part,unit,measure) => {
  const regex = new RegExp('^([\\d.a-z ]+) (kg|lb) (?:for )?([\\d.a-z ]+) '+measure+'$')
  const m=part.match(regex)
  if (!m || m[2]!==unit) return null
  const weight=number(m[1]), quantity=number(m[3])
  return bounded(weight,0,1500) ? {weight,quantity} : null
}
export function parseVoiceSet(s, context) {
  // A unit string is the original ordinary-reps contract, still accepted by older callers.
  const target=typeof context === 'string' ? {unit:context,mode:'reps'} : context
  if (!target || typeof s !== 'string' || s.length > 360 || /(?:^|\s)[-−]\s*\d|\d[.,]\d{3}(?:\D|$)/.test(s)) return null
  let command=normalize(s).replace(/^log /,'')
  if (target.sideLabel) {
    const prefix=target.sideLabel==='L'?'left ':'right '
    if (!command.startsWith(prefix)) return null
    command=command.slice(prefix.length)
  }
  const effortMatch=command.match(/ (?:at )?(rpe|rir) ([\d.a-z ]+)$/)
  const kind=effortMatch?.[1], effort=kind ? number(effortMatch[2]) : undefined
  if (kind && (!bounded(effort,kind==='rpe'?6:0,10) || !Number.isInteger(effort*2))) return null
  if (effortMatch) command=command.slice(0,effortMatch.index)
  const rating=kind ? {kind,effort} : {}
  const mode=target.mode || 'reps', unit=target.unit
  if (mode==='time' || mode==='distance') {
    const m=weighted(command,unit,mode==='time'?'seconds':'m')
    if (!m || !bounded(m.quantity,1,mode==='time'?3600:100000,mode==='time')) return null
    return {weight:m.weight,[mode==='time'?'sec':'metres']:m.quantity,...rating}
  }
  if (mode==='cardio') {
    const m=command.match(/^([\d.a-z ]+) minutes (?:for |at )?([\d.a-z ]+) (km|mi|kmh|mph)$/)
    if (!m) return null
    const min=number(m[1]), quantity=number(m[2])
    if (!bounded(min,1,1440) || !bounded(quantity,0.01,3000)) return null
    if (m[3]===target.distUnit) return {min,km:fromDist(quantity,m[3]),displayDistance:quantity,displayUnit:m[3],...rating}
    if (m[3]===target.speedUnit && quantity<=100) return {min,speed:fromSpeed(quantity,m[3]),displaySpeed:quantity,displayUnit:m[3],...rating}
    return null
  }
  if (mode!=='reps') return null
  const shape=target.shape || 'straight'
  const pieces=shape==='dropset'?command.split(' drop '):shape==='restpause'?command.split(' burst '):[command]
  if (pieces.length!==1+(target.extraCount||0)) return null
  const first=weighted(pieces[0],unit,'reps?')
  if (!first || !bounded(first.quantity,1,300,true)) return null
  const result={weight:first.weight,reps:first.quantity,...rating}
  if (shape==='dropset') {
    const drops=pieces.slice(1).map(part=>weighted(part,unit,'reps?'))
    if (drops.some(x=>!x || !bounded(x.quantity,1,300,true))) return null
    result.drops=drops.map(x=>({w:x.weight,r:x.quantity}))
  }
  if (shape==='restpause') {
    const clusters=pieces.slice(1).map(part=>{
      const m=part.match(/^([\d.a-z ]+) reps? rest ([\d.a-z ]+) seconds$/)
      return m?{r:number(m[1]),restSec:number(m[2])}:null
    })
    if (clusters.some(x=>!x || !bounded(x.r,1,300,true) || !bounded(x.restSec,0,900,true))) return null
    result.clusters=clusters; result.reps+=clusters.reduce((n,c)=>n+c.r,0)
    if (result.reps>300) return null
  }
  return result
}
// Do not silently select an alternative that disagrees with the top recognition.
export function voiceAlternatives(alternatives, context) {
  if (!Array.isArray(alternatives) || !alternatives.length) return null
  const first = parseVoiceSet(alternatives[0],context)
  if (!first) return null
  for (const text of alternatives.slice(1)) {
    const other = parseVoiceSet(text,context)
    if (!other || JSON.stringify(other) !== JSON.stringify(first)) return null
  }
  return first
}
export function spokenConfirmation(alternatives) {
  if (!Array.isArray(alternatives) || !alternatives.length) return null
  const values = alternatives.map(normalize)
  if (values.every(x => x === 'confirm' || x === 'confirm set')) return 'confirm'
  if (values.every(x => x === 'cancel' || x === 'cancel set')) return 'cancel'
  return null
}
// Snapshot the exact current open row (or current side).
export function voiceSetTarget(S, ui = {}, circuitRunning = false) {
  const a = S?.active
  if (!a || !a.id || a.backfill || a.editingWorkoutId || a.pausedAt || ui.work || ui.countIn || (ui.timer && !ui.timer.ready) || circuitRunning) return null
  const next = nextOpenSet(a.entries,a.cur)
  if (!next || !next.current) return null
  const entry = a.entries[next.idx], row = entry?.sets?.[next.i]
  if (!row || row.done) return null
  const side=next.side, data=side?row.sides[side]:row
  if (!data || data.done) return null
  const shape=isDropSet(data)?'dropset':isRestPauseSet(data)?'restpause':'straight'
  const extraCount=shape==='dropset'?dropsOf(data).length:shape==='restpause'?clustersOf(data).length:0
  const mode=modeOf({...entry.target,id:entry.id})
  if (mode!=='reps' && shape!=='straight') return null
  return { active:a, idx:next.idx, i:next.i, exerciseId:entry.id, unit:exUnitOf(S,entry.id), mode, shape, extraCount, side,
    sideLabel:side || (row.side==='L'||row.side==='R'?row.side:undefined), warmup:isWarmupRow(row),
    distUnit:distUnitOf(S),speedUnit:speedUnitOf(S),fingerprint:JSON.stringify([a.cur,a.entries]) }
}
export function sameVoiceTarget(target,S,ui,circuitRunning) {
  const current = voiceSetTarget(S,ui,circuitRunning)
  return !!(target && current && current.active === target.active && current.idx === target.idx && current.i === target.i && current.unit === target.unit && current.side === target.side && current.speedUnit === target.speedUnit && target.fingerprint === current.fingerprint)
}
export function applyVoiceSet(row,target,v) {
  const data={...(target.side?row.sides[target.side]:row)}
  if (v.weight!==undefined) { data.w=v.weight; data.weightOrigin='manual' }
  if (v.reps!==undefined) data.r=v.reps
  if (v.sec!==undefined) { data.sec=v.sec; delete data.planSec }
  if (v.metres!==undefined) data.m=v.metres
  if (v.min!==undefined) data.min=v.min
  if (v.km!==undefined) data.km=v.km
  if (v.speed!==undefined) { data.speed=v.speed; delete data.km }
  if (v.drops) data.drops=v.drops
  if (v.clusters) data.clusters=v.clusters
  if (v.kind) { delete data.rpe; delete data.rir; data[v.kind]=v.effort }
  return target.side?syncSideAggregate({...row,sides:{...row.sides,[target.side]:data}}):data
}
export function voiceExample(target) {
  const side=target.sideLabel==='L'?'left ':target.sideLabel==='R'?'right ':''
  const w='17.5 '+target.unit
  if (target.mode==='time') return 'Log '+side+w+' 40 seconds RPE 8'
  if (target.mode==='distance') return 'Log '+side+w+' 30 metres RPE 8'
  if (target.mode==='cardio') return 'Log '+side+'20 minutes 2 '+target.distUnit+' RPE 8'
  let example='Log '+side+w+' 12 reps'
  for (let i=0;i<target.extraCount;i++) example+=target.shape==='dropset'?' drop '+Math.max(0,15-i*2.5)+' '+target.unit+' 6 reps':' burst 3 reps rest 15 seconds'
  return example+' RPE 8'
}
export function voiceReview(target,v) {
  if (v.min!==undefined) return v.min+' min · '+(v.displayDistance ?? v.displaySpeed)+' '+v.displayUnit
  if (v.sec!==undefined) return v.weight+' '+target.unit+' × '+v.sec+' s'
  if (v.metres!==undefined) return v.weight+' '+target.unit+' × '+v.metres+' m'
  const extra=v.drops?.map(d=>'drop '+d.w+' '+target.unit+' × '+d.r).join(' · ') || v.clusters?.map(c=>'burst '+c.r+' reps / '+c.restSec+' s').join(' · ')
  return v.weight+' '+target.unit+' × '+v.reps+' reps'+(extra?' · '+extra:'')
}
