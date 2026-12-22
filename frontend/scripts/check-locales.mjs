#!/usr/bin/env node
// Guards what every locale in src/locales/ has to get right about a string it translates:
// the key is there, it is not blank, and it keeps the {n} placeholders of the English original.
// English is the source language and has no locale file, so a key that exists in only
// some locales falls back to English silently, mid-sentence, with nothing failing
// anywhere. This catches that at review time instead of in the app.
//
//   node scripts/check-locales.mjs
//
// The reference is the union of all locales, not one blessed file: a key added to a
// single locale then flags the other ten instead of passing unnoticed.

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const localesDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'locales')
const files = readdirSync(localesDir).filter(f => f.endsWith('.js')).sort()

// This task's new API-error copy is intentionally Italian-only. Other locales and English
// use the source string as the fallback; keep these keys out of the global parity union while
// checking that only the Italian pack contains them.
const italianOnlyKeys = [
  'Some required information is missing.',
  'Could not find that passkey.',
  'This instance is configured with a single shared account. Ask your admin to enable per-profile sign-in.',
  'The server is running out of disk space.',
  'Too many uploads. Try again later.',
  'Too many attempts. Try again later.',
  'The passkey could not be verified. Check that you’re using the right passkey, then try again.',
  'Your training data on the server could not be read. Contact the instance admin.'
]

