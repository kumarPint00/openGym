import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, remoteAuth } from '../lib/api.js'
import { countTrainingDays } from '../lib/vital-accountability.js'
import { t } from '../lib/i18n.js'
import { useStore } from '../store/useStore.js'
import { Button } from '../components/ui.jsx'
import VitalPrivateSessions, { PrivateActivityFeed } from '../components/VitalPrivateSessions.jsx'

function Accountability({ uid, base }) {
  const workouts = useStore(s => s.S.workouts)
  const tour = useStore(s => s.tourSandbox)
  const connected = useStore(s => s.config?.vital_connected === true)
  const [state, setState] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')
  const [publishFor, setPublishFor] = useState(null)
  const [blockFor, setBlockFor] = useState(null)
  const [goal, setGoal] = useState(3)
  const [version, setVersion] = useState(0)
  const days = countTrainingDays(workouts)
  const current = () => useStore.getState().user?.id === uid && (remoteAuth()?.base || '') === base
    && useStore.getState().config?.vital_accountability === true && !useStore.getState().tourSandbox
  const get = () => api('/api/vital/accountability', { headers: { 'X-OpenGym-Account': uid } })

  useEffect(() => {
    if (tour) { setState(null); return }
    let live = true, pending = false
    const refresh = async () => {
      if (pending || !current()) return
      pending = true
      try {
        const result = await get()
        if (live && current()) { setState(result); setError('') }
      } catch (e) {
        if (live && current()) { setState(null); setError(e.message) }
      } finally { pending = false }
    }
    refresh()
    const timer = setInterval(() => { if (document.visibilityState !== 'hidden') refresh() }, connected ? 5000 : 15000)
    const visible = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', visible)
    return () => { live = false; clearInterval(timer); document.removeEventListener('visibilitychange', visible) }
  }, [uid, base, version, tour, connected])

  const act = async (input) => {
    if (!current() || busy) return
    setBusy(true); setError(''); setNotice('')
    try {
      await api('/api/vital/accountability', { method: 'POST', headers: { 'X-OpenGym-Account': uid }, body: JSON.stringify(input) })
      if (!current()) return
      setPublishFor(null); setBlockFor(null)
      if (input.action === 'invite') setCode('')
      if (input.action === 'publish') setNotice(t('Snapshot shared.'))
      setState(null)
      setVersion(v => v + 1)
    } catch (e) {
      if (current()) setError(e.message)
    } finally { setBusy(false) }
  }

  if (tour) return <p>{t('Private accountability is not available in practice mode.')}</p>
  return <>
    {error && <div className="card" role="alert">{error} <Button disabled={busy} onClick={() => setVersion(v => v + 1)}>{t('Refresh')}</Button></div>}
    {notice && <p role="status">{notice}</p>}
    {!state ? (!error && <p role="status">{t('Loading private accountability…')}</p>) : <>
      <section className="card" aria-labelledby="receive-title">
        <h2 id="receive-title">{t('Receive an invitation')}</h2>
        <p>{t('Generate a one-time code valid for 24 hours. Give it privately to someone on this server. Your display names become visible to each other when they use it; nothing about your training is shared until you accept and explicitly share a snapshot.')}</p>
        {state.receive && <p><label>{t('Your private invitation code')}<br/><input readOnly value={state.receive} onFocus={e=>e.currentTarget.select()} style={{ maxWidth:'100%', width:'28ch' }} /></label></p>}
        <Button disabled={busy} onClick={() => act({ action:'code' })}>{state.receive ? t('Replace code') : t('Generate code')}</Button>{' '}
        {state.receive && <Button disabled={busy} onClick={() => act({ action:'closeCode' })}>{t('Cancel code')}</Button>}
      </section>
      <section className="card" aria-labelledby="invite-title">
        <h2 id="invite-title">{t('Invite a partner')}</h2>
        <form onSubmit={e=>{ e.preventDefault(); act({ action:'invite', code:code.trim().toLowerCase() }) }}>
          <p><label>{t('Their private invitation code')}<br/><input required maxLength={36} value={code} autoComplete="off" autoCapitalize="none"
            onChange={e=>setCode(e.target.value)} style={{maxWidth:'100%',width:'28ch'}} /></label></p>
          <Button type="submit" disabled={busy || !/^[a-fA-F0-9]{32}$/.test(code.trim())}>{t('Send invitation')}</Button>
        </form>
      </section>
      {connected && <PrivateActivityFeed partners={state.partners} />}
      <section aria-labelledby="partners-title">
        <h2 id="partners-title">{t('Your accountability partners')}</h2>
        {!state.partners.length && <p>{t('No partners or pending invitations yet.')}</p>}
        {state.partners.map(p=><article className="card" key={p.id}>
          <h3>{p.name}</h3>
          <p>{({ received:t('Invitation received'), sent:t('Waiting for acceptance'), connected:t('Connected'), blocked:t('Blocked') })[p.state]}</p>
          {p.state === 'connected' && <>
            <p>{p.partner ? t('Partner’s snapshot: {0} training days out of a goal of {1} in seven days.', p.partner.days, p.partner.goal) : t('No snapshot shared by this partner.')}</p>
            {p.own && <p>{t('Your shared snapshot: {0} training days out of a goal of {1}.', p.own.days, p.own.goal)}</p>}
            {publishFor === p.id ? <div>
              <p>{t('You logged training on {0} of the last seven days, including today. Only this number and the goal below are sent to this partner. The snapshot expires after seven days, is not updated automatically, and can be taken down earlier. Copies already made cannot be recalled.', days)}</p>
              <label>{t('My training-days goal')}{' '}<select value={goal} onChange={e=>setGoal(Number(e.target.value))}>
                {[1,2,3,4,5,6,7].map(n=><option key={n}>{n}</option>)}
              </select></label>{' '}
              <Button disabled={busy} onClick={()=>act({action:'publish',id:p.id,days,goal})}>{t('Confirm share')}</Button>{' '}
              <Button disabled={busy} onClick={()=>setPublishFor(null)}>{t('Cancel')}</Button>
            </div> : <Button disabled={busy} onClick={()=>{ setGoal(p.own?.goal || 3); setPublishFor(p.id); setBlockFor(null) }}>{t('Preview seven-day snapshot')}</Button>}
            {' '}{p.own && <Button disabled={busy} onClick={()=>act({action:'withdraw',id:p.id})}>{t('Stop sharing snapshot')}</Button>}
            {connected && <VitalPrivateSessions pair={p} busy={busy} act={act} />}
          </>}
          {p.state === 'received' && <Button disabled={busy} onClick={()=>act({action:'accept',id:p.id})}>{t('Accept invitation')}</Button>}{' '}
          {p.state === 'blocked' ? <Button disabled={busy} onClick={()=>act({action:'unblock',id:p.id})}>{t('Unblock')}</Button> : <>
            <Button disabled={busy} onClick={()=>act({action:'disconnect',id:p.id})}>{p.state === 'connected' ? t('Disconnect') : p.state === 'received' ? t('Decline') : t('Cancel invitation')}</Button>{' '}
            {blockFor === p.id ? <>
              <p>{t('Blocking removes both snapshots and any private rooms or challenges, and prevents this account from inviting you again until you unblock it.')}</p>
              <Button disabled={busy} onClick={()=>act({action:'block',id:p.id})}>{t('Confirm block')}</Button>{' '}
              <Button disabled={busy} onClick={()=>setBlockFor(null)}>{t('Cancel')}</Button>
            </> : <Button disabled={busy} onClick={()=>{setBlockFor(p.id);setPublishFor(null)}}>{t('Block account')}</Button>}
          </>}
        </article>)}
      </section>
    </>}
  </>
}

export default function VitalAccountability() {
  const uid = useStore(s => !s.user?.guest && s.user?.id)
  const enabled = useStore(s => s.config?.vital_accountability === true)
  const base = remoteAuth()?.base || ''
  return <div className="narrow">
    <header className="hdr"><div><h1>{t('Accountability partners')}</h1>
      <div className="sub">{t('Private to accepted accounts on your own server. No public profiles or public feed.')}</div></div>
      <Link className="btn ghost" to="/you">{t('Back to You')}</Link>
    </header>
    {uid && enabled ? <Accountability key={JSON.stringify([uid,base])} uid={uid} base={base} /> :
      <div className="card"><p>{t('Sign in to the same self-hosted VITAL server as your partner. Ask the server owner to enable private accountability. This is not available in the offline or hosted-only edition.')}</p><Link className="btn ghost" to="/settings/account">{t('Account settings')}</Link></div>}
  </div>
}
