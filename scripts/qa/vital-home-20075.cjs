// Local QA only: synthetic workouts, no user profile, no external requests.
const { chromium }=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const base=process.env.BASE_URL||'http://127.0.0.1:4587/'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
 try {
  for (const width of [320,390,1440]) {
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'})
   await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort())
   await page.addInitScript(()=>{
    localStorage.setItem('gym_guest','1'); localStorage.setItem('gym_seen_version','1.4.7'); localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}')
    if(!localStorage.getItem('gym_state_v1')) {
      const now=new Date(), d=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')
      const record=(id,name,offset)=>({id,name,d,start:+now-offset-60001,end:+now-offset,entries:[{id:'0025',sets:[{w:25,r:8,done:true}]}],prs:['0025']})
      localStorage.setItem('gym_state_v1',JSON.stringify({unit:'kg',workouts:[record('qa-1','Morning QA press',120000),record('qa-2','Evening QA pull',60000)],routines:[],week:{},dayPlan:{},weighIn:false,previewStart:false,restSec:0,seasonal:{christmas:'off',halloween:'off'}}))
    }
   })
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   page.setDefaultTimeout(18000)
   try {
    await page.goto(base+'#/home')
    const feed=page.locator('.vital-home-activity')
    await feed.getByText('Evening QA pull',{exact:true}).waitFor()
    assert.equal(await feed.locator('.vital-home-workout').count(),2)
    assert.ok((await feed.locator('.vital-home-workout').first().innerText()).includes('200 kg'))
    assert.equal(await feed.locator('.vital-home-milestone').count(),1)
    assert.equal(await feed.locator('.vital-home-connections').count(),0)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const clipped=await page.locator('.vital-home-page .vth-metric').evaluateAll(els=>els.map(e=>({scroll:e.scrollWidth,width:e.clientWidth,child:[...e.children].map(c=>c.getBoundingClientRect().right<=e.getBoundingClientRect().right+1)})))
    assert.ok(clipped.every(e=>e.scroll<=e.width+1&&e.child.every(Boolean)),JSON.stringify(clipped))
    if(process.env.VITAL_HOME_QA_SCREENSHOTS_DIR) {await feed.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.VITAL_HOME_QA_SCREENSHOTS_DIR+'/home-'+width+'.png'})}
    await feed.getByRole('button',{name:/Evening QA pull/}).click()
    await page.getByRole('dialog').getByText('Evening QA pull',{exact:true}).waitFor()
    await page.goto(base+'#/workout'); await page.reload()
    const desk=page.locator('.vital-training-desk'); await desk.locator('.vth-history-row').first().waitFor()
    assert.equal(await desk.locator('.vth-history-row').count(),2)
    for(const row of await desk.locator('.vth-history-row').all()) {
      const content=await row.innerText(); assert.ok(content.includes('200 kg')&&content.includes('1 set')&&content.includes('PRs')&&content.includes('1 min'),content)
    }
    await desk.getByRole('button',{name:'Start another session',exact:true}).waitFor()
    const today=await desk.locator('[aria-current=date]').getAttribute('data-vth-date')
    let pastDates=await desk.locator('[data-vth-date]').evaluateAll(els=>els.map(e=>e.getAttribute('data-vth-date')).filter(Boolean)); let earlier=pastDates.find(d=>d<today)
    if(!earlier) {await desk.getByRole('button',{name:'Previous week',exact:true}).click();pastDates=await desk.locator('[data-vth-date]').evaluateAll(els=>els.map(e=>e.getAttribute('data-vth-date')).filter(Boolean));earlier=pastDates.at(-1)}
    await desk.locator('[data-vth-date="'+earlier+'"]').click(); await desk.getByRole('button',{name:'Log past workout',exact:true}).waitFor(); assert.equal(await desk.locator('.vth-history-row').count(),0)
    await desk.getByRole('button',{name:'Back to today',exact:true}).click(); assert.equal(await desk.locator('.vth-history-row').count(),2)
    if(process.env.VITAL_HOME_QA_SCREENSHOTS_DIR) {await desk.locator('.vth-day').scrollIntoViewIfNeeded();await page.screenshot({path:process.env.VITAL_HOME_QA_SCREENSHOTS_DIR+'/desk-'+width+'.png'})}
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await desk.getByRole('button',{name:'Start another session',exact:true}).click()
    await page.getByRole('button',{name:'Finish',exact:true}).waitFor()
    await page.goto(base+'#/home');await page.reload()
    await feed.getByRole('button',{name:'Resume workout',exact:true}).waitFor()
    assert.equal(await feed.locator('.vital-home-workout').count(),2)
    await feed.getByRole('button',{name:'Resume workout',exact:true}).click();await page.getByRole('button',{name:'Finish',exact:true}).waitFor()
    assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active!=null))
    assert.deepEqual(errors,[])
    console.log('PASS '+width+': personal feed, first badge, actual volume/sets/history, readable metrics, no private social leak; workout desk same-day PRs and Start another session; Home Resume and reload preserved exact records')
   }catch(e){console.error(width,page.url(),(await page.locator('body').innerText().catch(()=>'' )).slice(0,2600));throw e}
   finally{await page.close()}
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
