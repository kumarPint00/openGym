import { useState } from 'react'
import { Link } from 'react-router-dom'
import { fmtNum } from '../lib/format.ts'
import { t, exerciseNameFor } from '../lib/i18n.js'
import { EXIDX } from '../lib/exercises.ts'
import { FORMULA_NAMES } from '../lib/onerm.ts'
import { STANDARDS, LEVELS, LEVEL_NAME } from '../lib/strength-level.js'
import { publicOneRm, publicStrengthLevel } from '../lib/vital-analytics.js'
import { competitionRank, competitionMeta } from '../lib/competition-strength.js'
import '../components/VitalAnalytics.css'

const number = n => fmtNum(Math.round(n*100)/100)
const ratioNumber = n => new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(n)
const WeightField = ({label, value, set, max=10000}) => <label>{label}<input type="number" inputMode="decimal" min=".1" max={max} step=".1" value={value} onChange={e=>set(e.target.value)}/></label>
const UnitField = ({unit,setUnit})=><label>{t('Weight unit')}<select value={unit} onChange={e=>setUnit(e.target.value)}><option value="kg">kg</option><option value="lb">lb</option></select></label>
const RepsField = ({reps,setReps})=><label>{t('Completed reps')}<input type="number" inputMode="numeric" min="1" max="12" step="1" value={reps} onChange={e=>setReps(e.target.value)}/></label>

