// Real browser acceptance using a generated moving marker video. Requires local ffmpeg and
// playwright (PLAYWRIGHT_MODULE may point to playwright-core) plus Vite hosted preview.
const assert=require('node:assert/strict')
const fs=require('node:fs'), os=require('node:os'), path=require('node:path')
const {spawnSync}=require('node:child_process')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const W=320,H=240,FPS=24
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'vital-bar-fixture-'))
const fixture=path.join(tmp,'synthetic-trajectory.mp4')
const frames=Buffer.alloc(W*H*3*FPS*4)
function pos(t) { return 160-90*(1-Math.abs((t%3)/1.5-1)) }
for(let f=0;f<FPS*4;f++) {
  const y=Math.round(pos(f/FPS)), x=Math.round(170+4*f/FPS), base=f*W*H*3
  frames.fill(15,base,base+W*H*3)
  function fill(x0,y0,x1,y1,v) {for(let j=y0;j<=y1;j++) for(let i=x0;i<=x1;i++) frames.fill(v,base+(j*W+i)*3,base+(j*W+i)*3+3)}
  fill(21,30,23,130,180)
  fill(17,28,27,32,220); fill(17,128,27,132,220)
  fill(x-7,y-7,x+7,y+7,95);fill(x-7,y-7,x-1,y-1,245);fill(x+2,y+3,x+7,y+7,245)
}
const ff=spawnSync(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',W+'x'+H,'-r',''+FPS,'-i','pipe:0','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-y',fixture],{input:frames})
assert.equal(ff.status,0,String(ff.stderr))
;(async()=>{
  let browser
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
    for(const width of [390,1440]){
      const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'})
      await context.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
      const page=await context.newPage()
      page.setDefaultTimeout(15000)
      const writeRequests=[]
      page.on('request', r=>{if(!['GET','HEAD'].includes(r.method()))writeRequests.push(r.url())})
      try {
        await page.goto((process.env.VITAL_QA_URL||'http://127.0.0.1:4479/')+'#/library')
        const search=page.locator('input[type="search"], input[placeholder*="Search"]').first()
        if (await search.count()) await search.fill('barbell bench press')
        await page.getByRole('button',{name:/^barbell bench press/i}).first().click()
        await page.getByRole('button',{name:'Analyze bar path & tempo',exact:true}).click()
        const dialog=page.getByRole('dialog').last()
        await dialog.getByRole('heading',{name:'Bar path & tempo'}).waitFor()
        await context.setOffline(true)
        await dialog.getByLabel('Choose training video file').setInputFiles(fixture)
        const area=dialog.getByRole('button',{name:/Video frame. Tap to mark/})
        await area.waitFor()
        await dialog.getByText('Choose the same visible bar or marker point on the frame.').waitFor()
        const ts=parseFloat(await dialog.getByTestId('vbp-time').innerText())
        const mark=async (x,y)=>{
          await area.scrollIntoViewIfNeeded()
          const b=await area.boundingBox()
          await area.click({position:{x:x/W*b.width,y:y/H*b.height}})
        }
        // Scale calibration is a separate explicit operation, fixed known reference in this clip.
        await dialog.getByLabel('Reference point A',{exact:true}).check()
        await mark(22,30);await mark(22,130)
        await dialog.getByText('Optional distance calibration',{exact:true}).click()
        await dialog.getByLabel('Known reference length (cm)').fill('50')
        await dialog.getByLabel('The known reference is in the bar plane and the camera is fixed.').check()
        await mark(Math.round(170+4*ts),Math.round(pos(ts)))
        await dialog.getByRole('button',{name:'Track motion',exact:true}).click()
        await dialog.getByText(/Tracking finished|Tracking stopped:/).waitFor({timeout:60000})
        const status=await dialog.getByRole('status').innerText()
        const summary=await dialog.locator('.vbp-results').innerText()
        assert.match(status,/Tracking finished/)
        assert.match(summary,/Up/)
        assert.match(summary,/Down/)
        const extent=Number(summary.match(/Vertical range: ([\d.]+) px/)[1])
        assert(extent>=75 && extent<=95,summary)
        assert(!summary.includes('m/s'),summary)
        await dialog.getByLabel('I checked that the recorded points follow the same bar marker.').check()
        const after=await dialog.locator('.vbp-results').innerText()
        const cm=Number(after.match(/Vertical range: [\d.]+ px \(([\d.]+) cm\)/)[1])
        assert(cm>=37.5 && cm<=47.5,after)
        // rVFC may be unavailable for paused seeks; no speed in that case is correct. If
        // measured, the synthetic trajectory is 90px/1.5s*0.005m/px = 0.30m/s.
        for(const match of after.matchAll(/([\d.]+) m\/s/g)) assert(Number(match[1])>=0.24 && Number(match[1])<=0.36,after)
        if(process.env.VITAL_QA_SCREENSHOTS) {
          await dialog.locator('.vbp-results').scrollIntoViewIfNeeded()
          await page.screenshot({path:path.join(process.env.VITAL_QA_SCREENSHOTS,'bar-path-'+width+'.png')})
        }
        assert.equal(writeRequests.length,0)
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
        await dialog.getByRole('button',{name:'Clear video',exact:true}).click()
        assert.equal(await dialog.locator('video').count(),0)
        assert.equal(await dialog.locator('.vbp-results').count(),0)
        // Unsupported format never opens a decoder; manually marked samples remain available.
        await dialog.getByLabel('Choose training video file').setInputFiles({name:'image.png',mimeType:'image/png',buffer:Buffer.from('invalid')})
        await dialog.getByText('Choose a video no larger than 40 MB.').waitFor()
        assert.equal(await dialog.locator('video').count(),0)
        await dialog.getByLabel('Choose training video file').setInputFiles(fixture)
        await dialog.getByText('Choose the same visible bar or marker point on the frame.').waitFor()
        await area.focus(); await area.press('ArrowRight'); await area.press('Enter')
        await dialog.getByRole('button',{name:'Next frame sample',exact:true}).click()
        await dialog.getByText('Choose the same visible bar or marker point on the frame.').waitFor()
        const t2=parseFloat(await dialog.getByTestId('vbp-time').innerText())
        await mark(170,pos(t2))
        assert.match(await dialog.locator('.vbp-results').innerText(),/2 points/)
        assert(!((await dialog.locator('.vbp-results').innerText()).includes('m/s')))
        await dialog.getByRole('button',{name:'Track motion',exact:true}).click()
        await dialog.getByRole('button',{name:'Stop analysis',exact:true}).click()
        await dialog.getByText('Tracking cancelled. Only accepted points are shown.').waitFor()
        await dialog.getByRole('button',{name:'Clear video',exact:true}).click()
        assert.equal(await dialog.locator('video').count(),0)
        assert.equal(await dialog.locator('.vbp-results').count(),0)
        console.log('PASS '+width+'px, offline actual video, '+status+'; '+after.replace(/\n+/g,' | '))
      } catch(e) {console.error(page.url(),(await page.locator('body').innerText()).slice(-3000));throw e}
      finally {await context.close()}
    }
  } finally {if(browser)await browser.close();fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
