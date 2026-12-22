import {expect,it} from 'vitest'
import {parseWorkoutCSV,mergeImport,reviewImportSessions} from './import-csv.js'
const csv=(time,name='Push',weight=80)=>['Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',`2026-12-22 ${time},${name},1h,Bench Press (Barbell),1,${weight},5,0,0,,,`].join('\n')
const base=()=>({workouts:[],customEx:[],bodyweight:[],exWeights:{},routines:[],unit:'kg'})
it('allows a distinct same-day session only after explicit review and never duplicates it',()=>{
 const S=base();const a=parseWorkoutCSV(csv('08:00:00')),b=parseWorkoutCSV(csv('18:00:00','Pull',65))
 expect(mergeImport(S,a).added).toBe(1)
 expect(reviewImportSessions(S,b.workouts)[0].status).toBe('review')
 expect(mergeImport(S,b).added).toBe(0)
 expect(mergeImport(S,b,{sameDayIds:[b.workouts[0].id]}).added).toBe(1)
 expect(mergeImport(S,b,{sameDayIds:[b.workouts[0].id]}).added).toBe(0)
 expect(S.workouts.map(w=>w.name)).toEqual(['Push','Pull'])
})
it('recognizes identical logged sets and timestamp from another source despite a different workout id',()=>{
 const S=base(),p=parseWorkoutCSV(csv('08:00:00'))
 mergeImport(S,p)
 const w={...p.workouts[0],id:'different-source-id'}
 expect(reviewImportSessions(S,[w])[0].status).toBe('duplicate')
 expect(mergeImport(S,{...p,workouts:[w]},{sameDayIds:[w.id]}).added).toBe(0)
})
