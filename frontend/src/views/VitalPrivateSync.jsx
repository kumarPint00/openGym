import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { DEMO } from '../lib/demo.js'
import { MOBILE } from '../lib/mobile.js'
import { offlineBuild } from '../lib/build-caps.js'
import { t } from '../lib/i18n.js'
import { ServerSyncSection, connectServer } from '../components/ServerSync.jsx'
import { Button } from '../components/ui.jsx'

import VitalAssistantMirror from './VitalAssistantMirror.jsx'

const PUBLIC_HOSTED = import.meta.env.VITE_VITAL_HOSTED === '1'

export default function VitalPrivateSync() {
  const nav = useNavigate()
  const user = useStore(s => s.user)
  const mode = DEMO || (MOBILE && offlineBuild()) ? 'offline'
    : user ? 'linked' : MOBILE ? 'phone' : PUBLIC_HOSTED ? 'hosted' : 'server'
  return <div className="narrow">
    <div className="hdr"><div><h1>{t('Private training sync')}</h1>
      <div className="sub">{t('Use your own server. No VITAL subscription.')}</div></div>
      <Link className="btn ghost" to="/settings/account">{t('Account')}</Link>
    </div>
    {mode === 'linked' ? <>
      <ServerSyncSection />
      <div className="card">
        <h2>{t('Add another device')}</h2>
        <p>{t('Use the same server and profile. The account screen has the pairing options. Check the server address before entering a code.')}</p>
        <Button onClick={() => nav('/settings/account')}>{t('Open account settings')}</Button>
      </div>
    </> : <div className="card">
      <h2>{t('This device is not syncing')}</h2>
      {mode === 'offline' ? <p>{t('This build cannot use private sync. You can still keep a backup without connecting anything.')}</p> : <>
        <p>{t('For sync, run VITAL’s openGym server on hardware you control. The hosted VITAL website is a separate local profile and does not connect to that server.')}</p>
        <ol>
          <li>{t('Export a backup first if you already have workouts on this device.')}</li>
          <li>{t('Open your own server in a browser. Sign in or create a private profile there.')}</li>
          <li>{t('On that server’s Account screen, choose Pair the mobile app. Open VITAL on the phone, select Connect to my server, and enter the address and pairing code.')}</li>
        </ol>
        {mode === 'phone' && <Button variant="primary" icon="cloud" onClick={connectServer}>{t('Connect to my server')}</Button>}
        {mode === 'server' && <Button variant="primary" onClick={() => nav('/settings/account')}>{t('Sign in on this server')}</Button>}
      </>}
      <Link className="btn ghost" to="/settings/data">{t('Data & backup')}</Link>
    </div>}
    <VitalAssistantMirror />
    <div className="card">
      <h2>{t('What syncs')}</h2>
      <p>{t('Training history, routines and programmes sync with the selected account. Media depends on your server’s settings. Wellness is not sent by training sync. If your server enables private wellness transfer, send or retrieve individual dates from Wellness.')}</p>
      <p className="small dim">{t('Use HTTPS on a private network for your devices. Pairing sends training data to that server; it does not publish your workouts.')}</p>
    </div>
  </div>
}

