/* Actual offline VITAL finish/celebration/PNG editor; private synthetic fixture only. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.VITAL_QA_URL || 'http://127.0.0.1:4753/'
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/$/)
const now = new Date()
const fixture = { format:'vital-local-backup',version:1,wellness:{},training:{unit:'kg',workouts:[],weighIn:false,previewStart:false,restSec:0,
  week:{[now.getDay()]:['qa-celebrate']},routines:[{id:'qa-celebrate',name:'QA celebration',ex:[{id:'0025',n:3,r:10,w:60,weight:60,sets:3,reps:10}]}]}}
const route = (p,path) => p.goto(base+'#/'+path)
const fixturePhoto=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2n2UAAAAASUVORK5CYII=','base64')
;(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN});try{
  for (const [width,height] of [[320,740],[390,844],[1440,900]].filter(([w])=>!process.env.VITAL_QA_WIDTH||Number(process.env.VITAL_QA_WIDTH)===w)) {
    const ctx=await b.newContext({viewport:{width,height},acceptDownloads:true,serviceWorkers:'block',reducedMotion:'reduce'})
    const p=await ctx.newPage();const errors=[];const requests=[]
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))requests.push(r.url())})
    await ctx.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
    p.setDefaultTimeout(10000)
    try {
      await route(p,'settings/data')
      await p.getByLabel('Choose combined VITAL backup').setInputFiles({name:'celebrate.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))})
      await p.getByRole('button',{name:'Restore and merge',exact:true}).click()
      await p.getByText(/VITAL backup restored/).waitFor()
      await route(p,'home')
      await p.locator('.vital-overview .today-row').filter({hasText:'QA celebration'}).click()
      await p.waitForURL('**/#/workout')
      await p.getByRole('button',{name:'Finish',exact:true}).waitFor()
      const fields=p.locator('input')
      // The selected exercise is a strength lift. Use its labelled load and reps if prefilled
      // workout defaults are not provided by the fixture's restored programme.
      const info=await fields.evaluateAll(xs=>xs.filter(e=>e.type!=='hidden').map(x=>[x.getAttribute('aria-label'),x.value,x.placeholder,x.outerHTML.slice(0,170)]))
      console.log(width,'number fields',JSON.stringify(info.slice(0,6)))
      const candidate=await p.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active?.entries[0]?.sets?.[0])
      if(!(candidate?.w>0)) {
        const load=p.locator('input[aria-label*="Weight" i]').first()
        if(await load.count()) await load.fill('60')
      }
      await p.locator('[data-tour="tick"]').first().click()
      await p.getByRole('button',{name:'Finish',exact:true}).click()
      await p.getByRole('button',{name:/finish and save/i}).click()
      await p.locator('[data-celebration-card="summary"]').waitFor()
      assert.ok((await p.locator('[data-celebration-card="summary"]').innerText()).includes('Workout #1'))
      if(process.env.VITAL_QA_SCREENSHOTS) await p.screenshot({path:process.env.VITAL_QA_SCREENSHOTS+`/celebration-${width}-summary.png`})
      const after=await p.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')))
      assert.equal(after.active,null);assert.equal(after.workouts.length,1)
      assert.ok(after.workouts[0].entries.some(e=>e.sets.some(s=>s.done)))
      const close=p.locator('.vital-finish-summary .fin-x button')
      const cb=await close.boundingBox();assert(cb && cb.y>=0 && cb.y+cb.height<=height,'close outside viewport')
      const carousel=p.locator('.vital-celebration-card')
      await carousel.focus();await carousel.press('ArrowRight')
      await p.locator('[data-celebration-card="streak"]').waitFor()
      assert.ok((await carousel.innerText()).includes('1 week'))
      // Real pointer swipe; not a state mutation or programmatic carousel call.
      const box=await carousel.boundingBox();await p.mouse.move(box.x+box.width*.8,box.y+box.height*.5);await p.mouse.down();await p.mouse.move(box.x+box.width*.2,box.y+box.height*.5,{steps:7});await p.mouse.up()
      await p.locator('[data-celebration-card="volume"]').waitFor()
      assert.ok((await carousel.innerText()).includes('Cumulative weight × reps'))
      if(process.env.VITAL_QA_SCREENSHOTS) await p.screenshot({path:process.env.VITAL_QA_SCREENSHOTS+`/celebration-${width}-volume.png`})
      await p.locator('[data-fin-share]').click()
      await p.getByRole('img',{name:'Preview of the image to share'}).waitFor()
      const canvas=p.locator('.sharew-canvas')
      await p.waitForFunction(()=>{const c=document.querySelector('.sharew-canvas');return c?.getContext('2d').getImageData(0,0,1,1).data[3]>0})
      if(process.env.VITAL_QA_SCREENSHOTS) await p.screenshot({path:process.env.VITAL_QA_SCREENSHOTS+`/celebration-${width}-share.png`})
      const png0=await canvas.evaluate(c=>c.toDataURL())
      await p.getByRole('button',{name:'Photo',exact:true}).click()
      await p.locator('.sharew input[type=file]').first().setInputFiles({name:'private.png',mimeType:'image/png',buffer:fixturePhoto})
      await p.locator('.sharew-zoom').waitFor()
      const png1=await canvas.evaluate(c=>c.toDataURL());assert.notEqual(png0,png1,'photo overlay did not change image')
      const dl=p.waitForEvent('download');await p.getByRole('button',{name:'Save image',exact:true}).click();const download=await dl
      assert.match(download.suggestedFilename(),/^vital-workout-.*-volume\.png$/)
      const data=await fs.readFile(await download.path());assert.equal(data.subarray(1,4).toString(),'PNG');assert.ok(data.length>5000)
      await p.locator('[data-celebration-card="volume"]').waitFor()
      await close.click();await p.waitForURL('**/#/home');await p.reload()
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')).workouts.length),1)
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
      assert.deepEqual(errors,[])
      assert.deepEqual(requests,[])
      console.log(`PASS ${width}: workout save; keyboard & swipe; correct ordinal/streak/volume; selected achievement photo preview/PNG download (${data.length} bytes); close/reload; no external requests`)
    } catch(e){console.error((await p.locator('body').innerText().catch(()=>'' )).slice(0,2500));throw e} finally{await ctx.close()}
  }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
