// Private, offline set-entry keypad. No inference, network, or persistence until explicit save.
// Existing row steppers, system keyboard, unusual set types and hardware shortcuts stay available.
import { useId, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { useCircuit } from '../store/useCircuit.js'
import { t, useLang } from '../lib/i18n.js'
import { cleanNum } from '../lib/format.ts'
import { localiseNumber, decimalSeparator, canonicalNumber } from '../lib/number-input.js'
import { quickLogTarget, sameQuickLogTarget, quickDraftKey, quickDraftValue } from '../lib/vital-quick-log.js'
import { Button } from './ui.jsx'
import Icon from './Icon.jsx'

export function openQuickLog({ idx, i, exercise, setName, previous, fields, apply, log, initial = 0 }) {
  const target = quickLogTarget(useStore.getState().S, idx, i)
  const ui = useUI.getState()
  if (!target || ui.work || ui.countIn || useCircuit.getState().run) return false
  // Read from the exact fresh row in its display unit, not a stale render.
  const descriptors = fields.map(f => ({ ...f, value: f.get ? f.get(target.row) : target.row[f.f] }))
  let consumed = false
  ui.openSheet(close => <VitalQuickLog close={close} exercise={exercise} setName={setName}
    previous={previous} fields={descriptors} initial={initial}
    commit={(changes, finish) => {
      const now = useUI.getState()
      if (consumed || now.work || now.countIn || useCircuit.getState().run || !sameQuickLogTarget(target, useStore.getState().S)) return false
      consumed = true
      // The existing row code does its usual unit handling, warm-up reramp and weight cascade.
      if (changes.length) apply(changes)
      // Close *before* asking the existing typo-check/completion flow to open its own sheet.
      close()
      if (finish) log()
      return true
    }} />)
  return true
}

export default function VitalQuickLog({ exercise, setName, previous, fields, initial, close, commit }) {
  useLang()
  const uid = useId()
  const [drafts, setDrafts] = useState(() => fields.map(f => {
    const val = f.view && f.value != null ? f.view(f.value) : f.value
    return val == null ? (f.nullable ? '' : '0') : String(cleanNum(val))
  }))
  const [selected, setSelected] = useState(Math.min(initial || 0, fields.length - 1))
  const [replace, setReplace] = useState(true)
  const [stale, setStale] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const original = useRef(drafts.slice())
  const refs = useRef([])
  const field = fields[selected]
  const select = index => {
    setSelected(index); setReplace(true); setInvalid(false)
    refs.current[index]?.focus?.({ preventScroll: true })
  }
  const key = k => {
    setDrafts(old => old.map((text, i) => i === selected ? quickDraftKey(text, k, { decimal: field.decimal, replace }) : text))
    setReplace(false); setInvalid(false)
  }
  const finish = shouldLog => {
    if (stale) return
    const values = drafts.map((text, i) => quickDraftValue(text, fields[i]))
    const missing = values.findIndex(v => v === undefined)
    if (missing >= 0) { select(missing); setInvalid(true); return }
    const changed = values.flatMap((v, i) => {
      const f = fields[i]
      // Do not turn an unchanged planned weight into a manual one, or lose conversion precision.
      if (v === quickDraftValue(original.current[i], f)) return []
      return [{ field: f.f, value: f.store && v != null ? f.store(v) : v }]
    })
    if (!commit(changed, shouldLog)) setStale(true)
  }
  const next = () => {
    if (quickDraftValue(drafts[selected], field) === undefined) { setInvalid(true); return }
    if (selected + 1 < fields.length) select(selected + 1)
    else finish(false)
  }
  const onKeyDown = ev => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing || stale) return
    if (ev.key === 'Enter' && ev.target?.closest?.('[data-quick-value]')) { ev.preventDefault(); next(); return }
    if (ev.key === 'Backspace' || ev.key === 'Delete' || ev.key === '.' || ev.key === ',' || ev.key === '٫') {
      ev.preventDefault(); key(ev.key === '٫' ? '.' : ev.key); return
    }
    if (ev.key.length === 1 && /^[0-9]$/.test(canonicalNumber(ev.key))) { ev.preventDefault(); key(canonicalNumber(ev.key)) }
  }
  return <div className="vital-pad" data-quick-log data-nodrag onKeyDown={onKeyDown}>
    <div className="vital-pad-head"><h3>{t('Log set')} · {setName}</h3>
      <button type="button" className="iconbtn" aria-label={t('Cancel')} onClick={close}><Icon name="xmark"/></button></div>
    <p className="vital-pad-exercise">{exercise}</p>
    {previous && <p className="vital-pad-last">{t('Last time')}: <bdi>{previous}</bdi></p>}
    <div className="vital-pad-fields" role="group" aria-label={setName}>
      {fields.map((f, i) => <button key={f.f} ref={el => { refs.current[i] = el }} type="button" data-quick-value={f.f}
        className={'vital-pad-field' + (i === selected ? ' active' : '')} aria-pressed={i === selected} aria-describedby={i === selected && invalid ? uid : undefined} onClick={() => select(i)}>
        <span>{f.label}</span><bdi>{localiseNumber(drafts[i]) || '–'}</bdi></button>)}
    </div>
    {invalid && <p id={uid} className="vital-pad-error" role="alert">{t('Enter a valid number.')}</p>}
    {stale ? <p className="vital-pad-error" role="alert">{t('Workout changed. Reopen this set to continue.')}</p> : <>
      <div className="vital-pad-keys" aria-label={t('Log set')}>
        {['1','2','3','4','5','6','7','8','9',field.decimal ? '.' : 'Delete','0','Backspace'].map(k => <button type="button" key={k}
          data-quick-key={k} aria-label={k === 'Backspace' ? t('Delete') : k === 'Delete' ? t('Clear') : k === '.' ? decimalSeparator() : k}
          onClick={() => key(k)}>{k === 'Backspace' ? '⌫' : k === 'Delete' ? t('Clear') : k === '.' ? decimalSeparator() : k}</button>)}
      </div>
      <div className="vital-pad-actions">
        <Button variant="tinted" onClick={next}>{selected + 1 < fields.length ? t('Next') : t('Done')}</Button>
        <Button variant="primary" icon="check" onClick={() => finish(true)}>{t('Log set')}</Button>
      </div>
    </>}
    <Button variant="ghost" onClick={close}>{t(stale ? 'Close' : 'Cancel')}</Button>
  </div>
}
