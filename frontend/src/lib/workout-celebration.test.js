import { describe, expect, it } from 'vitest'
import { celebrationCards, volumeComparison, workoutOrdinal } from './workout-celebration.js'
import { layoutShareCard, shownElements, SHARE_FORMATS } from './share-card.js'
const w = (id, d, start, sets = [{ r:10, w:60, done:true }]) => ({ id, d, start, end:start+360000, entries:[{id:'0025', sets, target:{mode:'reps'}}], prs: ['0025'] })
const one = w('one','2026-12-21',1000), two = w('two','2026-12-22',5000)
const st = { unit:'kg', workouts:[two,one] }
const measure = (s,_weight,size) => String(s).length*size*0.51
const model = { title:'Synthetic workout', date:'Dec 22', stats:[], lifts:[], levels:{chest:4} }

describe('VITAL workout celebration', () => {
  it('uses actual date order and saved identity, not array order or a fabricated ordinal', () => {
    expect(workoutOrdinal(two,st.workouts)).toBe(2)
    expect(workoutOrdinal(one,st.workouts)).toBe(1)
    expect(workoutOrdinal(w('none','2026-12-20',1),st.workouts)).toBeNull()
  })
  it('derives total from completed sets only and avoids a fictional achievement when no work was logged', () => {
    const actual = w('three','2026-12-22',20,[{w:60,r:5,done:true},{w:90,r:10,done:false},{w:40,r:10,done:true,phase:'warmup'}])
    const cards = celebrationCards(actual,{...st,workouts:[actual,one,two]},['0025'],[{id:'0025',est:75}])
    expect(cards.find(c=>c.id==='volume').value).toBe('300 kg')
    expect(cards.find(c=>c.id==='volume').detail).toContain('15')
    expect(cards.find(c=>c.id==='records').value).toBe('1')
    expect(cards.find(c=>c.id==='summary').stats.find(x=>x.id==='sets').value).toContain('2 sets')
    const empty=w('empty','2026-12-22',30,[{w:60,r:5,done:false}]);expect(celebrationCards(empty,{...st,workouts:[empty]}).map(c=>c.id)).toEqual(['summary'])
  })
  it('has the profile’s real streak, workout ordinal, and highlights; comparisons use actual profile units', () => {
    const cards=celebrationCards(two,st,['0025'])
    expect(cards.map(c=>c.id)).toEqual(['summary','streak','volume','records','muscles'])
    expect(cards[1].value).toBe('1 week')
    expect(cards[0].value).toBe('Workout #2')
    expect(volumeComparison(90,'lb')).toEqual({count:2,plate:45,unit:'lb'})
    expect(volumeComparison(0,'kg')).toBeNull()
    expect(volumeComparison(1,'kg')).toBeNull()
    expect(volumeComparison(Infinity,'kg')).toBeNull()
  })
  for (const template of ['classic','photo']) for(const [format,F] of Object.entries(SHARE_FORMATS)) {
    it(`${template} ${format}: selected cards stay within safe area, preserve privacy, optionally render photo`, () => {
      for (const card of celebrationCards(two,st,['0025'])) {
        const layout=layoutShareCard(model,{ template,format,show:shownElements(),measure,map:{aspect:2},photo:true,achievement:card })
        for (const x of layout.items.filter(i=>i.kind==='text')) {
          expect(x.y-x.size).toBeGreaterThanOrEqual(F.top-1)
          expect(x.y).toBeLessThanOrEqual(F.height-F.bottom+1)
        }
        expect(layout.items.some(i=>i.text==='VITAL')).toBe(true)
        expect(layout.items.some(i=>i.kind==='photo')).toBe(template==='photo')
        const hidden=layoutShareCard(model,{template,format,show:shownElements([card.metric,'logo']),measure,map:{aspect:2},achievement:card})
        if(card.value) expect(hidden.items.some(i=>i.text===card.value)).toBe(false)
        if(card.id==='muscles') expect(hidden.items.some(i=>i.kind==='map')).toBe(false)
        expect(hidden.items.some(i=>i.text==='VITAL')).toBe(false)
      }
    })
  }
})
