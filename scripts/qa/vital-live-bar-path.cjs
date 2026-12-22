// Real browser camera pipeline using Chrome's deterministic virtual camera with Y4M source.
// No actual user's camera or media; no mocked tracking algorithm. Requires local ffmpeg.
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawnSync}=require('node:child_process')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const W=320,H=240,FPS=24,SEC=18
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'vital-live-camera-')),fixture=path.join(tmp,'camera.y4m')
const frames=Buffer.alloc(W*H*3*FPS*SEC)
function pos(t){const active=t-6;return active<0||active>=6?160:160-90*(1-Math.abs((active%3)/1.5-1))}
for(let f=0;f<FPS*SEC;f++){
  const y=Math.round(pos(f/FPS)),x=170,base=f*W*H*3
  frames.fill(15,base,base+W*H*3)
  function fill(x0,y0,x1,y1,v){for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++)frames.fill(v,base+(j*W+i)*3,base+(j*W+i)*3+3)}
  fill(21,30,23,130,180);fill(17,28,27,32,220);fill(17,128,27,132,220)
  fill(x-7,y-7,x+7,y+7,95);fill(x-7,y-7,x-1,y-1,245);fill(x+2,y+3,x+7,y+7,245)
}
const ff=spawnSync(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',W+'x'+H,'-r',''+FPS,'-i','pipe:0','-pix_fmt','yuv420p','-f','yuv4mpegpipe','-y',fixture],{input:frames})
assert.equal(ff.status,0,String(ff.stderr))
;(async()=>{
  try{
    for(const width of [390,1440]){
      const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+fixture]})
      const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',permissions:['camera']})
      await context.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
      const page=await context.newPage();page.setDefaultTimeout(15000)
      const writes=[];page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))writes.push(r.url())})
      try{
        await page.goto((process.env.VITAL_QA_URL||'http://127.0.0.1:4492/')+'#/library')
        await page.getByRole('button',{name:/^barbell bench press/i}).first().click()
        await page.getByRole('button',{name:'Analyze bar path & tempo',exact:true}).click()
        const dialog=page.getByRole('dialog').last()
        await dialog.getByRole('button',{name:'Live camera tracking',exact:true}).click()
        await context.setOffline(true)
        await dialog.getByRole('button',{name:'Open live camera',exact:true}).click()
        await dialog.getByRole('button',{name:'Freeze frame and mark bar',exact:true}).waitFor()
        const actual=await dialog.locator('video').evaluate(v=>{
          window.__qaTracks=v.srcObject.getTracks()
          return {video:v.srcObject.getVideoTracks().length,audio:v.srcObject.getAudioTracks().length,width:v.videoWidth,height:v.videoHeight}
        })
        assert.equal(actual.video,1);assert.equal(actual.audio,0)
        await dialog.getByRole('button',{name:'Freeze frame and mark bar',exact:true}).click()
        const area=dialog.getByRole('button',{name:/Frozen camera frame/})
        await area.waitFor()
        const mark=async(x,y)=>{await area.scrollIntoViewIfNeeded();const b=await area.boundingBox();await area.click({position:{x:x/W*b.width,y:y/H*b.height}})}
        await dialog.getByLabel('Reference point A',{exact:true}).check()
        await mark(22,30);await mark(22,130)
        await dialog.getByText('Optional distance calibration',{exact:true}).click()
        await dialog.getByLabel('Known reference length (cm)').fill('50')
        await dialog.getByLabel('The known reference is in the bar plane and the camera is fixed.').check()
        await mark(170,160)
        await dialog.getByText('Target ready. Keep the bar in view at the marked position until you start live tracking.').waitFor()
        await dialog.getByRole('button',{name:'Start live tracking',exact:true}).click()
        await dialog.getByTestId('vbp-reps').filter({hasText:/2 candidate reps/}).waitFor({timeout:24000})
        await dialog.getByRole('button',{name:'Stop live tracking',exact:true}).click()
        await dialog.getByText('Live tracking stopped. Review the accepted samples.').waitFor()
        assert.equal(await page.evaluate(()=>window.__qaTracks.every(t=>t.readyState==='ended')),true)
        await dialog.getByLabel('I checked that the recorded points follow the same bar marker.').check()
        let result=await dialog.locator('.vbp-results').innerText()
        assert.match(result,/2 candidate reps/)
        assert.match(result,/Peak sampled vertical speed/)
        const cm=Number(result.match(/Vertical range: [\d.]+ px \(([\d.]+) cm\)/)[1]);assert(cm>=43&&cm<=47,result)
        const peak=Number(result.match(/Peak sampled vertical speed: ([\d.]+) m\/s/)[1]);assert(peak>=0.24&&peak<=0.37,result)
        await dialog.getByLabel('Sample preview',{exact:true}).fill('0')
        await dialog.getByRole('button',{name:'Clear live analysis',exact:true}).click()
        assert.equal(await dialog.locator('.vbp-results').count(),0)
        // Permission only on explicit open, and Back ends an active camera stream.
        await dialog.getByRole('button',{name:'Open live camera',exact:true}).click()
        await dialog.getByRole('button',{name:'Freeze frame and mark bar',exact:true}).waitFor()
        await dialog.locator('video').evaluate(v=>{window.__qaTracks=v.srcObject.getTracks()})
        await dialog.getByRole('button',{name:'Use a recorded clip instead',exact:true}).click()
        await dialog.getByRole('button',{name:'Choose training video',exact:true}).waitFor()
        assert.equal(await page.evaluate(()=>window.__qaTracks.every(t=>t.readyState==='ended')),true)
        assert.equal(writes.length,0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
        console.log('PASS '+width+'px; actual getUserMedia fake camera '+actual.width+'x'+actual.height+', no audio, offline, stopped/released; '+result.replace(/\n+/g,' | '))
      }catch(e){console.error(await page.locator('body').innerText().catch(()=>''));throw e}
      finally{await context.close();await browser.close()}
    }
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
