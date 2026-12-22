// Real VITAL UI with synthetic local history; never use owner workouts or export data.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert = require('node:assert/strict')
const base=process.env.VITAL_QA_URL || 'http://127.0.0.1:4631/'
const row=(id,w=42,r=8,done=true)=>({id,target:{sets:1,reps:r,weight:w},sets:[{w,r,done}]})
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
 try {
  for(const width of [320,390,1440]) {
   const ctx=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',isMobile:width<500,hasTouch:width<500})
   await ctx.addInitScript(()=>{
     localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}')
     localStorage.setItem('gym_guest','1')
     if(!localStorage.getItem('gym_state_v1')) localStorage.setItem('gym_state_v1',JSON.stringify({
       unit:'kg',theme:'dark',week:{},routines:[],workouts:[
         {id:'prior',d:'2026-12-20',name:'Synthetic history',start:Date.now()-86400000,end:Date.now()-86300000,entries:[{id:'0027',sets:[{w:25,r:12,done:true}],target:{sets:1,reps:12,weight:25}}]},
       ],active:{id:'qa-multi-picker',d:'2026-12-22',name:'Synthetic active workout',start:Date.now(),cur:0,entries:[{id:'0025',target:{sets:1,reps:8,weight:42},sets:[{w:42,r:8,done:false}]}]}
     }))
   })
   const page=await ctx.newPage();page.setDefaultTimeout(20000)
   const writes=[];page.on('request',r=>{if(!['GET','HEAD','OPTIONS'].includes(r.method()))writes.push(r.url())})
   const current=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active)
   try {
    await page.goto(base+'#/workout')
    await page.getByRole('button',{name:'Add exercise',exact:true}).last().click()
    let picker=page.getByTestId('vital-workout-picker');await picker.waitFor()
    assert.ok(await picker.locator('.vital-pick-muscle').count()>=8)
    const first=picker.locator('[data-exercise-id="0027"] .vital-pick-card-main').first()
    await first.waitFor()
    await first.click()
    assert.deepEqual((await current()).entries.map(e=>e.id),['0025'])
    const search=picker.locator('input')
    await search.fill('dumbbell bent over row')
    const second=picker.locator('[data-exercise-id="0293"] .vital-pick-card-main')
    await second.waitFor();await second.click()
    assert.deepEqual((await current()).entries.map(e=>e.id),['0025'])
    const confirm=picker.getByRole('button',{name:'Add 2 exercises',exact:true})
    const picked=await picker.locator('.vital-pick-selection button').count();assert.equal(picked,2)
    const ui=await picker.evaluate(el=>{
      const s=el.closest('.sheet'),footer=el.querySelector('.vital-pick-footer'),muscles=el.querySelector('.vital-pick-muscles'),cards=el.querySelector('.vital-pick-grid.cards'),f=footer.getBoundingClientRect(),r=s.getBoundingClientRect()
      return {sheetWidth:r.width,scrollWidth:s.scrollWidth,clientWidth:s.clientWidth,muscleScroll:muscles.scrollWidth>muscles.clientWidth,grid:getComputedStyle(cards).gridTemplateColumns,footerOnscreen:f.bottom<=r.bottom+2&&f.top>=r.top-1,viewport:innerWidth}
    })
    assert.ok(ui.scrollWidth<=ui.clientWidth+1,JSON.stringify(ui))
    assert.ok(ui.muscleScroll,JSON.stringify(ui))
    assert.equal(ui.grid.trim().split(/\s+/).length,2,JSON.stringify(ui))
    assert.ok(ui.footerOnscreen,JSON.stringify(ui))
    // Existing catalogue thumbnail must decode (no substitute imagery or external media calls).
    const thumb=picker.locator('[data-exercise-id="0293"] img.thumb')
    await thumb.scrollIntoViewIfNeeded()
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('[data-exercise-id="0293"] img.thumb')).some(x=>x.complete&&x.naturalWidth>0))
    await confirm.click()
    await picker.waitFor({state:'hidden'})
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active.entries.length===3)
    let active=await current()
    assert.deepEqual(active.entries.map(e=>e.id),['0025','0027','0293'])
    assert.deepEqual(active.entries[0].sets.map(r=>[r.w,r.r,r.done]),[[42,8,false]])
    assert.ok(active.entries.slice(1).every(e=>e.sets.every(r=>r.done!==true)))
    assert.equal(active.cur,1)
    assert.equal(writes.length,0)
    await page.reload()
    await page.getByRole('button',{name:'Add exercise',exact:true}).last().waitFor()
    assert.deepEqual((await current()).entries.map(e=>e.id),['0025','0027','0293'])
    console.log('PASS '+width+'px actual picker: visual muscle strip/two-column cards, decoded local media, staged selection across search, both exact exercises inserted once, prior row unchanged, no writes, persistence')
   } catch(err){console.error(await page.locator('body').innerText().catch(()=>''));throw err}
   finally{await ctx.close()}
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
