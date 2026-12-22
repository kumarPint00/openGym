import { t } from '../lib/i18n.js'
import { useStore } from '../store/useStore.js'
import { Button } from './ui.jsx'
import { countTrainingDaysInWindow, roomProgress } from '../lib/vital-accountability.js'

const cheers = () => ({ nice: t('Nice work!'), keepGoing: t('Keep going!'), wellDone: t('Well done!') })
const title = (kind, state) => state === 'sent' ? t('Waiting for acceptance') : state === 'received' ? t('Invitation received') : kind === 'room' ? t('Live room connected') : t('Challenge active')

export function PrivateActivityFeed({ partners }) {
  const cards = partners.filter(p => p.state === 'connected' && p.partner).sort((a,b) => b.partner.expires - a.partner.expires)
  return <section className="card" aria-labelledby="private-feed-title">
    <h2 id="private-feed-title">{t('Private activity feed')}</h2>
    <p>{t('Only snapshots that your accepted partners explicitly shared, never their full history. Expired and withdrawn snapshots disappear.')}</p>
    {cards.length ? <ul>{cards.map(p=><li key={p.id}>{t('{0}: {1} of {2} training days in their seven-day snapshot.',p.name,p.partner.days,p.partner.goal)}</li>)}</ul> : <p>{t('Nothing shared with you right now.')}</p>}
  </section>
}

export default function VitalPrivateSessions({ pair, busy, act }) {
  const active = useStore(s => s.S.active)
  const workouts = useStore(s => s.S.workouts)
  const progress = roomProgress(active)
  const room = pair.room, challenge = pair.challenge
  const send = (action, session, extra = {}) => act({action,id:pair.id,...(session ? {session:session.id} : {}),...extra})
  const score = challenge?.state === 'active' ? countTrainingDaysInWindow(workouts, challenge.start, challenge.through) : null
  const entries = challenge?.state === 'active' ? [{key:'own',name:t('You'),days:challenge.own},{key:'partner',name:pair.name,days:challenge.partner}].filter(row=>row.days !== null).sort((a,b)=>b.days-a.days) : []
  return <section aria-label={t('Private training together')}>
    <h4>{t('Live workout room')}</h4>
    {!room ? <>
      <p>{t('Invite this partner to a private two-hour workout room. No progress or messages are shared unless you choose to share them after they accept.')}</p>
      <Button disabled={busy} onClick={()=>send('roomInvite')}>{t('Invite to live room')}</Button>
    </> : <>
      <p role="status">{title('room',room.state)}</p>
      {room.state !== 'active' ? <>
        <p>{t('The room starts only when both accept. An invitation expires after 15 minutes.')}</p>
        {room.state === 'received' && <Button disabled={busy} onClick={()=>send('roomAccept',room)}>{t('Accept live room')}</Button>}
      </> : <>
        <p>{t('Partner: {0}', room.partner ? t('{0} of {1} set rows completed',room.partner.done,room.partner.total) : t('No recent progress shared'))}</p>
        <p>{t('Your shared progress: {0}', room.own ? t('{0} of {1} set rows completed',room.own.done,room.own.total) : t('Nothing shared'))}</p>
        <p>{t('Only the two set-row totals are sent, not exercises, weights, dates or notes. Each update expires after five minutes; it never sends automatically.')}</p>
        {progress ? <Button disabled={busy} onClick={()=>{
          const fresh = roomProgress(useStore.getState().S.active)
          if (fresh && fresh.done === progress.done && fresh.total === progress.total) send('roomProgress',room,fresh)
        }}>{t('Share {0} of {1} set rows',progress.done,progress.total)}</Button> : <p>{t('Start or resume a workout to share its set-row totals.')}</p>}
        {' '}{room.own && <Button disabled={busy} onClick={()=>send('roomClear',room)}>{t('Withdraw room progress')}</Button>}
        <p>{t('Partner encouragement: {0}', cheers()[room.partnerCheer] || t('None yet'))}</p>
        <p>{t('Choose a preset encouragement. Only the latest is kept until the room ends.')}</p>
        <div role="group" aria-label={t('Encouragement')}>{Object.entries(cheers()).map(([kind,label])=><Button key={kind} disabled={busy} onClick={()=>send('roomCheer',room,{kind})}>{label}</Button>)}</div>
      </>}
      <p><Button disabled={busy} onClick={()=>send('roomEnd',room)}>{room.state === 'active' ? t('End private room') : room.state === 'received' ? t('Decline live room') : t('Cancel room invitation')}</Button></p>
      <p>{t('Ending removes both participants’ shared progress and encouragements from server access. Copies already made cannot be recalled.')}</p>
    </>}
    <h4>{t('Private seven-day challenge')}</h4>
    {!challenge ? <>
      <p>{t('Invite this partner to compare completed training days for the same seven calendar dates. Participation and score sharing are voluntary.')}</p>
      <Button disabled={busy} onClick={()=>send('challengeInvite')}>{t('Invite to seven-day challenge')}</Button>
    </> : <>
      <p role="status">{title('challenge',challenge.state)}</p>
      {challenge.state !== 'active' ? <>
        {challenge.state === 'received' && <Button disabled={busy} onClick={()=>send('challengeAccept',challenge)}>{t('Accept seven-day challenge')}</Button>}
      </> : <>
        <p>{t('Challenge dates: {0} to {1} (fixed UTC calendar date labels, counted from your completed workout log dates).',challenge.start,challenge.end)}</p>
        <p>{t('You logged {0} distinct training days in the eligible dates through {1}. Only this self-reported total is shared.',score,challenge.through)}</p>
        <Button disabled={busy} onClick={()=>{
          const fresh = countTrainingDaysInWindow(useStore.getState().S.workouts, challenge.start, challenge.through)
          if (fresh === score) send('challengeScore',challenge,{days:score})
        }}>{t('Confirm share challenge score')}</Button>{' '}
        {challenge.own !== null && <Button disabled={busy} onClick={()=>send('challengeClear',challenge)}>{t('Withdraw challenge score')}</Button>}
        <h5>{t('Private leaderboard')}</h5>
        {entries.length ? <ol>{entries.map(row=><li key={row.key}>{t('{0}: {1} training days',row.name,row.days)}</li>)}</ol> : <p>{t('No confirmed scores yet.')}</p>}
        {entries.length === 2 && entries[0].days === entries[1].days && <p>{t('Scores are tied.')}</p>}
        <p>{t('Scores expire with this challenge; these are shared aggregates, not verified rankings.')}</p>
      </>}
      <p><Button disabled={busy} onClick={()=>send('challengeEnd',challenge)}>{challenge.state === 'active' ? t('End challenge') : challenge.state === 'received' ? t('Decline challenge') : t('Cancel challenge invitation')}</Button></p>
    </>}
  </section>
}
