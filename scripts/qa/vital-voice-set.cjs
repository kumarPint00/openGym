// Synthetic browser acceptance of the actual opening, review, confirmation and persistent logging.
// Browser speech is deliberately unavailable; native speech bridge is covered separately.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert=require('node:assert/strict')
const base=process.env.BASE_URL || 'http://127.0.0.1:4497'
const fixture={format:'vital-local-backup',version:1,wellness:{},training:{
  unit:'kg',workouts:[],weighIn:false,previewStart:false,restSec:45,
  week:{[new Date().getDay()]:['qa-voice']},
  routines:[{id:'qa-voice',name:'QA voice set',ex:[{id:'0025',n:3,r:8,sets:3,reps:8}]}],
}}
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined})
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'})
    const page=await ctx.newPage(); page.setDefaultTimeout(12000)
    await page.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
    await page.goto(base+'/#/settings/data')
    await page.getByLabel('Choose combined VITAL backup').setInputFiles({name:'voice.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))})
    await page.getByRole('button',{name:'Restore and merge',exact:true}).click()
    await page.getByText(/VITAL backup restored/).waitFor()
    await page.goto(base+'/#/home')
    await page.locator('.vital-overview .today-row').filter({hasText:'QA voice set'}).click()
    await page.waitForURL('**/#/workout')
    await page.getByRole('button',{name:'Log set by command',exact:true}).click()
    let dialog=page.getByRole('dialog').last()
    await dialog.getByText(/On-device English speech recognition is not available/).waitFor()
    await dialog.getByLabel('Typed command').fill('17.5 kg 12 reps RIR 2')
    await dialog.getByRole('button',{name:'Review command',exact:true}).click()
    await dialog.getByText(/17.5 kg × 12/).waitFor()
    const getRows=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active.entries[0].sets)
    const before=await getRows(); assert.equal(before[0].done,false)
    await dialog.getByRole('button',{name:'Confirm and log set',exact:true}).click()
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active.entries[0].sets[0].done)
    const after=await getRows()
    assert.equal(after[0].w,17.5); assert.equal(after[0].r,12); assert.equal(after[0].rir,2)
    assert.equal(after[1].done,false); assert.equal(after[1].w,before[1].w)
    assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('gym_rest'))?.endsAt>Date.now()))
    await page.reload()
    await page.getByRole('button',{name:'Finish',exact:true}).waitFor()
    assert.equal((await getRows())[0].done,true)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    console.log('PASS 390px browser: restore synthetic routine → start workout → typed command fallback → preview without writes → confirm exactly current row → normal rest → persistence after reload')
    await ctx.close()
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
