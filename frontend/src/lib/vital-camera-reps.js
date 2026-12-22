// Conservative active-workout bridge for live, calibrated barbell motion only.
import { nextOpenSet } from './workout-keys.js'
import { modeOf } from './history.ts'
import { isSideSet, isDropSet, isRestPauseSet, markWarmupEdited } from './workout-model.ts'

// Catalogue IDs for bilateral barbell bench/incline press, squat/front/full squat,
// deadlift and standing military press. No name matching on custom exercises.
const SUPPORTED = new Set(['0025','0047','0042','0043','3593','0032','1162'])
export function cameraRepTarget(S, ui={}, circuitRunning=false, exerciseId) {
  if(!SUPPORTED.has(exerciseId)) return null
  const a=S?.active
  if(!a?.id||a.backfill||a.editingWorkoutId||a.pausedAt||ui.work||ui.countIn||(ui.timer&&!ui.timer.ready)||circuitRunning) return null
  const next=nextOpenSet(a.entries,a.cur)
  if(!next?.current||next.side)return null
  const entry=a.entries[next.idx], row=entry?.sets?.[next.i]
  if(entry?.id!==exerciseId||!row||row.done||row.side||isSideSet(row)||isDropSet(row)||isRestPauseSet(row)||modeOf({...entry.target,id:entry.id})!=='reps')return null
  return {workoutId:a.id,exerciseId,idx:next.idx,i:next.i,fingerprint:JSON.stringify([a.start,a._ts,a.cur,a.entries])}
}
export function sameCameraRepTarget(target,S,ui,circuitRunning) {
  const current=target&&cameraRepTarget(S,ui,circuitRunning,target.exerciseId)
  return !!(current&&current.workoutId===target.workoutId&&current.idx===target.idx&&current.i===target.i&&current.fingerprint===target.fingerprint)
}
export function reviewedCameraRepCount({summary,reviewed,guard,timing,reason}={}) {
  if(!reviewed||guard!=='verified'||timing!=='frame'||!['finished','cancelled'].includes(reason))return null
  if(!summary?.contiguous||!(summary.metric?.vertical>=.1)||!summary.cycles?.length||summary.cycles.length>200||
    !summary.cycles.every(c=>c.exact)||summary.matchQuality?.samples!==summary.samples)return null
  return summary.cycles.length
}
export function prefillCameraReps(S,target,reps,ui,circuitRunning) {
  if(!Number.isInteger(reps)||reps<1||reps>200||!sameCameraRepTarget(target,S,ui,circuitRunning))return false
  const row=S.active.entries[target.idx].sets[target.i]
  S.active.entries[target.idx].sets[target.i]=markWarmupEdited({...row,r:reps},'r')
  return true
}
