// Actual exercise-details acceptance; no image screenshots or imagery sent to an AI system.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert=require('node:assert/strict')
const base=process.env.BASE_URL||'http://127.0.0.1:4482/'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}, reducedMotion:'reduce'})
   await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort())
   await page.addInitScript(()=>{
    localStorage.setItem('gym_guest','1');localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}')
    if(!localStorage.getItem('gym_state_v1'))localStorage.setItem('gym_state_v1',JSON.stringify({unit:'kg',week:{},dayPlan:{},workouts:[],routines:[],equipFilterOn:true,activeEquipId:'home',equipProfiles:[{id:'home',name:'Home',equipment:['dumbbell'],accV:3}]}))
   })
   page.setDefaultTimeout(20000)
   try{
    await page.goto(base+'#/library')
    await page.getByRole('button',{name:'Show all equipment',exact:true}).click()
    const search=page.getByPlaceholder('Search…')
    await search.fill('ring skin the cat')
    await page.getByRole('button',{name:/^ring skin the cat/i}).first().click()
    let dialog=page.getByRole('dialog')
    await dialog.getByText('Still only',{exact:true}).waitFor()
    assert.equal(await dialog.locator('.exmedia video').count(),0)
    assert.equal(await dialog.locator('.exmedia .gifhint[role=button]').count(),0)
    await dialog.locator('.exmedia img').evaluate(async img=>{await img.decode();if(!img.naturalWidth)throw Error('image not decoded')})
    await page.goto(base+'#/library')
    await page.reload()
    await page.getByRole('button',{name:'Show all equipment',exact:true}).click()
    await page.getByPlaceholder('Search…').fill('barbell bench press')
    await page.getByRole('button',{name:/^barbell bench press/i}).first().click()
    dialog=page.getByRole('dialog')
    const player=dialog.locator('.exmedia video')
    await player.waitFor()
    await page.waitForFunction(()=>document.querySelector('.exmedia video')?.readyState>=2)
    await dialog.getByRole('button',{name:'Play animation',exact:true}).click()
    await page.waitForFunction(()=>document.querySelector('.exmedia video')?.currentTime>0)
    await page.goto(base+'#/library');await page.reload()
    await page.getByRole('button',{name:'Show all equipment',exact:true}).click()
    await page.getByText('Advanced exercise filters',{exact:true}).click()
    await page.getByLabel('Mechanics',{exact:true}).selectOption('isolation')
    await page.getByPlaceholder('Search…').fill('smith toe raise')
    await page.getByRole('button',{name:/^smith toe raise/i}).first().click()
    dialog=page.getByRole('dialog')
    await dialog.getByText('Movement classification',{exact:true}).click()
    await dialog.getByText(/direction\/target conflict remains explicitly unresolved/).waitFor()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    console.log('PASS '+width+': real static-reference image decoded, no fake playback; moving video actually plays; ankle isolation filter and conflict evidence visible')
   }catch(error){console.error(page.url(),(await page.locator('body').innerText().catch(()=>'' )).slice(-2200));throw error}
   finally{await page.close()}
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
