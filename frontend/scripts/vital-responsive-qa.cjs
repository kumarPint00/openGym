// Run against a local hosted production bundle with offline guest data only.
// PLAYWRIGHT_MODULE may point at an existing Playwright installation.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert = require('node:assert/strict')
const base = process.env.VITAL_QA_URL || 'http://127.0.0.1:4426/'
const routes = { '/saved':'Library', '/you':'You', '/private-sync':'Private training sync',
  '/accountability':'Accountability partners', '/private-coaching':'Private coaching' }
;(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath:process.env.CHROME_PATH } : {})
  try {
    for (const [width,text] of [[320,'default'],[360,'default'],[390,'default'],[412,'default'],[768,'default'],[1440,'default'],[320,'largest'],[390,'largest']]) {
      const page = await browser.newPage({ viewport:{width,height:850}, serviceWorkers:'block' })
      await page.route('**/api/**', route => {
        const config = route.request().url().endsWith('/api/config')
        return route.fulfill({ status:config?200:401, contentType:'application/json', body:config?'{"allow_guest":true}':'{}' })
      })
      await page.addInitScript(text => {
        localStorage.setItem('gym_guest','1')
        localStorage.setItem('gym_display',JSON.stringify({text,motion:'less'}))
        if (!localStorage.getItem('gym_state_v1')) localStorage.setItem('gym_state_v1',JSON.stringify({week:{},routines:[],workouts:[],unit:'kg'}))
      },text)
      for (const [route,name] of Object.entries(routes)) {
        await page.goto(base+'#'+route)
        const title=page.getByRole('heading',{name,exact:true})
        await title.waitFor({timeout:25000})
        const m=await title.evaluate(el=>{
          const r=el.getBoundingClientRect(), a=el.closest('.hdr').querySelector(':scope > .btn')?.getBoundingClientRect()
          return {width:r.width,height:r.height,line:parseFloat(getComputedStyle(el).lineHeight),
            scroll:document.documentElement.scrollWidth,overlap:a&&r.right>a.left&&r.left<a.right&&r.bottom>a.top&&r.top<a.bottom,
            season:document.documentElement.dataset.season}
        })
        assert.ok(m.width>=Math.min(120,width*.3) && !m.overlap && m.scroll<=width+1,JSON.stringify(m))
        assert.ok(m.height<=m.line*3+1,JSON.stringify(m))
        assert.notEqual(m.season,'christmas','unselected festive theme should not appear')
        if (route==='/you') {
          for(const group of await page.locator('.vital-you-period[role=group]').all()){
            const buttons=await group.locator('button').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {y:r.y,w:r.width,h:r.height}}))
            assert.ok(buttons.every(r=>r.h>=44))
            assert.equal(new Set(buttons.map(r=>r.y)).size,1,JSON.stringify(buttons))
          }
          await page.getByRole('button',{name:'84 days',exact:true}).click()
          assert.equal(await page.getByRole('button',{name:'84 days',exact:true}).getAttribute('aria-pressed'),'true')
          await page.getByRole('button',{name:'Volume',exact:true}).click()
          assert.equal(await page.getByRole('button',{name:'Volume',exact:true}).getAttribute('aria-pressed'),'true')
        }
        if(route==='/saved'){
          await page.getByRole('button',{name:'Routines',exact:true}).click()
          await page.getByRole('button',{name:'New routine',exact:true}).waitFor()
          await page.getByRole('button',{name:'Programmes',exact:true}).click()
          await page.getByRole('button',{name:'Build a plan',exact:true}).waitFor()
        }
        if(width===390&&text==='default'&&process.env.VITAL_QA_SCREENSHOTS&&['/saved','/you'].includes(route)){
          await page.waitForTimeout(1200)
          await page.screenshot({path:process.env.VITAL_QA_SCREENSHOTS+'/'+route.slice(1)+'.png'})
        }
        console.log('PASS',width,text,route,JSON.stringify(m))
      }
      await page.close()
    }
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
