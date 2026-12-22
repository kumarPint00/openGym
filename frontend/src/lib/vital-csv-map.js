import { parseCSV, parseWhen, parseWorkoutRows } from './import-csv.js'

// Explicit mapping, never guess a date order or unit from a personal spreadsheet.
export const MAX_MAPPED_CSV_BYTES = 5 * 1024 * 1024
export const MAPPED_CSV_FIELDS = ['date','exercise','session','workoutName','weight','reps','seconds','distance','rpe','rir','setType','superset','workoutDurationSec','workoutNote','note']
export function readMappedCsv(text) {
  if (typeof text !== 'string' || !text.trim() || /^\s*[<{\[]/.test(text) || text.length > MAX_MAPPED_CSV_BYTES) return null
  const rows = parseCSV(text)
  if (rows.length < 2 || rows.length > 50001 || rows[0].length < 2 || rows[0].length > 80) return null
  return rows
}
const aliases = {date:['date','workout date','start time','start date','workout start'],exercise:['exercise','exercise name','exercise title'],session:['session id','session','workout id'],workoutName:['workout name','title'],weight:['weight','weight kg','weight lb'],reps:['reps','repetitions'],seconds:['seconds','duration seconds','duration sec','set duration seconds','time'],distance:['distance','distance km','distance m','distance miles'],rpe:['rpe'],rir:['rir'],setType:['set type'],superset:['superset id','superset'],workoutDurationSec:['workout duration seconds','session duration seconds'],workoutNote:['workout notes','workout description'],note:['notes','note']}
export function suggestedCsvMapping(headers) {
  const norm = v => v.trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
  const h = headers.map(norm)
  return Object.fromEntries(MAPPED_CSV_FIELDS.map(f=>[f,h.findIndex(v=>aliases[f].includes(v))]))
}
const validIndex=(v,n)=>Number.isInteger(v)&&v>=0&&v<n
export function validateCsvMapping(rows, mapping, settings) {
  if (!rows?.length || !mapping || !settings) return false
  const n=rows[0].length
  if (!validIndex(mapping.date,n) || !validIndex(mapping.exercise,n)) return false
  if (!['reps','seconds','distance'].some(f=>validIndex(mapping[f],n))) return false
  const used=MAPPED_CSV_FIELDS.map(f=>mapping[f]).filter(v=>validIndex(v,n))
  if (used.length!==new Set(used).size) return false
  if (!['iso','dmy','mdy'].includes(settings.dateOrder)) return false
  if (validIndex(mapping.weight,n) && !['kg','lb'].includes(settings.weightUnit)) return false
  if (validIndex(mapping.distance,n) && !['m','km','mi'].includes(settings.distanceUnit)) return false
  return true
}
function dateCell(value, order) {
  const s=String(value??'').trim()
  let m
  if (order==='iso') {
    if (!/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?$/.test(s)) return ''
    return parseWhen(s) ? s : ''
  }
  m=s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})(?:[ T](\d{1,2}:\d{2}(?::\d{2})?))?$/)
  if (!m) return ''
  const d=order==='dmy'?m[1]:m[2], mo=order==='dmy'?m[2]:m[1]
  const iso=m[3]+'-'+mo.padStart(2,'0')+'-'+d.padStart(2,'0')+(m[4]?' '+m[4]:'')
  return parseWhen(iso)?iso:''
}
const strictNumber=v=>v===''||/^\d+(?:[.,]\d+)?$/.test(v)
// Explicitly mapped durations accept seconds or a clock value. Reject e.g. 00:99,
// rather than importing a different duration than the source file actually expresses.
function durationCell(v) {
  if(strictNumber(v)) return v
  if(!/^\d+(:\d{1,2}){1,2}$/.test(v)) return null
  const p=v.split(':').map(Number)
  if(p.slice(1).some(x=>x>59))return null
  return String(p.reduce((total,n)=>total*60+n,0))
}
export function parseMappedCsv(rows, mapping, settings, opts={}) {
  if (!validateCsvMapping(rows,mapping,settings)) return {error:'unrecognised'}
  const keyMap = { ...mapping }
  for (const k of Object.keys(keyMap)) if (!MAPPED_CSV_FIELDS.includes(k)||!validIndex(keyMap[k],rows[0].length)) delete keyMap[k]
  // Reuse the existing importer and all its matching, conversion, dedup and validation logic.
  if ('weight' in keyMap) { keyMap[settings.weightUnit==='kg'?'weightKg':'weightLb']=keyMap.weight; delete keyMap.weight }
  if ('distance' in keyMap) { keyMap[{m:'distanceM',km:'distanceKm',mi:'distanceMi'}[settings.distanceUnit]]=keyMap.distance; delete keyMap.distance }
  let skipped=0
  const canonical=[rows[0]]
  for (const raw of rows.slice(1)) {
    const row=raw.slice(0,rows[0].length).map(v=>String(v??'').trim())
    row[mapping.date]=dateCell(row[mapping.date],settings.dateOrder)
    let invalidDuration=false
    for(const field of ['seconds','workoutDurationSec'])if(validIndex(mapping[field],rows[0].length)){
      const value=durationCell(row[mapping[field]]||'')
      if(value===null) invalidDuration=true
      else row[mapping[field]]=value
    }
    if (!row[mapping.date] || !row[mapping.exercise] || invalidDuration || ['weight','reps','distance','rpe','rir'].some(f=>validIndex(mapping[f],rows[0].length)&&!strictNumber(row[mapping[f]]||''))) { skipped++;continue }
    // When a session field is mapped, a blank value cannot safely identify a session.
    // Never quietly combine it with other unnamed rows under a false session ID.
    if(validIndex(mapping.session,rows[0].length)&&!row[mapping.session]){skipped++;continue}
    canonical.push(row)
  }
  return parseWorkoutRows(canonical,keyMap,'Mapped CSV',{...opts,skipped})
}
