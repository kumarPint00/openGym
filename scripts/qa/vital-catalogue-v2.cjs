// Production preview visibility/interaction test with an isolated, synthetic profile.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert=require('node:assert/strict')
const base=process.env.BASE_URL || 'http://127.0.0.1:4467/'
const stateOf=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')||'{}'))
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'})
   await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin ? r.continue() : r.abort())
   await page.addInitScript(()=>{
     if(localStorage.getItem('gym_state_v1'))return
     localStorage.setItem('gym_guest','1')
     localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}')
     localStorage.setItem('gym_state_v1', JSON.stringify({unit:'kg',week:{1:['fixture']},dayPlan:{},workouts:[],routines:[{id:'fixture',name:'QA bench',ex:[{id:'0025',sets:3,reps:8,weight:80,restSec:120}]}],equipFilterOn:true,activeEquipId:'home',equipProfiles:[{id:'home',name:'Home',equipment:['dumbbell'],accV:3}]}))
   })
   page.setDefaultTimeout(15000)
   try{
    await page.goto(base+'#/library')
    await page.getByRole('button',{name:'Show all equipment',exact:true}).click()
    await page.getByText('Advanced exercise filters',{exact:true}).click()
    await page.getByLabel('Movement family',{exact:true}).selectOption('Horizontal press')
    await page.getByLabel('Mechanics',{exact:true}).selectOption('compound')
    await page.getByLabel('Muscle',{exact:true}).selectOption('chest')
    await page.getByLabel('Muscle role',{exact:true}).selectOption('primary')
    await page.getByPlaceholder('Search…').fill('barbell bench press')
    await page.getByRole('button',{name:/barbell bench press/i}).first().waitFor()
    await page.getByPlaceholder('Search…').fill('barbell deadlift')
    await page.getByText(/No (exact )?match/).waitFor()
    assert.equal(await page.getByRole('button',{name:/^barbell deadlift/i}).count(),0)
    await page.getByRole('button',{name:'Clear advanced filters',exact:true}).click()
    await page.getByRole('button',{name:/barbell deadlift/i}).first().waitFor()
    await page.goto(base+'#/plan/r/fixture')
    const review=page.getByRole('button',{name:/Review.*push-up/i}).first()
    await review.waitFor()
    const original=(await stateOf(page)).routines.find(r=>r.id==='fixture').ex[0]
    assert.equal(original.id,'0025')
    await review.click()
    await page.getByRole('dialog').waitFor()
    assert.equal((await stateOf(page)).routines.find(r=>r.id==='fixture').ex[0].id,'0025')
    await page.getByRole('dialog').getByRole('button',{name:'Cancel',exact:true}).click()
    await review.click()
    await page.getByRole('dialog').getByRole('button',{name:'Replace',exact:true}).click()
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('gym_state_v1')).routines.find(r=>r.id==='fixture').ex[0].id!=='0025')
    const replacement=(await stateOf(page)).routines.find(r=>r.id==='fixture').ex[0]
    assert.equal(replacement.reps,8)
    assert.equal(replacement.weight,0)
    await page.reload()
    assert.equal((await stateOf(page)).routines.find(r=>r.id==='fixture').ex[0].id,replacement.id)
    await page.goto(base+'#/explore?tab=programmes')
    await page.getByLabel('Goal',{exact:true}).selectOption('weightlifting')
    const add=page.getByRole('button',{name:'Add Olympic lifting technique, 4 weeks to my programmes',exact:true})
    assert.equal(await add.isDisabled(),true)
    await page.getByRole('button',{name:'Preview Olympic lifting technique, 4 weeks',exact:true}).click()
    await page.getByText('Clean pull and front squat',{exact:true}).waitFor()
    assert.equal(await add.isDisabled(),false)
    const oldWeek=(await stateOf(page)).week
    await add.click()
    await page.waitForURL('**/#/plan/prog/*')
    await page.getByRole('button',{name:'Start programme',exact:true}).waitFor()
    const st=await stateOf(page)
    assert.deepEqual(st.week,oldWeek)
    assert.ok(Object.values(st.programmes).some(p=>p.src==='vital-weightlifting-technique-4'))
    await page.reload()
    await page.getByRole('button',{name:'Start programme',exact:true}).waitFor()
    assert.ok(Object.values((await stateOf(page)).programmes).some(p=>p.src==='vital-weightlifting-technique-4'))
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    console.log('PASS '+width+': exact filters, no filter fallthrough, review/cancel/apply equipment swap, reload persistence, preview-gated specialist programme, schedule unchanged')
   }catch(e){console.error(page.url(),(await page.locator('body').innerText().catch(()=>'' )).slice(-2200));throw e}
   finally{await page.close()}
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
