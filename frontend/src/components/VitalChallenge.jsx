import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { fmtDateRange } from '../lib/format.ts'
import { isOn } from '../lib/modules.js'
import { copyText } from '../lib/clipboard.js'
import { appBase, remoteAuth } from '../lib/api.js'
import { challengeTargets, challengeProgress, readChallenge, saveChallenge } from '../lib/vital-challenge.js'

export default function VitalChallenge({ S, today }) {
  const owner = useStore(s => s.user?.id)
  const scope = owner ? JSON.stringify([remoteAuth()?.base || appBase(), owner]) : 'guest'
  if (!isOn(S, 'motivation')) return null
  return <ChallengeCard key={scope} scope={scope} S={S} today={today} />
}

function ChallengeCard({ scope, S, today }) {
  const [goal, setGoal] = useState(() => readChallenge(scope))
  const [target, setTarget] = useState(2)
  const [status, setStatus] = useState('')
  const [confirmLeave, setConfirmLeave] = useState(false)
  const progress = challengeProgress(S.workouts, goal, today)
  const update = (value, message) => {
    try {
      saveChallenge(scope, value)
      setGoal(value)
      setStatus(message)
    } catch { setStatus(t('Could not save the challenge on this device.')) }
  }
  const invite = async () => {
    const copied = await copyText(t('Want to join me for a seven-day training challenge? Pick {0} days to work out, and let’s check in when the week is over.', progress.target))
    setStatus(copied ? t('Invitation copied. Nothing was sent.') : t('Could not copy the invitation.'))
  }
  return <section className="card vital-you-overview" aria-label={t('Personal challenge')}>
    <h2>{t('Personal challenge')}</h2>
    {!progress || progress.ended ? <>
      {progress && <p>{progress.reached ? t('Last challenge completed: {0} of {1} training days.', progress.count, progress.target)
        : t('Last challenge ended: {0} of {1} training days.', progress.count, progress.target)}</p>}
      <p>{t('Choose how many separate days to train over the next seven days, starting today.')}</p>
      <div className="vital-you-period">
        <label htmlFor="vital-challenge-days">{t('Training days target')}</label>
        <select id="vital-challenge-days" value={target} onChange={e => setTarget(Number(e.target.value))}>
          {challengeTargets.map(days => <option value={days} key={days}>{days}</option>)}
        </select>
        <button type="button" className="btn tinted" onClick={() => update({from:today,target}, t('Challenge started on this device.'))}>{t('Start challenge')}</button>
      </div>
    </> : <>
      <p>{fmtDateRange(progress.from, progress.to, true)}</p>
      <label htmlFor="vital-challenge-progress">{t('{0} of {1} training days', progress.count, progress.target)}</label>
      <progress id="vital-challenge-progress" max={progress.target} value={Math.min(progress.target, progress.count)} />
      {progress.reached && <p>{t('Goal reached!')}</p>}
      <p className="small dim">{t('Only logged workout days count. Multiple workouts on the same day count once.')}</p>
      <div className="vital-you-period">
        <button type="button" className="btn ghost" onClick={invite}>{t('Copy challenge invitation')}</button>
        <button type="button" className="btn ghost" onClick={() => setConfirmLeave(v => !v)} aria-expanded={confirmLeave}>{t('End challenge')}</button>
      </div>
      {confirmLeave && <div>
        <p>{t('End this challenge? Your training history is not changed.')}</p>
        <button type="button" className="btn ghost" onClick={() => {
          update(null, t('Challenge ended. Your workouts were kept.'))
          setConfirmLeave(false)
        }}>{t('Confirm end challenge')}</button>
      </div>}
    </>}
    <p className="small dim">{t('Private on this device. An invitation contains only the target, not your workout history or profile.')}</p>
    {status && <p role="status">{status}</p>}
  </section>
}
