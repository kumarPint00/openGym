/* Hosted-mode Playwright acceptance. Uses only synthetic local workouts. */
const {chromium, devices} = require('playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE_URL || 'http://127.0.0.1:4381'
const coldOffline = process.env.VITAL_COLD_OFFLINE === '1'
assert.ok(!coldOffline || /^https:\/\/127\.0\.0\.1:\d+$/.test(base), 'Use the local HTTPS preview for service-worker coverage.')
const now = new Date()
const fixture = {
  format:'vital-local-backup',version:1,wellness:{},
  training:{unit:'kg',workouts:[],weighIn:false,previewStart:false,restSec:45,
    week:{[now.getDay()]:['qa-today']},
    routines:[{id:'qa-today',name:'QA strength',ex:[{id:'0025',n:3,r:8,sets:3,reps:8}]}]},
}
const route = (page, path) => page.goto(base + '/#/' + path)
;(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE || undefined, args:coldOffline ? ['--ignore-certificate-errors'] : []})
  try {
    for (const [label,options] of [['phone',devices['Pixel 7']],['desktop',{viewport:{width:1440,height:900}}]]) {
      const ctx = await browser.newContext({...options,serviceWorkers:coldOffline ? 'allow' : 'block'})
      let page = await ctx.newPage()
      page.setDefaultTimeout(7500)
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      try {
        await route(page,'home')
        await page.getByRole('button',{name:'Find a workout plan',exact:true}).click()
        await page.waitForURL('**/#/plan/programmes')
        await route(page,'settings/data')
        await page.getByLabel('Choose combined VITAL backup').setInputFiles({
          name:'gym-flow.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(fixture)),
        })
        await page.getByRole('button',{name:'Restore and merge',exact:true}).click()
        await page.getByText(/VITAL backup restored/).waitFor()
        await route(page,'home')
        const hero=page.locator('.vital-overview')
        await hero.locator('.today-row').filter({hasText:'QA strength'}).click()
        await page.waitForURL('**/#/workout')
        await page.getByRole('button',{name:'Finish',exact:true}).waitFor()
        if (coldOffline) await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), {timeout:20000})
        await ctx.setOffline(true)
        await page.locator('[data-tour="tick"]').first().click()
        const wasSaved = await page.evaluate(() => JSON.parse(localStorage.getItem('gym_state_v1')).active?.entries.flatMap(e=>e.sets).filter(s=>s.done).length)
        assert.ok(wasSaved >= 1, 'Set did not persist while offline')
        const restEnd = await page.evaluate(() => JSON.parse(localStorage.getItem('gym_rest'))?.endsAt)
        assert.ok(restEnd > Date.now(), 'A future rest countdown should start on completion')
        if (coldOffline) {
          await page.close()
          page = await ctx.newPage()
          page.setDefaultTimeout(7500)
          page.on('pageerror',e=>errors.push(e.message))
          await route(page,'workout')
        } else {
          await ctx.setOffline(false)
          await page.reload()
        }
        await page.getByRole('button',{name:'Finish',exact:true}).waitFor()
        const recovered = await page.evaluate(() => JSON.parse(localStorage.getItem('gym_state_v1')).active?.entries.flatMap(e=>e.sets).filter(s=>s.done).length)
        assert.equal(recovered,wasSaved)
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('gym_rest'))?.endsAt), restEnd, 'Rest countdown should keep its original end')
        if (coldOffline) await ctx.setOffline(false)
        await page.getByRole('button',{name:'Finish',exact:true}).click()
        await page.getByRole('button',{name:/finish and save/i}).click()
        await page.waitForFunction(() => {
          const s=JSON.parse(localStorage.getItem('gym_state_v1'))
          return !s.active && s.workouts.length===1
        })
        await route(page,'home')
        await page.locator('.vital-overview .today-row .today-done-tag').waitFor()
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
        assert.deepEqual(errors,[])
        console.log(`PASS ${label}: fresh plan entry, one-tap start, offline set, ${coldOffline ? "offline close/reopen" : "reconnect/reload"}, finish/save and completed Today state`)
      } catch (e) {
        console.error((await page.locator('body').innerText().catch(()=>'' )).slice(0,1800))
        console.error(await page.getByRole('button').evaluateAll(bs=>bs.map(b=>[b.textContent.trim(),b.getAttribute('aria-label'),b.className])).catch(()=>[]))
        throw e
      } finally { await ctx.close() }
    }
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
