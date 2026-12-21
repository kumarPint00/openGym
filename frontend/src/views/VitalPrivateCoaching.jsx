import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { showsDashboard } from '../lib/trainer-api.js'
import { DEMO } from '../lib/demo.js'
import { useOfflineBuild } from '../lib/use-offline-build.js'
import './vital-private-coaching.css'

const REPO = 'https://github.com/kumarPint00/openGym/blob/personal-edition/docs/'

export default function VitalPrivateCoaching() {
  const user = useStore(s=>s.user)
  const config = useStore(s=>s.config)
  const offline = useOfflineBuild()
  const available = !!user && !!config?.trainers?.on && !offline && !DEMO
  return <main className="vital-private-coaching">
    <header className="hdr">
      <div><h1>{t('Private coaching')}</h1><div className="sub">{t('Work with a person you invite. No public feed or AI subscription.')}</div></div>
      <Link className="btn ghost" to="/you">{t('Back to You')}</Link>
    </header>
    <section className="card" aria-labelledby="vital-coaching-member">
      <h2 id="vital-coaching-member">{t('Get a plan from your trainer')}</h2>
      <ol>
        <li>{t('Ask your trainer for a code. Both accounts must be on the same trusted server.')}</li>
        <li>{t('Check the code, verify the person, then review what you will share. For a private trainer, Plans only lets them propose changes without seeing workouts or body data.')}</li>
        <li>{t('After you connect and your trainer confirms, review proposals in Trainer & gym. Accept only the changes you want.')}</li>
      </ol>
      <p className="small dim">{t('Choose Suggest, not Change directly, if you want the last word on every proposed plan. You can review sharing or disconnect at any time.')}</p>
      {available && <Link className="btn primary" to="/settings/trainer">{t('Enter invite or review suggestions')}</Link>}
    </section>
    {available && showsDashboard(config) && <section className="card" aria-labelledby="vital-coaching-trainer">
      <h2 id="vital-coaching-trainer">{t('Coach or manage invitations')}</h2>
      <p>{t('Trainers can create invite codes, confirm connections and send plan suggestions. Gym leads only have the dashboard access their server grants.')}</p>
      <Link className="btn ghost" to="/trainer">{t('Open trainer dashboard')}</Link>
    </section>}
    {!available && <section className="card" aria-labelledby="vital-coaching-setup">
      <h2 id="vital-coaching-setup">{t('Set up on a trusted server')}</h2>
      <p>{t('The local and hosted guest app does not send coaching invites or receive assigned plans. No data is sent by opening this page.')}</p>
      <p className="small dim">{t('On a machine you already have, run the openGym server, enable TRAINERS=on, and have its administrator grant the coach a trainer role. No paid VITAL service is required. The server needs to be reachable by both accounts while they work together.')}</p>
      <div className="vital-coaching-links">
        <a className="btn ghost" href={REPO+'SELF_HOSTING_MAC.md'} target="_blank" rel="noreferrer">{t('Self-hosting guide')}</a>
        <a className="btn ghost" href={REPO+'TRAINERS.md'} target="_blank" rel="noreferrer">{t('Trainer roles and sharing')}</a>
      </div>
    </section>}
  </main>
}
