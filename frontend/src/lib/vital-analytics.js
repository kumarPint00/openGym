// Separate exposure dimensions. A kg·metre or kg·second is not kg-rep tonnage or mechanical work.
import { volumeFactor } from './dumbbells.ts'
import { isAssisted } from './exercises.ts'
import { isWarmupRow, isSideSet, modeForLoggedSet } from './workout-model.ts'
import { sessionVolume, workoutDay } from './history.ts'
import { isoOf } from './format.ts'
import { LB_PER_KG } from './calculators.js'
import { estimate1RMRange } from './onerm.ts'
import { STANDARDS, LEVELS, thresholdsFor, levelAt } from './strength-level.js'

const finite = v => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isFinite(Number(v))
const positive = v => finite(v) && Number(v) > 0
const nonnegative = v => finite(v) && Number(v) >= 0
const toKg = (w, unit) => Number(w) / (unit === 'lb' ? LB_PER_KG : 1)

export function loadedExposures(S, from, to) {
  const result = { distance: { total:0, sets:0 }, time: { total:0, sets:0 } }
  for (const workout of S?.workouts || []) {
    const day = workoutDay(workout)
    if (!day || day < from || day > to) continue
    for (const entry of workout.entries || []) {
      if (isAssisted(entry.id)) continue // assistance is not external load lifted
      for (const set of entry.sets || []) {
        if (!set || isWarmupRow(set)) continue
        const rows = isSideSet(set) ? [set.sides.L, set.sides.R] : [set]
        for (const row of rows) {
          if (!row?.done || isWarmupRow(row) || !positive(row.w)) continue
          const mode = modeForLoggedSet(row, entry.target)
          const v = mode === 'distance' ? row.m : mode === 'time' ? row.sec : null
          if (!positive(v)) continue
          // Saved weights are in the profile unit; a per-bell stamp specifies load meaning.
          const metric = result[mode]
          const value = toKg(row.w, S?.unit) * Number(v) * volumeFactor(entry)
          if (!Number.isFinite(value)) continue
          metric.total += value
          metric.sets++
        }
      }
    }
  }
  return result
}

function nutritionField(foods, key) {
  let total = 0, present = 0
  for (const food of foods) {
    if (nonnegative(food?.[key])) { total += Number(food[key]); present++ }
  }
  return present && Number.isFinite(total) ? { value:total, partial:present < foods.length } : null
}

// Align local dates. No inference, no correlation claim. An absent log is null (not zero).
// The journal's explicitly recorded sleep takes precedence over optional existing device data,
// never sums the two; no network or health API is called in this calculation.
export function wellnessTrainingDays(S, journal, from, to, deviceVitals = null, deviceNutrition = null) {
  const dates = new Map()
  const cursor = new Date(from + 'T12:00:00')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || !Number.isFinite(cursor.getTime()) || from > to || from < '1900-01-01' || to > '9998-12-31') return []
  for (; isoOf(cursor) <= to; cursor.setDate(cursor.getDate()+1)) {
    const day = isoOf(cursor), data = journal?.[day]
    const foods = Array.isArray(data?.foods) ? data.foods : []
    const manual = data?.sleep_minutes
    const device = deviceVitals?.days?.[day]?.sleepMin
    const sleep = nonnegative(manual) && Number(manual) <= 1440
      ? { minutes:Number(manual), source:'journal' }
      : positive(device) && Number(device) <= 1440 ? { minutes:Number(device), source:'device' } : null
    // If any journal food is recorded, preserve that day's journal totals (even partial).
    // Never mix device daily aggregates with item-level manual entries.
    const nutrient=key=> {
      const manual=nutritionField(foods,key)
      if (foods.length) return manual
      const imported=deviceNutrition?.days?.[day]?.[key]
      return nonnegative(imported)?{value:Number(imported),partial:false,source:'device'}:null
    }
    dates.set(day,{day, kcal:nutrient('kcal'), protein:nutrient('protein'), carbs:nutrient('carbs'), fat:nutrient('fat'), sleep, workouts:0, volume:null, volumeCoverage:0})
  }
  for (const w of S?.workouts || []) {
    const row = dates.get(workoutDay(w))
    if (row) {
      row.workouts++
      if (Array.isArray(w.entries) || nonnegative(w.vol)) {
        const volume = sessionVolume(w,S)
        if (Number.isFinite(volume)) { row.volume = (row.volume ?? 0) + volume; row.volumeCoverage++ }
      }
    }
  }
  return [...dates.values()]
}

