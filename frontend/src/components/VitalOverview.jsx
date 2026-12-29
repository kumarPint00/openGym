import Icon from './Icon.jsx'
import './VitalOverview.css'

/** Read-only week overview: shares the existing plan tally rather than introducing a second counter. */
export default function VitalOverview({ title, date, weekLabel, workoutsLabel, done, planned, planLabel, onPlan, settingsLabel, onSettings, trouble, decoration, mainAction, sessionContent }) {
  const completed = Number.isFinite(done) ? Math.max(0, Math.trunc(done)) : 0
  const target = Number.isFinite(planned) ? Math.max(0, Math.trunc(planned)) : 0
  return <section className="vital-overview" aria-labelledby="vital-home-title">
    {decoration}
    <div className="vital-overview-top">
      <span className="vital-wordmark" dir="ltr">VITAL<span aria-hidden="true" /></span>
      <button type="button" className="iconbtn vital-settings" data-tour="settings-gear" onClick={onSettings} aria-label={settingsLabel}>
        <Icon name="gear" />{trouble && <span className="tab-dot" aria-hidden="true" />}
      </button>
    </div>
    <div className="vital-focus-panel">
      <div className="vital-overview-heading">
      <p>{date}</p>
      <h1 id="vital-home-title">{title}</h1>
    </div>
    {mainAction && <div className="vital-overview-primary">{mainAction}</div>}
      {sessionContent && <div className="vital-overview-sessions">{sessionContent}</div>}
    </div>
    <div className="vital-overview-week">
      <div>
        <p className="vital-week-label">{weekLabel} · {workoutsLabel}</p>
        <div className="vital-week-number">{completed}{target > 0 && <span> / {target}</span>}</div>
        {target > 0 && <progress className="vital-week-progress" aria-label={`${weekLabel}: ${workoutsLabel}`} value={Math.min(completed, target)} max={target} />}
      </div>
      <button type="button" className="vital-plan-action" onClick={onPlan}><Icon name="calendar" /><span>{planLabel}</span></button>
    </div>
  </section>
}
