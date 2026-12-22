// Explicit no-Mac AI paths. Gemini Nano uses the Android AICore system service; the
// optional llama.cpp path calls only a user-run authenticated server on this phone's loopback.
// No cloud-provider credential is ever read by either adapter. No automatic model downloads.
import { nativeFetch } from './capacitor-fetch.js'
import compatible from '../../../api/coach/core/adapters/compatible.js'
import { providerOfKey, isOllamaCloudModel } from '../../../api/coach/core/providers.js'

import { NANO, NANO_MODEL, PHONE_SERVER, PHONE_SERVER_BASE, PHONE_KEY_ID, phoneProvider, phoneProviderName } from './coach-phone-provider.js'
export { NANO, NANO_MODEL, PHONE_SERVER, PHONE_SERVER_BASE, PHONE_KEY_ID, phoneProvider, phoneProviderName }
const PROBE_TIMEOUT = 20000
let seq = 0

async function plugin() {
  const { Capacitor, registerPlugin } = await import('@capacitor/core')
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android'
      || !Capacitor.isPluginAvailable('VitalNano')) return null
  // Wrap the Capacitor proxy so it isn't mistaken for an asynchronous thenable.
  return { native: registerPlugin('VitalNano') }
}

const deadline = (promise, ms, timeout) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => resolve(timeout), ms)
  promise.then(value => { clearTimeout(timer); resolve(value) },
    error => { clearTimeout(timer); reject(error) })
})

export async function nanoStatus() {
  try {
    const p = await plugin()
    if (!p) return 'unavailable'
    const result = await deadline(p.native.status(), PROBE_TIMEOUT, null)
    return ['available','downloadable','downloading','busy'].includes(result?.status)
      ? result.status : 'unavailable'
  } catch { return 'unavailable' }
}
export async function downloadNano(confirmed) {
  if (confirmed !== true) return 'unavailable'
  try {
    const p = await plugin()
    if (!p) return 'unavailable'
    const result = await deadline(p.native.download({ confirmed: true }), PROBE_TIMEOUT, null)
    return ['available','downloadable','downloading','busy'].includes(result?.status)
      ? result.status : 'unavailable'
  } catch { return 'unavailable' }
}

export async function nanoInvoke({ prompt, system, maxTokens, signal, timeoutMs } = {}) {
  const requestId = Date.now().toString(36) + '-' + (++seq)
  const p = await plugin().catch(() => null)
  if (!p) return { code: 1, spawnError: true, stderr: 'Gemini Nano is not available on this Android device' }
  if (signal?.aborted) return { code: 1, stderr: 'Request cancelled' }
  const input = String(system || '') + '\n\n---\n\n' + String(prompt || '')
  if (input.length > 24000) return { code: 1, stderr: 'On-device context limit: shorten the request or use the offline planner' }
  let abortListener
  const cancel = () => p.native.cancel({ requestId }).catch(() => {})
  try {
    // The native code repeats these bounds and measures exact input tokens against the
    // currently installed model. No truncation of prior safety constraints.
    const request = p.native.generate({ requestId, prompt: input, maxTokens: Math.max(64, Math.min(1600, Number(maxTokens) || 1024)) })
    const abort = new Promise(resolve => {
      abortListener = () => { cancel(); resolve({ status: 'cancelled' }) }
      signal?.addEventListener('abort', abortListener, { once: true })
      if (signal?.aborted) abortListener()
    })
    const result = await deadline(Promise.race([request, abort]), Math.min(timeoutMs || 180000, 180000), { status: 'timeout' })
    if (result?.status === 'timeout') { cancel(); return { code: 1, timedOut: true } }
    if (result?.status === 'ok' && typeof result.text === 'string' && result.text.trim()) return { code: 0, text: result.text }
    const detail = {
      context: 'On-device context limit: shorten the request or use the offline planner',
      cancelled: 'Request cancelled', busy: 'The on-device AI is already running',
      empty: 'The on-device AI returned no text'
    }[result?.status] || 'Gemini Nano is unavailable. Check the on-device AI settings.'
    return { code: 1, stderr: detail }
  } catch {
    return { code: 1, stderr: 'Gemini Nano is unavailable. Check the on-device AI settings.' }
  } finally {
    if (abortListener) signal?.removeEventListener('abort', abortListener)
  }
}
export const nanoAdapter = { spawns: false, invoke: nanoInvoke }

// Never use a value from synced state, UI endpoint fields, HTTP redirects, or a saved cloud key.
// A password explicitly entered for this phone's llama-server is separate from all other keys.
export const phoneServerCfg = () => ({ provider: 'compatible', providerOptions: { compatible: { baseUrl: PHONE_SERVER_BASE } } })
export const phoneLocalFetch = (url, init) => {
  let parsed
  try { parsed = new URL(url) } catch { return Promise.reject(new Error('Invalid local address')) }
  if (parsed.origin !== 'http://127.0.0.1:8080' || parsed.username || parsed.password || parsed.search || parsed.hash
      || !['/v1/models','/v1/chat/completions'].includes(parsed.pathname)) return Promise.reject(new Error('Phone server address refused'))
  return nativeFetch(url, { ...init, redirect: 'error' })
}
export const phoneAdapter = {
  spawns: false,
  invoke(opts = {}) {
    if (!opts.env?.OPENAI_COMPAT_API_KEY || providerOfKey(opts.env.OPENAI_COMPAT_API_KEY)) return Promise.resolve({ code: 1, stderr: '401: Configure your separate local llama.cpp key first' })
    if (!opts.model || isOllamaCloudModel(opts.model) || String(opts.system || '').length + String(opts.prompt || '').length > 24000) {
      return Promise.resolve({ code: 1, stderr: 'Choose a local model and keep the request within the on-device context limits' })
    }
    return compatible.invoke({ ...opts, maxTokens: Math.min(Number(opts.maxTokens) || 1024, 1600), cfg: phoneServerCfg(), fetch: phoneLocalFetch })
  },
  models(key) {
    if (!key || providerOfKey(key)) return Promise.resolve({ ok: false, error: 'A local server key is required', models: [] })
    return compatible.models(phoneServerCfg(), { OPENAI_COMPAT_API_KEY: key }, { fetch: phoneLocalFetch, timeoutMs: PROBE_TIMEOUT })
  },
}
