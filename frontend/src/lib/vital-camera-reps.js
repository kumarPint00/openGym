// Conservative active-workout bridge for live, calibrated equipment-marker motion.
import { nextOpenSet } from './workout-keys.js'
import { modeOf } from './history.ts'
import { isSideSet, isDropSet, isRestPauseSet, markWarmupEdited } from './workout-model.ts'

// Catalogue IDs for bilateral barbell bench/incline press, squat/front/full squat,
// deadlift and standing military press. No name matching on custom exercises.
const BARBELL = new Set(['0025','0047','0042','0043','3593','0032','1162'])
// Smith guides and straight sled/weight-stack travel. Each needs an explicitly
// marked start and turn point in frame, separate from the fixed distance reference.
// For cable exercises track the translating WEIGHT STACK, not the curved handle.
const GUIDED = new Map([
  ['0748','smith'],['0757','smith'],['0770','smith'],['1595','smith'],
  ['0752','smith'],['0766','smith'],['0765','smith'],['0755','smith'],
  ['0739','sled'],['2224','sled'],['0740','sled'],['1575','sled'],
  ['0743','sled'],['1992','sled'],['1583','sled'],['0744','sled'],['4327','sled'],
  ['0198','stack'],['0238','stack'],['0201','stack'],['0861','stack'],['5090','stack']
])
export function cameraRepMode(exerciseId) {
  return BARBELL.has(exerciseId)?'barbell':GUIDED.get(exerciseId)||null
}
export function cameraRepTarget(S, ui={}, circuitRunning=false, exerciseId) {
  const mode=cameraRepMode(exerciseId)
  if(!mode) return null
  const a=S?.active
  if(!a?.id||a.backfill||a.editingWorkoutId||a.pausedAt||ui.work||ui.countIn||(ui.timer&&!ui.timer.ready)||circuitRunning) return null
  const next=nextOpenSet(a.entries,a.cur)
  if(!next?.current||next.side)return null
  const entry=a.entries[next.idx], row=entry?.sets?.[next.i]
  if(entry?.id!==exerciseId||!row||row.done||row.side||isSideSet(row)||isDropSet(row)||isRestPauseSet(row)||modeOf({...entry.target,id:entry.id})!=='reps')return null
  return {workoutId:a.id,exerciseId,mode,idx:next.idx,i:next.i,fingerprint:JSON.stringify([a.start,a._ts,a.cur,a.entries])}
}
export function sameCameraRepTarget(target,S,ui,circuitRunning) {
  const current=target&&cameraRepTarget(S,ui,circuitRunning,target.exerciseId)
  return !!(current&&current.workoutId===target.workoutId&&current.idx===target.idx&&current.i===target.i&&current.fingerprint===target.fingerprint)
}
export function reviewedCameraRepCount({summary,reviewed,guard,timing,reason,target}={}) {
  if(!reviewed||guard!=='verified'||timing!=='frame'||!['finished','cancelled'].includes(reason))return null
  const guided=target?.mode&&target.mode!=='barbell'
  if(guided && (summary?.guided!==true || !summary.strokeValid || !(summary.metric?.motion>=.1)))return null
  if(!summary?.contiguous||(!guided&&!(summary.metric?.vertical>=.1))||!summary.cycles?.length||summary.cycles.length>200||
    !summary.cycles.every(c=>c.exact)||summary.matchQuality?.samples!==summary.samples)return null
  return summary.cycles.length
}
export function prefillCameraReps(S,target,reps,ui,circuitRunning) {
  if(!Number.isInteger(reps)||reps<1||reps>200||!sameCameraRepTarget(target,S,ui,circuitRunning))return false
  const row=S.active.entries[target.idx].sets[target.i]
  S.active.entries[target.idx].sets[target.i]=markWarmupEdited({...row,r:reps},'r')
  return true
}