// VITAL-only labels are translated for selected packs; other packs
// intentionally use English. All existing app keys retain full parity.
const vitalFallbacks = [
  // VITAL 20075 offline workout analysis.
  { languages:['hi'], keys:["Workout analysis", "This workout is no longer available.", "Offline · Rule-based review", "No AI request, subscription or plan change.", "Session highlights", "Nice work logging this session. The review counts only completed non-warm-up sets.", "No completed work sets were recorded. The review cannot assess training output from this log.", "Comparable session", "Most recent earlier workout with the same completed exercise mix", "More volume alone does not prove a better workout or recovery.", "No earlier workout with the same completed exercise mix. This session is a baseline, not a performance comparison.", "Complete and log work sets before comparing sessions.", "Next logging tip", "Check off completed sets and record reps or time next session.", "Record the workout duration next time for a useful time comparison.", "Use planned reps and record effort where available to review progression next time.", "Keep the same exercise targets and log effort consistently. Review changes before adjusting your plan."] },
  // 20075 visual workout exercise selection.
  { languages:['hi'], keys:["Select exercises, then add them together.", "Single exercise", "Recently performed", "No completed exercises yet.", "Selected exercises", "Selection changed. Review the exercises again.", "Workout changed. Open the exercise picker again.", "Could not add exercises. Try again.", "Added {0} to this workout"] },
  { languages: ['hi'], keys: ["Enter a valid number.", "Workout changed. Reopen this set to continue."] },
  // 20074 native voice and lock-screen troubleshooting copy.
  { languages:['hi'], keys:[
    "Offline spoken review is unavailable. Read the values on screen and confirm manually. The microphone will not reopen automatically.",
    "Microphone permission granted.",
    "Microphone permission is blocked. Use Android app settings to allow it.",
    "Microphone permission will be requested only when you start listening.",
    "Review these values. After the offline voice review succeeds, the microphone will open once more; say confirm or cancel.",
    "Android shows an ongoing workout notification. While a rest runs, it shows the rest’s own buttons.",
    "Precise rest alerts",
    "Exact alarms help rest alerts arrive on time when the screen is off. VITAL also uses its countdown service; Android and phone-maker restrictions can still affect delivery.",
    "Android background restriction",
    "If restricted, the countdown may be stopped in the background. Review the app battery settings if alerts are missed.",
  ] },
  // Private on-device AI setup, Hindi and explicit English fallback.
  { languages:['hi'], keys:["AI on this phone (no Mac)", "Use Gemini Nano or a separately installed local llama.cpp runtime. No subscription.", "local on this phone", "Local AI on this phone", "runs on this phone. No training information goes to a remote model, and there is no per-request charge.", "On-device AI only runs when you ask. Automatic reviews are paused to avoid background inference and battery drain.", "Manual only", "Enter your separate local server key (at least 16 characters).", "Could not verify a local model. Check llama-server, its key and the loopback port.", "Local model listed. Generation requires llama-server to remain active on this phone.", "Local server is unavailable. The offline planner remains available.", "Could not save the local AI configuration. No plan was modified.", "Check whether this Android phone supports Gemini Nano.", "Gemini Nano is available on this device. No download or API key is needed.", "This device supports Gemini Nano, but its shared model is not installed.", "Android is downloading the shared model. Check again once it finishes.", "The local inference service is busy. Check again shortly.", "Gemini Nano is not available on this device or Android AICore has not initialized. Use the offline planner or configure the separate local model runner below.", "Gemini Nano • on-device", "Supported Android devices only. The AICore system service runs the model on the phone, without a Mac, cloud model or per-request charge. Context and device usage quotas apply. The model is shared with Android; no automatic model download.", "Model availability", "Check Gemini Nano", "Use Gemini Nano on this phone", "Allow Android to download the shared model now (may require large storage and internet data). No training information is sent.", "Download Android model", "Alternative • llama.cpp on this phone", "Optional separate local runtime for Android. Install or obtain the official Termux application and llama.cpp package yourself, then bring a compatible, licensed GGUF file. VITAL never installs extra applications or downloads a model automatically.", "In Termux, run", "Choose your own local model file, then start the runner on loopback. Start with a small model and an 8192-token context if memory allows; if the device is too slow or the runner stops, use the offline planner.", "Replace YOUR_LOCAL_KEY with a private random password of at least 16 characters. Do not enter a cloud API key. Keep Termux open while the model runs; never bind to a public address.", "VITAL sends the selected profile only to 127.0.0.1:8080 on this phone. The server cannot redirect the call elsewhere. You must trust the separate local runner.", "Local llama.cpp key", "Test local phone server", "Use local phone model", "Local phone model", "No paid service required. Both options use the existing consent, safety validator and editable review before a plan changes. The offline rules-based plan builder always works without a language model."] },
  { languages:['hi'], keys:['Export training + wellness', 'Export training + wellness + media (ZIP)', 'Restore training + wellness', 'Private training sync', 'Private coaching'] },
  { languages:['ru','uk','pl'], keys:['Backup imported, but {0} media files could not be restored.', '{0} programmes found', '{0}-week streak'] },
  // New VITAL training-review UI has Hindi translations and explicit English fallback.
  { languages:['hi'], keys:['Effort gate','Minimum effort reserve','Off — use rep targets','RIR {0}+ / RPE {1} or less','Weekly training review','Muscle pump','Joint discomfort','Save training feedback','Review an exercise','Apply a one-week volume reduction?','Apply reviewed sessions','Preview and confirm reduction','Plateau and deload review','Volume review applied'] },
  // Samsung Health/Fit3 user-facing copy is Hindi-translated; all other packs use explicit
  // English fallbacks pending review by fluent translators. Garmin Connect is a brand label.
  { languages:['hi'], keys:[
    "Galaxy Fit3 / Samsung Health",
    "Fit3 syncs through Galaxy Wearable and Samsung Health, not a VITAL watch app. VITAL reads the records Samsung Health actually shares with Android Health Connect. Samsung Health may include phone or other device data.",
    "Pair your Fit3 in Galaxy Wearable, then open Samsung Health and sync the band.",
    "In Samsung Health > Settings > Health Connect, allow it to write the data you want.",
    "Select exactly what VITAL can read below, then allow the system permissions. Open Samsung Health again if records have not appeared.",
    "Read-only access",
    "Sleep and stages",
    "Exercise duration",
    "Exercise calories",
    "Exercise distance",
    "Food calories and macronutrients",
    "Allowed · read completed",
    "Not permitted",
    "Could not read",
    "Update selected access",
    "Connect Samsung Health",
    "Refresh now",
    "Disconnect and clear local data",
    "Manage Android Health Connect permissions",
    "Last read attempt",
    "days with records",
    "Recorded sleep (including naps)",
    "From Samsung Health via Health Connect, read-only, on this phone only.",
    "Samsung Health only",
    "Health app totals",
    "Device data source",
    "Source: Samsung Health via Health Connect. Exact wearable unspecified. No real-time data, diagnoses or estimated daily calorie burn.",
    "View recorded trends",
    "Manage Samsung Health",
    "Calories and macronutrients from health apps",
    "Recorded carbohydrates",
    "Recorded fat",
    "Average heart rate",
    "Lowest recorded heart rate",
    "Highest recorded heart rate",
    "Light sleep",
    "Deep sleep",
    "REM sleep",
    "Awake during session",
    "Recorded exercise",
    "Recorded exercise energy",
    "Recorded exercise distance",
    "Logged food energy",
    "Carbohydrates",
    "Stale — refresh",
    "Some selected metrics are unavailable or permission was denied.",
    "Manage access",
    "Samsung Health trend period",
    "Disconnected and local Samsung Health cache cleared.",
    "Permission selection saved. Check the latest data below.",
    "No selected permissions granted or connection unavailable.",
    "Read completed. Check per-category status and latest records.",
    "Install or update Health Connect before connecting.",
    "No available records. Confirm both apps have permission and sync Samsung Health. Missing is not zero.",
    "See recorded activity, heart rate, sleep stages and nutrition here after connecting Samsung Health.",
    "Only on-device, foreground reads of the last 30 days. Never uploaded, backed up or added to workout and food logs. Food data is logged in Samsung Health, not measured by Fit3. All-day calories and live band sensors are not available through this connection.",
    "For workout heart-rate enrichment and external session import, use their separate Health Connect switches above. Disconnecting this view does not turn those switches off.",
    "Garmin Connect",
  ] },
]
const vitalOptionalKeys = new Set(vitalFallbacks.flatMap(group => group.keys))

