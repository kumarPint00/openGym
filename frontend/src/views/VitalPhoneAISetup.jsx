import { useState } from 'react'
import { t } from '../lib/i18n.js'
import { providerOfKey } from '../../../api/coach/core/providers.js'
import { Button, Row, Section, TextField } from '../components/ui.jsx'
import { NANO, NANO_MODEL, PHONE_SERVER, PHONE_SERVER_BASE, PHONE_KEY_ID } from '../lib/coach-phone-provider.js'

// No prompt goes anywhere at setup. Readiness checks only the OS service or model listing.
// Setup never starts a download, installs a terminal, or retrieves the cloud key.
export default function VitalPhoneAISetup({ setCoachLocal, onDone }) {
  const [status, setStatus] = useState('unknown')
  const [busy, setBusy] = useState(false)
  const [permit, setPermit] = useState(false)
  const [message, setMessage] = useState('')
  const [key, setKey] = useState('')
  const [models, setModels] = useState([])
  const [model, setModel] = useState('')
  const [validKey, setValidKey] = useState(null)
  const check = async () => {
    setBusy(true); setMessage('')
    try {
      const { nanoStatus } = await import('../lib/coach-phone-ai.js')
      setStatus(await nanoStatus())
    } catch { setStatus('unavailable') }
    finally { setBusy(false) }
  }
  const download = async () => {
    if (!permit) return
    setBusy(true)
    try {
      const { downloadNano } = await import('../lib/coach-phone-ai.js')
      setStatus(await downloadNano(true))
    } catch { setStatus('unavailable') }
    finally { setBusy(false); setPermit(false) }
  }
  const scan = async () => {
    if (key.trim().length < 16 || providerOfKey(key.trim())) { setMessage(t('Enter your separate local server key (at least 16 characters).')); return }
    setBusy(true);setMessage('');setModels([]);setValidKey(null);setModel('')
    try {
      const { phoneAdapter } = await import('../lib/coach-phone-ai.js')
      const r = await phoneAdapter.models(key.trim())
      const available = r.ok ? r.models.filter(x => typeof x === 'string' && x.length < 500 && !/[:\-]cloud($|[:\-])/i.test(x)) : []
      if (!available.length) { setMessage(t('Could not verify a local model. Check llama-server, its key and the loopback port.')); return }
      setValidKey(key.trim());setModels(available);setModel(available[0])
      setMessage(t('Local model listed. Generation requires llama-server to remain active on this phone.'))
    } catch { setMessage(t('Local server is unavailable. The offline planner remains available.')) }
    finally { setBusy(false) }
  }
  const save = async provider => {
    if (provider === NANO && status !== 'available') return
    if (provider === PHONE_SERVER && (!validKey || validKey !== key.trim() || !models.includes(model))) return
    setBusy(true);setMessage('')
    try {
      if (provider === PHONE_SERVER) {
        const { secureSet } = await import('../lib/coach-secrets.js')
        await secureSet(PHONE_KEY_ID, validKey)
      }
      await setCoachLocal({ mode: 'byok', provider, model: provider === NANO ? NANO_MODEL : model,
        baseUrl: provider === NANO ? null : PHONE_SERVER_BASE, compat: null })
      onDone()
    } catch { setMessage(t('Could not save the local AI configuration. No plan was modified.')) }
    finally { setBusy(false) }
  }
  const statuses = {
    unknown: t('Check whether this Android phone supports Gemini Nano.'),
    available: t('Gemini Nano is available on this device. No download or API key is needed.'),
    downloadable: t('This device supports Gemini Nano, but its shared model is not installed.'),
    downloading: t('Android is downloading the shared model. Check again once it finishes.'),
    busy: t('The local inference service is busy. Check again shortly.'),
    unavailable: t('Gemini Nano is not available on this device or Android AICore has not initialized. Use the offline planner or configure the separate local model runner below.')
  }
  return <>
    <Section title={t('Gemini Nano • on-device')} footer={t('Supported Android devices only. The AICore system service runs the model on the phone, without a Mac, cloud model or per-request charge. Context and device usage quotas apply. The model is shared with Android; no automatic model download.')}>
      <Row icon="sparkles" iconTint="var(--acc)" title={t('Model availability')} subtitle={busy ? t('Checking…') : statuses[status] || statuses.unavailable} />
      <div className="row" style={{ gap: 8, padding: '8px 12px', flexWrap: 'wrap' }}>
        <Button disabled={busy} onClick={check}>{t('Check Gemini Nano')}</Button>
        {status === 'available' && <Button variant="primary" disabled={busy} onClick={() => save(NANO)}>{t('Use Gemini Nano on this phone')}</Button>}
      </div>
      {status === 'downloadable' && <div style={{ margin: '0 12px 12px' }}>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <input type="checkbox" checked={permit} disabled={busy} onChange={e => setPermit(e.target.checked)} />
          <span className="small">{t('Allow Android to download the shared model now (may require large storage and internet data). No training information is sent.')}</span>
        </label>
        <Button disabled={busy || !permit} onClick={download}>{t('Download Android model')}</Button>
      </div>}
    </Section>
    <Section title={t('Alternative • llama.cpp on this phone')} footer={t('Optional separate local runtime for Android. Install or obtain the official Termux application and llama.cpp package yourself, then bring a compatible, licensed GGUF file. VITAL never installs extra applications or downloads a model automatically.')}>
      <div className="small" style={{ padding: '8px 12px', overflowWrap: 'anywhere' }}>
        <p>{t('In Termux, run')} <code>pkg install llama-cpp</code>. {t('Choose your own local model file, then start the runner on loopback. Start with a small model and an 8192-token context if memory allows; if the device is too slow or the runner stops, use the offline planner.')}</p>
        <code>llama-server -m ~/model.gguf -c 8192 -t 4 --host 127.0.0.1 --port 8080 --api-key YOUR_LOCAL_KEY</code>
        <p>{t('Replace YOUR_LOCAL_KEY with a private random password of at least 16 characters. Do not enter a cloud API key. Keep Termux open while the model runs; never bind to a public address.')}</p>
        <p>{t('VITAL sends the selected profile only to 127.0.0.1:8080 on this phone. The server cannot redirect the call elsewhere. You must trust the separate local runner.')}</p>
      </div>
      <div style={{ padding: '8px 12px' }}>
        <TextField type="password" value={key} autoCapitalize="none" autoCorrect="off" aria-label={t('Local llama.cpp key')} placeholder={t('Local llama.cpp key')} onChange={e => { setKey(e.target.value);setModels([]);setModel('');setValidKey(null) }} />
        <div className="row" style={{ gap: 8, paddingTop: 8, flexWrap: 'wrap' }}>
          <Button disabled={busy || !key.trim()} onClick={scan}>{t('Test local phone server')}</Button>
          {!!models.length && <Button variant="primary" disabled={busy} onClick={() => save(PHONE_SERVER)}>{t('Use local phone model')}</Button>}
        </div>
        {!!models.length && <select aria-label={t('Local phone model')} className="input" style={{ width: '100%', marginTop: 8 }} value={model} onChange={e => setModel(e.target.value)}>
          {models.map(m => <option key={m} value={m}>{m}</option>)}
        </select>}
        <div className="muted small" role="status">{message}</div>
      </div>
    </Section>
    <p className="sect-f">{t('No paid service required. Both options use the existing consent, safety validator and editable review before a plan changes. The offline rules-based plan builder always works without a language model.')}</p>
  </>
}
