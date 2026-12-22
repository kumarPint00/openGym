// Separate owner-only VITAL journal transport. Never insert wellness into /api/data:
// training sharing, coach tools, and trainer grants do not apply here.
import fs from 'node:fs'
import path from 'node:path'

export const validWellnessDate = day => {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day < '1900-01-01' || day > '2200-12-31') return false
  const ts = Date.parse(day + 'T00:00:00Z')
  return Number.isFinite(ts) && new Date(ts).toISOString().slice(0, 10) === day
}
const safeId = uid => {
  if (typeof uid !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(uid)) throw new Error('invalid account id')
  return uid
}
const number = (n, max, min = 0, whole = false) => {
  if (n == null) return null
  if (!Number.isFinite(n) || n < min || n > max || whole && !Number.isInteger(n)) throw new Error('invalid number')
  return n
}
const string = (v, limit) => {
  if (typeof v !== 'string' || v.length > limit) throw new Error('invalid text')
  return v
}
const sanitize = (value, day) => {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.day !== day ||
      !Array.isArray(value.foods) || value.foods.length > 100) throw new Error('invalid entry')
  return {
    day, sleep_minutes:number(value.sleep_minutes,1440,0,true),
    energy:number(value.energy,5,1,true), mood:number(value.mood,5,1,true),
    water:number(value.water,30000), note:string(value.note,1000), supplements:string(value.supplements,1000),
    foods:value.foods.map(f => {
      const name = string(f?.name,120).trim()
      if (!name) throw new Error('invalid food')
      return {name,kcal:number(f.kcal,20000),protein:number(f.protein,2000),carbs:number(f.carbs,2000),fat:number(f.fat,2000)}
    }),
  }
}

export function createVitalJournalStore(dataDir, atomicWrite) {
  const folder = uid => path.join(dataDir,'vital-journal',safeId(uid))
  const file = (uid,day) => {
    if (!validWellnessDate(day)) throw new Error('invalid date')
    return path.join(folder(uid), day + '.json')
  }
  function read(uid,day) {
    let raw
    try { raw = fs.readFileSync(file(uid,day),'utf8') }
    catch(e) { if (e.code === 'ENOENT') return { rev:0, entry:null }; throw e }
    const row = JSON.parse(raw)
    if (!Number.isSafeInteger(row.rev) || row.rev < 1) throw new Error('invalid journal revision')
    return { rev:row.rev, entry:row.entry === null ? null : sanitize(row.entry,day) }
  }
  function write(uid,day,expected,entry) {
    if (!validWellnessDate(day) || !Number.isSafeInteger(expected) || expected < 0) return { status:400 }
    let cleaned
    try { cleaned = entry === null ? null : sanitize(entry,day) } catch { return { status:400 } }
    const before = read(uid,day)
    if (before.rev !== expected) return { status:409 }
    if (cleaned == null && before.rev === 0) return { status:200, rev:0, entry:null }
    const dest = folder(uid)
    if (!before.rev && fs.existsSync(dest) && fs.readdirSync(dest).length >= 3660) return { status:413 }
    fs.mkdirSync(dest,{recursive:true,mode:0o700})
    const next = {rev:before.rev + 1,entry:cleaned}
    // No await between the read and the durable write. A stale device cannot
    // overwrite an edited day or revive a deleted one without seeing the new rev.
    atomicWrite(file(uid,day),JSON.stringify(next),0o600)
    return { status:200, ...next }
  }
  function index(uid) {
    let names
    try { names = fs.readdirSync(folder(uid)) }
    catch(e) { if(e.code === 'ENOENT') return []; throw e }
    return names.filter(n=>n.endsWith('.json') && validWellnessDate(n.slice(0,-5))).sort().map(n=>{
      const day=n.slice(0,-5), row=read(uid,day)
      return {day,rev:row.rev}
    })
  }
  return {read,write,index,remove:uid=>fs.rmSync(folder(uid),{recursive:true,force:true})}
}