if (!files.length) {
  console.error(`No locale files found in ${localesDir}`)
  process.exit(1)
}

const locales = new Map()
for (const file of files) {
  const { default: dict } = await import(pathToFileURL(join(localesDir, file)).href)
  if (!dict || typeof dict !== 'object') {
    console.error(`${file}: no default-exported object`)
    process.exit(1)
  }
  locales.set(file.replace(/\.js$/, ''), dict)
}

// How many locales carry each key — 1 means the key was added to a single file only,
// which is the usual shape of the bug and worth naming separately from plain gaps.
const seen = new Map()
for (const dict of locales.values()) for (const k of Object.keys(dict)) if (!italianOnlyKeys.includes(k) && !vitalOptionalKeys.has(k)) seen.set(k, (seen.get(k) || 0) + 1)
const union = [...seen.keys()]

// t('…{0}…', x) substitutes by index, so a translation that loses a {0} drops the number out of
// the sentence and one that invents a {1} prints the braces at the reader. The KEY is the English
// original — English ships no pack — so the key is the reference. By multiset, not in order: a
// translation is free to move the placeholders around the sentence, never to change the set.
const marks = s => [...String(s).matchAll(/\{\d+\}/g)].map(m => m[0]).sort().join(' ')

// A key written twice in one pack is legal JavaScript, and the second copy quietly wins, so the
// first one is dead text that a translator will happily fix in vain. Read from the source, since
// the imported object has already thrown the evidence away.
const topLevelKeys = src => {
  const keys = []
  let depth = 0, line = 1
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (c === '\n') line++
    else if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i + 1] !== '\n') i++ }
    else if (c === '/' && src[i + 1] === '*') { const end = src.indexOf('*/', i + 2); line += src.slice(i, end).split('\n').length - 1; i = end + 1 }
    else if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1
      const literal = src.slice(i, j + 1)
      if (depth === 1 && /^\s*:/.test(src.slice(j + 1, j + 40))) keys.push([Function(`return ${literal}`)(), line])
      line += literal.split('\n').length - 1
      i = j
    }
  }
  return keys
}
const duplicates = []
for (const file of files) {
  const lines = new Map()
  for (const [k, n] of topLevelKeys(readFileSync(join(localesDir, file), 'utf8'))) lines.set(k, [...(lines.get(k) || []), n])
  for (const [k, ns] of lines) if (ns.length > 1) duplicates.push(`${file}: ${JSON.stringify(k)} on lines ${ns.join(', ')}`)
}

