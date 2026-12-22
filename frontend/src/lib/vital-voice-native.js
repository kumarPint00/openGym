// No Web Speech fallback: browser/remote recognizers do not guarantee on-device audio processing.
import { isAndroid } from './mobile.js'

async function plugin() {
  if (!await isAndroid()) return null
  const { registerPlugin } = await import('@capacitor/core')
  return registerPlugin('VitalSetSpeech')
}
export async function voiceCapability() {
  try { return !!(await (await plugin())?.available())?.available } catch { return false }
}
export async function voiceRecognize(cancelled = () => false) {
  const p = await plugin()
  if (!p || !(await p.available()).available) throw Error('unsupported')
  if (cancelled()) throw Error('cancelled')
  const allowed = await p.askMicrophone()
  if (cancelled()) throw Error('cancelled')
  if (!allowed.granted) throw Error('permission')
  const result = await p.listen()
  return Array.isArray(result.alternatives) ? result.alternatives : []
}
export async function cancelVoice() {
  try { await (await plugin())?.cancel() } catch { /* already closed */ }
}
