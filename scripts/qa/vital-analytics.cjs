/* Hosted-mode Chromium acceptance: isolated synthetic restore; no network account. */
const {chromium, devices} = require('playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE_URL || 'http://127.0.0.1:4486'
const screenshotDir=process.env.SCREENSHOT_DIR
assert.ok(/^http:\/\/127\.0\.0\.1:\d+$/.test(base))
const day = new Intl.DateTimeFormat('sv-SE').format(new Date())
const fixture = {
  format:'vital-local-backup', version:1,
  training:{ unit:'kg', routines:[], workouts:[{ id:'qa-exposure', d:day, name:'Synthetic exposure',
    start:Date.now()-300000,end:Date.now(),entries:[
      {id:'0025',target:{mode:'reps'},sets:[{w:50,r:5,done:true}]},
      {id:'0025',target:{mode:'distance'},sets:[{mode:'distance',w:20,m:30,done:true}]},
      {id:'0025',target:{mode:'time'},sets:[{mode:'time',w:10,sec:40,done:true}]}
    ]}] },
  wellness:{[day]:{day,sleep_minutes:420,foods:[{name:'Synthetic food',kcal:1234,protein:35}]}}
}
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:['--disable-dev-shm-usage']})
  try {
    for (const [name,config] of [['phone',devices['Pixel 7']],['desktop',{viewport:{width:1440,height:900}}]]) {
      const ctx=await browser.newContext({...config,serviceWorkers:'block'})
      const page=await ctx.newPage(); page.setDefaultTimeout(12000)
      await ctx.addInitScript(()=>localStorage.setItem('gym_tour_v1',JSON.stringify({done:1})))
      try {
        await page.goto(base+'/#/calculators/1rm')
        await page.getByRole('heading',{name:'1RM calculator',exact:true}).waitFor()
        await page.getByLabel('Load (kg)',{exact:true}).fill('100')
        await page.getByLabel('Completed reps').fill('5')
        await page.locator('.vital-calculator-result strong').waitFor()
        assert.match(await page.locator('.vital-calculator-result').innerText(),/116\.7 kg/)
        await page.getByRole('link',{name:'Strength level calculator',exact:true}).click()
        await page.getByRole('heading',{name:'Strength level calculator'}).waitFor()
        await page.getByLabel('Load (kg)',{exact:true}).fill('100')
        await page.getByLabel('Body weight (kg)').fill('80')
        await page.getByLabel('Age (18–100)').fill('32')
        await page.getByLabel('Reference table').selectOption('male')
        await page.locator('.vital-calculator-result strong').waitFor()
        assert.match(await page.locator('.vital-calculator-result').innerText(),/Intermediate lifter/)
        assert.match(await page.locator('.vital-calculator-result').innerText(),/116\.7 kg/)
        const cohort=page.getByRole('region',{name:'Competition strength comparison'})
        await cohort.getByText(/midrank percentile/).waitFor()
        assert.match(await cohort.innerText(),/distinct recorded names/)
        const calcWidth=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)
        assert.equal(calcWidth,true)
        if(screenshotDir) await page.screenshot({path:screenshotDir+'/'+name+'-strength.png',fullPage:true})
        await page.goto(base+'/#/settings/data')
        await page.getByLabel('Choose combined VITAL backup').waitFor({state:'attached'})
        await page.getByLabel('Choose combined VITAL backup').setInputFiles({name:'analytics-qa.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))})
        await page.getByRole('button',{name:'Restore and merge',exact:true}).click()
        await page.getByText(/VITAL backup restored/).waitFor()
        await page.goto(base+'/#/you')
        const exposure=page.locator('[aria-labelledby=vital-loaded-exposure]')
        await exposure.getByText('600 kg·m',{exact:true}).waitFor()
        await exposure.getByText('400 kg·s',{exact:true}).waitFor()
        await page.getByText('Show muscle landmarks table',{exact:true}).click()
        const radar=page.locator('[aria-labelledby=vital-muscle-radar]')
        await radar.getByRole('rowheader',{name:/Chest/}).waitFor()
        await radar.getByRole('table').waitFor()
        if(screenshotDir) await radar.screenshot({path:screenshotDir+'/'+name+'-radar.png'})
        const overlay=page.locator('[aria-labelledby=vital-wellness-overlay]')
        await overlay.getByRole('cell',{name:'1,234',exact:true}).or(overlay.getByRole('cell',{name:'1234',exact:true})).waitFor()
        await overlay.getByRole('cell',{name:'35',exact:true}).waitFor()
        await overlay.getByRole('cell',{name:/420.*Journal/}).waitFor()
        if(screenshotDir) await overlay.screenshot({path:screenshotDir+'/'+name+'-overlay.png'})
        await overlay.getByLabel('Overlay period').selectOption('365')
        await overlay.getByText(/Coverage over 365 days/).waitFor()
        await overlay.getByText('Recorded wellness associations').click()
        await overlay.getByText('Insufficient data').first().waitFor()
        await overlay.getByLabel('Overlay period').selectOption('all')
        await overlay.getByText(/Coverage over 1 days/).waitFor()
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
        await page.reload()
        await exposure.getByText('600 kg·m',{exact:true}).waitFor()
        await overlay.getByRole('cell',{name:/420.*Journal/}).waitFor()
        console.log('PASS '+name+': guest calculators, exact load exposures, accessible muscle radar table, local nutrition/sleep overlay, reload and no page overflow')
      } catch(e) { console.error(name,page.url(),(await page.locator('body').innerText()).slice(-2500)); throw e }
      finally {await ctx.close()}
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