function MaxCalculator() {
  const [unit,setUnit] = useState('kg')
  const [weight,setWeight] = useState('')
  const [reps,setReps] = useState('5')
  const [formula,setFormula] = useState('epley')
  const result = publicOneRm(weight,reps,formula)
  return <section className="card">
    <div className="vital-calculator-form"><UnitField {...{unit,setUnit}} />
      <WeightField label={t('Load ({0})',unit)} value={weight} set={setWeight} />
      <RepsField {...{reps,setReps}} />
      <label>{t('Formula')}<select value={formula} onChange={e=>setFormula(e.target.value)}>{Object.entries(FORMULA_NAMES).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
    </div>
    <div aria-live="polite" className="vital-calculator-result">
      {result ? <><span>{t('Estimated one-rep max')}</span><strong>{number(result.mid)} {unit}</strong><p>{t('Formula range: {0}', number(result.low)+'–'+number(result.high)+' '+unit)}</p></>:<p>{t('Enter a positive load and 1–12 whole reps.')}</p>}
    </div>
    <p className="small dim">{t('Estimates assume a near-maximal completed set and do not guarantee you can lift this load. Do not attempt a maximum simply because a formula predicts it.')}</p>
  </section>
}

function StrengthCalculator() {
  const [unit,setUnit] = useState('kg')
  const [weight,setWeight] = useState('')
  const [reps,setReps] = useState('5')
  const [bodyweight,setBodyweight] = useState('')
  const [age,setAge] = useState('')
  const [sex,setSex] = useState('')
  const [lift,setLift] = useState('bench')
  const result = publicStrengthLevel({lift,weight,reps,bodyweight,sex,age})
  const perBell = STANDARDS[lift]?.perBell
  const rank = result && competitionRank({lift,weight,reps,bodyweight,sex,age,estimated:result.estimated,unit})
  return <section className="card">
    <div className="vital-calculator-form">
      <label>{t('Lift')}<select value={lift} onChange={e=>setLift(e.target.value)}>{Object.entries(STANDARDS).map(([key,standard])=><option value={key} key={key}>{exerciseNameFor(EXIDX[standard.ids[0]]) || key}</option>)}</select></label>
      <UnitField {...{unit,setUnit}}/>
      <WeightField label={perBell?t('Load per bell ({0})',unit):t('Load ({0})',unit)} value={weight} set={setWeight}/>
      <RepsField {...{reps,setReps}}/>
      <WeightField label={t('Body weight ({0})',unit)} value={bodyweight} set={setBodyweight} max={2000}/>
      <label>{t('Age (18–100)')}<input type="number" inputMode="numeric" min="18" max="100" step="1" value={age} onChange={e=>setAge(e.target.value)}/></label>
      <label>{t('Reference table')}<select value={sex} onChange={e=>setSex(e.target.value)}><option value="">{t('Choose a reference table')}</option><option value="female">{t('Women')}</option><option value="male">{t('Men')}</option></select></label>
    </div>
    <div aria-live="polite" className="vital-calculator-result">
      {result ? <><span>{t('Strength landmark')}</span><strong>{result.level?t(LEVEL_NAME[result.level]):t('Below beginner landmark')}</strong>
        <p>{t('Estimated 1RM: {0}',number(result.estimated)+' '+unit)} · {ratioNumber(result.ratio)}× {t('body weight')}</p>
        {result.next!==null && <p>{t('Next reference landmark: {0}',number(result.next)+' '+unit)}</p>}
        <table className="vital-analytics-table"><thead><tr><th scope="col">{t('Level')}</th><th scope="col">{t('Load / body weight')}</th></tr></thead><tbody>{LEVELS.map((l,i)=><tr key={l}><th scope="row">{t(LEVEL_NAME[l])}</th><td>{ratioNumber(result.thresholds[i])}×</td></tr>)}</tbody></table>
      </>:<p>{t('Enter positive load, 1–12 whole reps, body weight, age and a reference table.')}</p>}
    </div>
    <p className="small dim">{t('Uses Epley estimated 1RM and VITAL’s age-adjusted bodyweight thresholds. These are separate reference landmarks, not measured population rankings.')}</p>
    <section aria-label={t('Competition strength comparison')} className="vital-analytics">
      <h2>{t('Competition strength comparison')}</h2>
      {rank ? <>
        <p><strong>{number(rank.percentile)}%</strong> {t('midrank percentile in this historical competition cohort')}</p>
        <p>{t('{0} distinct recorded names; age {1}; body mass {2} kg.',rank.n,rank.ageBand.join('–'),rank.bodyBand.join('–'))}</p>
        <p>{t('{0} below, {1} tied, {2} above your estimated 1RM.',rank.less,rank.equal,rank.above)}</p>
        <table className="vital-analytics-table"><thead><tr><th scope="col">{t('Cohort percentile')}</th><th scope="col">{t('Recorded best')} ({unit})</th></tr></thead><tbody>{rank.landmarks.map(x=><tr key={x.q}><th scope="row">{Math.round(x.q*100)}%</th><td>{number(x.value)}</td></tr>)}</tbody></table>
      </> : <p>{t('Enter valid inputs for squat, bench press or deadlift. Other movements and sparse cohorts have no measured ranking.')}</p>}
      <p className="small dim">{t('Public-domain OpenPowerlifting raw, tested, full-power competition results from 2016 onwards. Best result per recorded name within each age/bodyweight band; only cohorts with at least 100 names. Aliases and name collisions are possible. A gym estimated 1RM is not a judged competition lift. This is not a general population percentile.')}</p>
      <p className="small dim">{competitionMeta.sourceFile} · {competitionMeta.cohorts} {t('cohorts')}</p>
      <a href="https://www.openpowerlifting.org" target="_blank" rel="noreferrer">{t('OpenPowerlifting source')}</a>
    </section>
  </section>
}

export default function VitalCalculators({ kind = '1rm' }) {
  const strength = kind === 'strength'
  return <main className="vital-standalone-tools">
    <header className="hdr"><div><h1>{strength?t('Strength level calculator'):t('1RM calculator')}</h1>
      <p className="sub">{t('Standalone estimates. Inputs stay in this view; they are not saved to your profile.')}</p></div></header>
    <nav aria-label={t('Calculators')} className="vital-you-period">
      <Link className={'btn '+(!strength?'primary':'ghost')} to="/calculators/1rm">{t('1RM calculator')}</Link>
      <Link className={'btn '+(strength?'primary':'ghost')} to="/calculators/strength">{t('Strength level calculator')}</Link>
    </nav>
    {strength?<StrengthCalculator />:<MaxCalculator />}
    <Link className="btn ghost" to="/you">{t('Back to You')}</Link>
  </main>
}
