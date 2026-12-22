import { useRef } from 'react'
import { t } from '../lib/i18n.js'
import BodyMap from './BodyMap.jsx'
import Icon from './Icon.jsx'
import './vital-finish-celebration.css'

/** One finite, manually controlled celebration carousel: swipes, arrows, dots and keyboard all
 * choose the same card. Nothing autoplays or shares, and vertical scroll remains available. */
export default function VitalFinishCelebration({ cards, index, onIndex, body }) {
  const touch = useRef(null)
  const total = cards.length
  const active = Math.max(0, Math.min(total - 1, index))
  const card = cards[active]
  const move = by => onIndex(Math.max(0, Math.min(total - 1, active + by)))
  const rtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl'
  const onKey = e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move((e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1)) }
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); onIndex(e.key === 'Home' ? 0 : total - 1) }
  }
  const onDown = e => { if (e.isPrimary !== false && (e.pointerType !== 'mouse' || e.button === 0)) touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY } }
  const onUp = e => {
    const start = touch.current; touch.current = null
    if (!start || start.id !== e.pointerId) return
    const dx = e.clientX - start.x, dy = e.clientY - start.y
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.4) move((dx < 0 ? 1 : -1) * (rtl ? -1 : 1))
  }
  if (!card) return null
  return <section className="vital-celebration" aria-label={t('Workout achievements')} aria-roledescription={t('Carousel')}>
    <div className={'vital-celebration-card vital-celebration-' + card.id} data-celebration-card={card.id} role="group" aria-roledescription={t('Slide')} aria-label={t('{0} of {1}', active + 1, total)} tabIndex={0}
      onKeyDown={onKey} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { touch.current = null }}>
      <div className="vital-celebration-glyph" aria-hidden="true"><Icon name={card.icon} /></div>
      <div className="vital-celebration-kicker">{card.title}</div>
      {card.value && <p className="vital-celebration-value">{card.value}</p>}
      {card.detail && <p className="vital-celebration-detail">{card.detail}</p>}
      {card.stats && <div className="tiles fin vital-celebration-tiles" style={{ textAlign: 'start' }}>{card.stats.map(s => <div className="tile" key={s.id}><div className="l">{s.label}</div><div className="v v-sm">{s.value}</div></div>)}</div>}
      {card.id === 'muscles' && <BodyMap load={card.load} body={body} hits={card.worked} className="vital-celebration-map" />}
      {card.names?.length > 0 && <div className="vital-celebration-names">{card.names.slice(0, 6).map((name, i) => <span key={i}>{name}</span>)}</div>}
      {card.names?.length > 6 && <p className="small dim">{t('+{0} more', card.names.length - 6)}</p>}
      {card.note && <p className="vital-celebration-note">{card.note}</p>}
    </div>
    <span className="vital-celebration-sr" aria-live="polite">{t('{0} of {1}', active + 1, total)}: {card.title}</span>
    {total > 1 && <div className="vital-celebration-nav" aria-label={t('Workout achievements')}>
      <button type="button" className="vital-celebration-arrow" disabled={active === 0} onClick={() => move(-1)} aria-label={t('Previous')}><Icon name={rtl ? 'chevronRight' : 'chevronLeft'} /></button>
      <div className="vital-celebration-dots">{cards.map((item, i) => <button key={item.id} type="button" className={i === active ? 'on' : ''} aria-label={item.title} aria-current={i === active ? 'true' : undefined} onClick={() => onIndex(i)}><span /></button>)}</div>
      <button type="button" className="vital-celebration-arrow" disabled={active === total - 1} onClick={() => move(1)} aria-label={t('Next')}><Icon name={rtl ? 'chevronLeft' : 'chevronRight'} /></button>
    </div>}
  </section>
}