export function publicOneRm(weight, reps, formula) {
  if (!positive(weight) || Number(weight) > 10000 || !positive(reps) || !Number.isInteger(Number(reps)) || Number(reps)>12) return null
  return estimate1RMRange(weight, reps, formula)
}

export function publicStrengthLevel({ lift, weight, reps, bodyweight, sex, age }) {
  if (!Object.hasOwn(STANDARDS, lift) || !['male','female'].includes(sex) ||
    !positive(bodyweight) || Number(bodyweight)>2000 || !positive(age) || !Number.isInteger(Number(age)) || Number(age)<18 || Number(age)>100) return null
  const est = publicOneRm(weight, reps, 'epley')
  if (!est) return null
  const ratio = est.mid / Number(bodyweight)
  const thresholds = thresholdsFor(lift, { sex, age:Number(age) })
  // The inherited levelAt clamps any ratio below the first landmark to beginner. Distinguish
  // below-first-target here, rather than asserting a level the supplied inputs did not reach.
  const index = ratio >= thresholds[0] ? levelAt(ratio, thresholds) : -1
  return { estimated:est.mid, ratio, level:index < 0 ? null : LEVELS[index], thresholds,
    next: index >= LEVELS.length - 1 ? null : thresholds[index + 1] * Number(bodyweight) }
}

// Complete-case, same-day descriptive relationships. Do not treat unlogged
// workouts/foods as zero and do not infer causation from selected observations.
export function wellnessAssociations(rows) {
  return ['sleep','kcal','protein','carbs','fat'].map(key => {
    const pairs = rows.flatMap(r => {
      const x = key==='sleep' ? r.sleep?.minutes : r[key]?.partial ? null : r[key]?.value
      return Number.isFinite(x) && r.workouts>0 && r.volumeCoverage===r.workouts && Number.isFinite(r.volume) ? [[x,r.volume]] : []
    })
    const n=pairs.length
    if(n<10) return {key,n,r:null}
    const mean = index => pairs.reduce((a,p)=>a+p[index],0)/n
    const mx=mean(0),my=mean(1)
    let xx=0,yy=0,xy=0
    for(const [x,y] of pairs) { xx+=(x-mx)**2; yy+=(y-my)**2; xy+=(x-mx)*(y-my) }
    return {key,n,r:xx>0 && yy>0 ? Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))) : null}
  })
}

export function wellnessCoverage(rows) {
  return { days:rows.length, volume:rows.filter(r=>r.workouts>0 && r.volumeCoverage===r.workouts).length,
    sleep:rows.filter(r=>r.sleep).length, kcal:rows.filter(r=>r.kcal&&!r.kcal.partial).length,
    protein:rows.filter(r=>r.protein&&!r.protein.partial).length, carbs:rows.filter(r=>r.carbs&&!r.carbs.partial).length, fat:rows.filter(r=>r.fat&&!r.fat.partial).length }
}

export function wellnessRange(today, horizon, workouts, journal, device) {
  const date = new Date(today+'T12:00:00')
  if(horizon!=='all') {
    date.setDate(date.getDate()+1-Number(horizon))
    return isoOf(date)
  }
  const valid = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && d>='1900-01-01' && d<=today
  return [...(workouts||[]).map(workoutDay),...Object.keys(journal||{}),...Object.keys(device?.days||{}),today].filter(valid).sort()[0] || today
}
