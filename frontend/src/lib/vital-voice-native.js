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
// Read-only probe: do not ask for microphone while showing settings or readiness.
export async function voiceMicrophoneStatus() {
  try {
    const p = await plugin()
    if (!p || !(await p.available()).available) return 'unknown'
    const status=(await p.microphoneStatus())?.status
    return ['granted','denied','prompt'].includes(status)?status:'unknown'
  } catch { return 'unknown' }
}
export const VOICE_LANGUAGES = ['en-US','en-IN','hi-IN']
export async function voiceLanguageStatus(language) {
  if (!VOICE_LANGUAGES.includes(language)) return 'unsupported'
  try {
    const p = await plugin()
    if (!p || !(await p.available()).available) return 'unsupported'
    const status=(await p.languageStatus({language}))?.status
    return ['installed','not-installed','unsupported','unknown'].includes(status)?status:'unknown'
  } catch { return 'unknown' }
}
export async function voiceRecognize(cancelled = () => false, language='en-US') {
  if (!VOICE_LANGUAGES.includes(language)) throw Error('unsupported')
  const p = await plugin()
  if (!p || !(await p.available()).available) throw Error('unsupported')
  if (cancelled()) throw Error('cancelled')
  const allowed = await p.askMicrophone()
  if (cancelled()) throw Error('cancelled')
  if (!allowed.granted) throw Error('permission')
  const result = await p.listen({language})
  if (cancelled()) throw Error('cancelled')
  return Array.isArray(result.alternatives) ? result.alternatives : []
}
export async function cancelVoice() {
  try { await (await plugin())?.cancel() } catch { /* already closed */ }
}

// Never use browser TTS or a network voice for the confirmed numbers.
export async function speakVoiceReview(text,language='en-US') {
  if (!VOICE_LANGUAGES.includes(language)||typeof text!=='string'||!text||text.length>360) return false
  try { return (await (await plugin())?.speakReview({text,language}))?.spoken===true } catch { return false }
}
