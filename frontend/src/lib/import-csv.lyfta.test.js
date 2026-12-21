import { describe, expect, it } from 'vitest'
import { detectSource, parseWorkoutCSV } from './import-csv.js'

// Synthetic fixture for the Title/Date variant (not a user's health export).
const header = 'Title,Date,Duration,Exercise,Superset id,Weight,Reps,Distance,Time,Set Type'
const csv = [
  header,
  'Upper,2026-11-10 08:00,40m,Barbell Bench Press,0,40,8,,,Warmup',
  'Upper,2026-11-10 08:00,40m,Barbell Bench Press,0,70,5,,,Normal',
  'Upper,2026-11-10 08:00,40m,Barbell Bent Over Row,0,60,8,,,Normal',
  'Evening,2026-11-10 18:00,25m,Plank,,,,,00:00:45,Normal',
].join('\n')
describe('Lyfta Title/Date CSV', () => {
  it('distinguishes workout duration from set time and retains two same-day sessions', () => {
    expect(detectSource(header.split(','))).toBe('Lyfta')
    const parsed = parseWorkoutCSV(csv)
    expect(parsed.source).toBe('Lyfta')
    expect(parsed.skipped).toBe(0)
    expect(parsed.workouts.map(w=>w.name)).toEqual(['Upper','Evening'])
    const [a,b] = parsed.workouts
    expect(a.end - a.start).toBe(40 * 60_000)
    expect(b.end - b.start).toBe(25 * 60_000)
    expect(a.entries[0].sets.map(s=>s.w)).toEqual([40,70])
    expect(a.entries[0].sg).toBeTruthy()
    expect(a.entries[0].sg).toBe(a.entries[1].sg)
    expect(parsed.warmups).toBe(1)
    expect(b.entries[0].sets[0].sec).toBe(45)
  })
  it('retains the input unit convention used by other unlabelled imports', () => {
    const parsed = parseWorkoutCSV(csv,{unit:'lb'})
    expect(parsed.workouts[0].entries[0].sets[1].w).toBe(70)
    expect(parsed.fileUnit).toBe('')
  })
})
