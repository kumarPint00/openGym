import { useMemo } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { fmtDate, fmtDur, fmtVol, fmtNum, exerciseNameText } from '../lib/format.ts'
import { workoutDay } from '../lib/history.ts'
import { exOr } from '../lib/exercises.ts'
import { reviewWorkout } from '../lib/vital-workout-review.js'
import { Button } from './ui.jsx'
import Icon from './Icon.jsx'
import './vital-workout-review.css'

const durationText = ms => ms == null ? t('Not logged') : ms < 60000 ? t('Under a minute') : fmtDur(ms)
const volumeText = (v,unit) => v==null ? t('Not logged') : fmtVol(Math.round(v*10)/10,unit)
function ReviewTile({label,value}) {return <div><span>{label}</span><strong>{value}</strong></div>}

export function VitalWorkoutReview({id,owner,close}) {
  const S=useStore(s=>s.S)
  const user=useStore(s=>s.user)
  // Refetch the exact saved record defensively; a profile switch or deletion cannot expose the old record.
  const w=(user?.id??null)===owner ? (S.workouts||[]).find(x=>x.id===id) : null
  const report=useMemo(()=>w ? reviewWorkout(S,w) : null,[S,w])
  if(!report) return <><h3>{t('Workout analysis')}</h3><p>{t('This workout is no longer available.')}</p><Button onClick={close}>{t('Close')}</Button></>
  const {current,previous,day}=report, unit=S.unit==='lb'?'lb':'kg'
  const reviewed=current.feedback.slice(0,4)
  return <section className="vital-workout-review" aria-label={t('Workout analysis')}>
    <header className="vwr-header"><span className="vwr-symbol" aria-hidden="true"><Icon name="chartLine" /></span><div><h3>{t('Workout analysis')}</h3><p>{w.name||t('Workout')}{day?' · '+fmtDate(day,true):''}</p></div><button type="button" className="iconbtn" aria-label={t('Close')} onClick={close}><Icon name="xmark" /></button></header>
    <p className="vwr-local"><Icon name="checkCircle" aria-hidden="true" />{t('Offline · Rule-based review')}. {t('No AI request, subscription or plan change.')}</p>
    <div className="vwr-metrics">
      <ReviewTile label={t('Exercises')} value={fmtNum(current.ids.length)} />
      <ReviewTile label={t('Sets')} value={fmtNum(current.sets)} />
      <ReviewTile label={t('Duration')} value={durationText(current.duration)} />
      <ReviewTile label={t('Volume')} value={volumeText(current.volume,unit)} />
    </div>
    <section className="vwr-card"><h4><Icon name="trophy" aria-hidden="true" /> {t('Session highlights')}</h4>
      <p>{current.sets>0 ? t('Nice work logging this session. The review counts only completed non-warm-up sets.') : t('No completed work sets were recorded. The review cannot assess training output from this log.')}</p>
      {current.records>0 && <p>{t('PRs')}: <strong>{fmtNum(current.records)}</strong></p>}
      {reviewed.length>0 && <ul>{reviewed.map((f,i)=><li key={f.id+':'+i}><strong>{exerciseNameText(exOr(f.id))}</strong><p>{t('{0}/{1} planned sets reached {2} reps.',f.reached,f.n,f.goal)} {f.holding ? t('Repeat the target at a manageable effort before adding load.') : t('Target met. Review the app’s progression suggestion next time.')}</p></li>)}</ul>}
    </section>
    <section className="vwr-card"><h4><Icon name="history" aria-hidden="true" /> {t('Comparable session')}</h4>
      {previous ? <><p>{t('Most recent earlier workout with the same completed exercise mix')}: <strong>{previous.w.name||t('Workout')}</strong> · {fmtDate(workoutDay(previous.w),true)}</p><dl className="vwr-compare">
        <div><dt>{t('Sets')}</dt><dd>{fmtNum(previous.data.sets)} → {fmtNum(current.sets)}</dd></div>
        <div><dt>{t('Volume')}</dt><dd>{volumeText(previous.data.volume,unit)} → {volumeText(current.volume,unit)}</dd></div>
        {previous.data.duration!=null&&current.duration!=null&&<div><dt>{t('Duration')}</dt><dd>{durationText(previous.data.duration)} → {durationText(current.duration)}</dd></div>}
      </dl><p className="small dim">{t('More volume alone does not prove a better workout or recovery.')}</p></> : <p>{current.sets>0 ? t('No earlier workout with the same completed exercise mix. This session is a baseline, not a performance comparison.') : t('Complete and log work sets before comparing sessions.')}</p>}
    </section>
    <section className="vwr-card"><h4><Icon name="lightbulb" aria-hidden="true" /> {t('Next logging tip')}</h4>
      <p>{current.sets===0 ? t('Check off completed sets and record reps or time next session.') : !current.duration ? t('Record the workout duration next time for a useful time comparison.') : !reviewed.length ? t('Use planned reps and record effort where available to review progression next time.') : t('Keep the same exercise targets and log effort consistently. Review changes before adjusting your plan.')}</p>
      <p className="small dim">{t('Review only. Your programme has not changed.')}</p>
    </section>
    <Button variant="primary" onClick={close}>{t('Close')}</Button>
  </section>
}
export function workoutReviewSheet(id) {
  const owner=useStore.getState().user?.id??null
  useUI.getState().openSheet(close=><VitalWorkoutReview id={id} owner={owner} close={close} />)
}
