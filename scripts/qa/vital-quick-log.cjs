// Real Chromium, synthetic workouts only. Verify keypad review, log, rest, metrics, reload.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const base=process.env.BASE_URL||'http://127.0.0.1:4535'
const now=new Date(), old=new Date(now-86400000)
const d=old.toISOString().slice(0,10)
const fixture={format:'vital-local-backup',version:1,wellness:{},training:{
  unit:'kg',weighIn:false,previewStart:false,restSec:45,workoutView:'list',
  workouts:[{id:'prior',d,start:old.getTime()-120000,end:old.getTime(),name:'Prior press',entries:[{id:'0025',target:{mode:'reps',sets:3,reps:8},sets:[{w:60,r:8,done:true},{w:60,r:8,done:true},{w:60,r:8,done:true}]}]}],
  week:{[now.getDay()]:['qa-keypad']},routines:[{id:'qa-keypad',name:'QA quick log',ex:[{id:'0025',n:3,r:8,sets:3,reps:8}]}],
}}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined})
 try{for(const width of [320,390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',reducedMotion:'reduce'})
  const page=await ctx.newPage();page.setDefaultTimeout(14000)
  const errors=[];page.on('pageerror',err=>errors.push(err.message))
  try {
   await page.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
   await page.goto(base+'/#/settings/data')
   await page.getByLabel('Choose combined VITAL backup').setInputFiles({name:'qa.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))})
   await page.getByRole('button',{name:'Restore and merge',exact:true}).click()
   await page.getByText(/VITAL backup restored/).waitFor()
   await page.goto(base+'/#/workout')
   await page.getByRole('button',{name:'Start workout by command',exact:true}).click()
   let dialog=page.getByRole('dialog').last()
   await dialog.getByLabel('Typed command').fill('start workout')
   await dialog.getByRole('button',{name:'Review command',exact:true}).click()
   await dialog.getByRole('button',{name:'Confirm command',exact:true}).click()
   await page.locator('[data-quick-log-opener]').first().click()
   dialog=page.getByRole('dialog').last()
   await dialog.locator('[data-quick-log]').waitFor()
   const value=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active.entries[0].sets)
   const before=await value()
   // Verify reference came from actual prior record, matching current row.
   assert.match(await dialog.locator('.vital-pad-last').innerText(),/60 kg × 8/)
   const press=k=>dialog.locator('[data-quick-key="'+k+'"]').click()
   await press('6');await press('2');await press('.');await press('5')
   await dialog.getByRole('button',{name:'Next',exact:true}).click()
   await press('1');await press('0')
   assert.deepEqual(await value(),before,'keypad draft wrote live data')
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'document overflow')
   const dimensions=await dialog.locator('[data-quick-log]').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,overflow:[...el.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>el.getBoundingClientRect().right+1 || e.getBoundingClientRect().left<el.getBoundingClientRect().left-1).map(e=>[e.className?.baseVal||e.className,e.tagName,e.textContent.trim().slice(0,40),e.getBoundingClientRect().width,e.getBoundingClientRect().right-el.getBoundingClientRect().right])})); if(dimensions.scroll>dimensions.width)console.error(dimensions); assert.ok(dimensions.scroll<=dimensions.width+1,'keypad overflow')
   await dialog.getByRole('button',{name:'Log set',exact:true}).click()
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active.entries[0].sets[0].done)
   const after=await value()
   assert.equal(after[0].w,62.5);assert.equal(after[0].r,10);assert.equal(after[1].done,false)
   assert.equal((await page.locator('[data-session-volume]').innerText()).trim(),'625 kg')
   assert.equal((await page.locator('[data-session-sets]').innerText()).trim(),'1/3')
   const rest=await page.evaluate(()=>JSON.parse(localStorage.getItem('gym_rest'))?.endsAt)
   assert.ok(rest>Date.now())
   await page.reload();await page.getByRole('button',{name:'Finish',exact:true}).waitFor()
   assert.equal((await value())[0].done,true)
   assert.equal((await value())[0].w,62.5)
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('gym_rest')).endsAt),rest)
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   assert.deepEqual(errors,[])
   console.log('PASS '+width+'px: synthetic history → exact prior set → decimal/reps keypad draft → explicit log → live totals/rest → reload persistence; no page errors/overflow')
  }catch(e){console.error((await page.locator('body').innerText().catch(()=>'' )).slice(0,2500));throw e}finally{await ctx.close()}
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