let failed = false
if (duplicates.length) {
  failed = true
  for (const d of duplicates) console.error(`duplicate key, ${d}`)
}
if (locales.has('it')) {
  for (const key of italianOnlyKeys) {
    if (!locales.get('it')?.[key]) {
      failed = true
      console.error(`it.js: missing Italian-only API error: ${JSON.stringify(key)}`)
    }
    for (const [lang, dict] of locales) {
      if (lang !== 'it' && Object.hasOwn(dict, key)) {
        failed = true
        console.error(`${lang}.js: Italian-only API error must fall back to English: ${JSON.stringify(key)}`)
      }
    }
  }
}
for (const { languages, keys } of vitalFallbacks) for (const lang of languages) {
  if (!locales.has(lang)) continue
  for (const k of keys) if (!Object.hasOwn(locales.get(lang),k)) {
    failed = true
    console.error(`${lang}.js: missing VITAL product label: ${JSON.stringify(k)}`)
  }
}
for (const [lang, dict] of locales) {
  const keys = new Set(Object.keys(dict))
  const missing = union.filter(k => !keys.has(k))
  const orphans = union.filter(k => keys.has(k) && seen.get(k) === 1)
  // A blank value is worse than no translation: the English fallback only runs for a key that
  // is ABSENT, so an empty string reaches the screen as an empty screen.
  // A plural entry (tn()) answers with the forms of a language that needs more than two —
  // { one, few, many } for Russian — instead of one string. Every form is held to the same
  // rules a plain string is: present, not blank, same placeholders as the English key.
  const formsOf = v => (v && typeof v === 'object' && !Array.isArray(v) ? Object.values(v) : null)
  const blank = Object.entries(dict).filter(([, v]) => {
    const forms = formsOf(v)
    if (forms) return !forms.length || forms.some(f => typeof f !== 'string' || !f.trim())
    return typeof v !== 'string' || !v.trim()
  }).map(([k]) => k)
  const mangled = Object.entries(dict).flatMap(([k, v]) => {
    const forms = formsOf(v)
    if (forms) return forms.filter(f => typeof f === 'string' && marks(f) !== marks(k)).map(f => [k, f])
    return typeof v === 'string' && marks(v) !== marks(k) ? [[k, v]] : []
  })
  if (missing.length || orphans.length || blank.length || mangled.length) {
    failed = true
    console.error(`\n${lang}.js: ${keys.size}/${union.length} keys`)
    for (const k of missing) console.error(`  missing:   ${JSON.stringify(k)}`)
    for (const k of orphans) console.error(`  only here: ${JSON.stringify(k)}`)
    for (const k of blank) console.error(`  blank:     ${JSON.stringify(k)}`)
    for (const [k, v] of mangled)
      console.error(`  placeholders: ${JSON.stringify(k)} has [${marks(k) || '—'}], ${JSON.stringify(v)} has [${marks(v) || '—'}]`)
  }
}

if (failed) {
  console.error('\nEvery locale must carry the same keys, each translated to something, with the source string\'s {n} placeholders.')
  process.exit(1)
}

console.log(`${locales.size} locales, ${union.length} keys each — in sync.`)
