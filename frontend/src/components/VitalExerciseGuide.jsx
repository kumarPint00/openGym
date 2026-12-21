import { EXIDX } from '../lib/exercises.ts'
import { exerciseNameFor, t, getLang } from '../lib/i18n.js'
import { movementFamily, movementGuide } from '../lib/vital-exercise-guide.js'
import '../views/vital-exercises.css'

export default function VitalExerciseGuide({ ex, instructions, stepsInEnglish, onVariant }) {
  const guide = movementGuide(ex.id)
  const family = movementFamily(ex.id)
  const variants = family?.ids.filter(id => id !== ex.id).map(id => EXIDX[id]).filter(Boolean) || []
  if (!guide && !instructions.length && !variants.length) return null
  return <section className="vital-form-guide" aria-label={t('Exercise form guide')}>
    {guide && <>
      <h4 className="sec">{t('Form at a glance')}{getLang() !== 'en' && <small> · {t('instructions in English')}</small>}</h4>
      <dl>
        <div><dt>{t('Setup')}</dt><dd>{guide[0]}</dd></div>
        <div><dt>{t('Execution')}</dt><dd>{guide[1]}</dd></div>
        <div><dt>{t('Common mistakes')}</dt><dd>{guide[2]}</dd></div>
      </dl>
    </>}
    {instructions.length > 0 && (guide ?
      <details><summary>{t('Step-by-step instructions')}{stepsInEnglish && <small> · {t('instructions in English')}</small>}</summary>
        <ol className="steps-list">{instructions.map((step, i) => <li key={i}>{step}</li>)}</ol>
      </details> :
      <><h4 className="sec">{t('How to')}{stepsInEnglish && <small> · {t('instructions in English')}</small>}</h4>
        <ol className="steps-list">{instructions.map((step, i) => <li key={i}>{step}</li>)}</ol></>)}
    {variants.length > 0 && <details>
      <summary>{t('Related movements')} · {t(family.title)}</summary>
      <ul>{variants.map(variant => <li key={variant.id}>
        <button type="button" className="chip nocap" onClick={() => onVariant(variant)}><bdi>{exerciseNameFor(variant)}</bdi><small>{t(variant.eq)}</small></button>
      </li>)}</ul>
    </details>}
  </section>
}
