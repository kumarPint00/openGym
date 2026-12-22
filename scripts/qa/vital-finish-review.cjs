/* Actual hosted VITAL finish-review acceptance with a disposable, synthetic local profile. */
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE_URL || 'http://127.0.0.1:4487'
const now = new Date()
const fixture={format:'vital-local-backup',version:1,wellness:{},training:{unit:'kg',workouts:[],weighIn:false,previewStart:false,restSec:45,week:{[now.getDay()]:['qa-today']},routines:[{id:'qa-today',name:'QA strength',ex:[{id:'0025',n:3,r:8,sets:3,reps:8,weight:20}]}]}}
const pageState = p => p.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')))
const route = (p,path)=>p.goto(base+'/#/'+path)
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,headless:true})
 try {
  for(const width of [320,390,1440]){
    const ctx=await browser.newContext({viewport:{width,height:width<500?844:900},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block'})
    await ctx.addInitScript(()=>{localStorage.setItem('gym_guest','1');localStorage.setItem('gym_seen_version','1.4.7');localStorage.setItem('gym_tour_v1', JSON.stringify({offered:Date.now(),done:Date.now()}))})
    const page=await ctx.newPage();page.setDefaultTimeout(20000)
    const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&r.method()!=='GET')external.push(r.url())})
    try {
      await route(page,'settings/data');await page.getByLabel('Choose combined VITAL backup').setInputFiles({name:'review-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await page.getByRole('button',{name:'Restore and merge',exact:true}).click();await page.getByText(/VITAL backup restored/).waitFor()
      await route(page,'home');await page.locator('.vital-overview .today-row').filter({hasText:'QA strength'}).click();await page.waitForURL('**/#/workout')
      await page.locator('[data-tour="tick"]').first().click(); const before=await pageState(page);assert.equal(before.active.entries[0].sets[0].done,true)
      await page.getByRole('button',{name:'Finish',exact:true}).click();const form=page.locator('[data-vital-finish-review]');await form.waitFor()
      assert.match(await form.innerText(),/Finish early\?/);assert.equal(await form.locator('input[type=checkbox]:checked').count(),0);assert.equal(await form.locator('input[type=checkbox]:disabled').count(),3)
      // Edit is a draft. Cancelling leaves the active workout untouched.
      await form.locator('[name=workout-name]').fill('Cancelled title');await form.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal((await pageState(page)).active.name,before.active.name);assert.equal((await pageState(page)).workouts.length,0)
      await page.getByRole('button',{name:'Finish',exact:true}).click();await form.waitFor();await form.locator('[name=workout-name]').fill('Reviewed strength');await form.getByLabel('Workout type').selectOption('strength');await form.getByRole('button',{name:'Hard',exact:true}).click();await form.getByLabel('Session note').fill('Synthetic local QA only');
      // A 24h duration ending in the future must be refused. Restoring a valid earlier time allows a real corrected duration.
      await form.getByLabel('Duration in minutes').fill('1441');await form.getByRole('button',{name:'Finish and save',exact:true}).isDisabled().then(x=>assert.equal(x,true));
      await form.locator('input[type=time]').fill('00:00');await form.getByLabel('Duration in minutes').fill('7');
      const fit=await form.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1);assert.ok(fit,'finish form overflows horizontally')
      await form.getByRole('button',{name:'Finish and save',exact:true}).click();await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('gym_state_v1'));return !s.active&&s.workouts.length===1});
      const w=(await pageState(page)).workouts[0];assert.equal(w.name,'Reviewed strength');assert.equal(w.note,'Synthetic local QA only');assert.equal(w.end-w.start,7*60000);assert.equal(new Date(w.start).getHours(),0);assert.deepEqual(w.sessionReview,{type:'strength',effort:4});assert.deepEqual(w.finishShare,{health:false,strava:null,fitbit:null});assert.equal(w.entries[0].sets[0].done,true);
      await route(page,'home');await page.reload();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('gym_state_v1')).workouts.length===1);assert.deepEqual((await pageState(page)).workouts[0].sessionReview,{type:'strength',effort:4});assert.deepEqual(errors,[]);assert.deepEqual(external,[])
      console.log(`PASS ${width}px: reviewed actual set, early warning, cancel no write, edit date/time/duration/effort/note, exact one save, opt-out, reload; no external POST`)
    }catch(e){console.error(await page.locator('body').innerText().catch(()=>''));throw e}finally{await ctx.close()}
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
