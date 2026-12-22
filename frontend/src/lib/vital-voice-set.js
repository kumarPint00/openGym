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
// Finite bilingual vocabulary; unknown words stay unknown. No translation service.
const HINDI_WORDS = {
  'शून्य':'zero','जीरो':'zero','एक':'one','दो':'two','तीन':'three','चार':'four','पांच':'five','पाँच':'five','छह':'six','छः':'six','सात':'seven','आठ':'eight','नौ':'nine','दस':'ten','ग्यारह':'eleven','बारह':'twelve','तेरह':'thirteen','चौदह':'fourteen','पंद्रह':'fifteen','पन्द्रह':'fifteen','सोलह':'sixteen','सत्रह':'seventeen','अठारह':'eighteen','उन्नीस':'nineteen','बीस':'twenty','पच्चीस':'twenty five','तीस':'thirty','चालीस':'forty','पचास':'fifty','साठ':'sixty','सत्तर':'seventy','अस्सी':'eighty','नब्बे':'ninety','सौ':'one hundred',
  'ek':'one','do':'two','teen':'three','char':'four','chaar':'four','paanch':'five','panch':'five','chhe':'six','saat':'seven','aath':'eight','nau':'nine','das':'ten','gyarah':'eleven','barah':'twelve','terah':'thirteen','chaudah':'fourteen','pandrah':'fifteen','solah':'sixteen','satrah':'seventeen','atharah':'eighteen','unnis':'nineteen','bees':'twenty','pachis':'twenty five','pachees':'twenty five','tees':'thirty','chalis':'forty','pachas':'fifty',
  'किलो':'kg','किलोग्राम':'kg','केजी':'kg','kilo':'kg','kilogram':'kg','पाउंड':'lb','रेप':'reps','रेप्स':'reps','रिप्स':'reps','सेकंड':'seconds','सेकण्ड':'seconds','मिनट':'minutes','दशमलव':'point','पॉइंट':'point','आर पी ई':'rpe','आर आई आर':'rir','लॉग':'log','बायां':'left','बायाँ':'left','दायां':'right','दायाँ':'right','कन्फर्म':'confirm','कंफर्म':'confirm','पुष्टि करें':'confirm','कैंसल':'cancel','रद्द करें':'cancel','रद्द':'cancel','रेस्ट शुरू':'start rest','रेस्ट रोकें':'pause rest','रेस्ट जारी':'resume rest','रेस्ट छोड़ें':'skip rest','वर्कआउट रोकें':'pause workout','वर्कआउट जारी':'resume workout','वर्कआउट समाप्त':'finish workout','अनडू':'undo',
  'rest shuru':'start rest','rest roko':'pause rest','rest chhodo':'skip rest','workout roko':'pause workout','workout chalu':'resume workout','workout khatam':'finish workout','sahi karo':'correct','galat':'cancel','radd':'cancel','pakka karo':'confirm'
}
const hindiPatterns = Object.entries(HINDI_WORDS).sort((a,b)=>b[0].length-a[0].length)
function bilingual(s) {
  let v = s.replace(/[०-९]/g,ch=>String(ch.codePointAt(0)-0x966))
  for (const [from,to] of hindiPatterns) {
    // Restrict replacements to complete tokens, including Devanagari combining marks.
    v=v.replace(new RegExp('(?<![\\p{L}\\p{M}])'+from+'(?![\\p{L}\\p{M}])','gu'),to)
  }
  return v
}
function normalize(s) {
  return bilingual(String(s ?? '').toLowerCase().trim()).replace(/(?<=[a-z])-(?=[a-z])/g,' ').replace(/\br\s+p\s+e\b/g,'rpe')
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
  if (!target || typeof s !== 'string' || s.length > 360 || /(?:^|\s)[-−]\s*[\d०-९]|\d[.,]\d{3}(?:\D|$)/.test(s)) return null
  let command=normalize(s).replace(/^log /,'')
  if (target.sideLabel) {
    const prefix=target.sideLabel==='L'?'left ':'right '
    if (!command.startsWith(prefix)) return null
    command=command.slice(prefix.length)
  }
  // Named commands can only reference this row's exact known aliases. Never fuzzy-select an exercise.
  for (const alias of (target.aliases || []).map(normalize).filter(Boolean).sort((a,b)=>b.length-a.length)) {
    if (command.startsWith(alias+' ')) { command=command.slice(alias.length+1).replace(/^:/,'').trim(); break }
    if (command.startsWith(alias+': ')) { command=command.slice(alias.length+2); break }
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
// Reviewable actions, constrained by the current live workout at confirmation time.
export function parseVoiceControl(s) {
  if (typeof s !== 'string' || s.length>360 || /(?:^|\s)[-−]\s*[\d०-९]/.test(s)) return null
  const cmd=normalize(s)
  const fixed={'skip rest':'skip-rest','stop rest':'skip-rest','pause rest':'pause-rest','resume rest':'resume-rest',
    'pause workout':'pause-workout','stop workout':'pause-workout','resume workout':'resume-workout','start workout':'start-workout','start today workout':'start-workout',"start today's workout":'start-workout','start freestyle workout':'start-freestyle',
    'finish workout':'finish-workout','undo':'undo','undo last set':'undo'}
  if (Object.hasOwn(fixed,cmd)) return {action:fixed[cmd]}
  const m=cmd.match(/^(start rest|add rest|extend rest) ([\d.a-z ]+) (seconds|minutes)$/)
  if (!m) return null
  const seconds=number(m[2])*(m[3]==='minutes'?60:1)
  return bounded(seconds,1,900,true)?{action:m[1]==='start rest'?'start-rest':'add-rest',seconds}:null
}
export function correctVoiceSet(s,target,proposal) {
  if (!target || !proposal || target.mode!=='reps' || target.shape!=='straight' || typeof s!=='string' || s.length>360 || /(?:^|\s)[-−]\s*[\d०-९]|[\d०-९][.,][\d०-९]{3}(?:\D|$)/.test(s)) return null
  const cmd=normalize(s)
  if (!cmd.startsWith('correct ')) return null
  const field=cmd.match(/^correct (weight|reps|rpe|rir) ([\d.a-z ]+)$/)
  if (!field) return null
  const [_,key,value]=field
  if (key==='weight') {
    const m=value.match(/^(.+) (kg|lb)$/)
    if (!m || m[2]!==target.unit) return null
    const weight=number(m[1])
    return bounded(weight,0,1500)?{...proposal,weight}:null
  }
  if (key==='reps') {
    const reps=number(value.replace(/ reps$/,''))
    return bounded(reps,1,300,true)?{...proposal,reps}:null
  }
  const effort=number(value)
  return bounded(effort,key==='rpe'?6:0,10)&&Number.isInteger(effort*2)?{...proposal,kind:key,effort}:null
}
export function agreedVoiceCorrection(alternatives,target,proposal) {
  if (!Array.isArray(alternatives)||!alternatives.length || proposal?.type!=='set') return null
  const first=correctVoiceSet(alternatives[0],target,proposal.value)
  return first && alternatives.slice(1).every(a=>JSON.stringify(correctVoiceSet(a,target,proposal.value))===JSON.stringify(first))?{type:'set',value:first}:null
}
export function parseVoiceCommand(s,target,proposal) {
  const control=parseVoiceControl(s)
  if (control) return {type:'control',...control}
  const value=correctVoiceSet(s,target,proposal?.type==='set'?proposal.value:null) || parseVoiceSet(s,target)
  return value?{type:'set',value}:null
}
export function agreedVoiceCommand(alternatives,target,proposal) {
  if (!Array.isArray(alternatives)||!alternatives.length) return null
  const first=parseVoiceCommand(alternatives[0],target,proposal)
  return first && alternatives.slice(1).every(a=>JSON.stringify(parseVoiceCommand(a,target,proposal))===JSON.stringify(first))?first:null
}
export function voiceControlSnapshot(S,ui,circuitRunning=false) {
  const active=S?.active
  if (!active?.id || active.backfill || active.editingWorkoutId || circuitRunning) return null
  const r=ui?.timer
  return {active,fingerprint:JSON.stringify([active.cur,active.entries,active.pausedAt]),restKey:JSON.stringify(r?[r.endsAt,r.forIdx,r.forSet,r.ready,r.paused,r.total]:null),
    workKey:JSON.stringify(ui?.work?[ui.work.endsAt,ui.work.owner,ui.work.paused]:null)}
}
export function sameVoiceControl(target,S,ui,circuitRunning) {
  const v=voiceControlSnapshot(S,ui,circuitRunning)
  return !!(target&&v&&target.active===v.active&&target.fingerprint===v.fingerprint&&target.restKey===v.restKey&&target.workKey===v.workKey)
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
