// Real browser camera pipeline using Chrome's deterministic virtual camera with Y4M source.
// No actual user's camera or media; no mocked tracking algorithm. Requires local ffmpeg.
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawnSync}=require('node:child_process')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const W=320,H=240,FPS=24,SEC=18
const guided=process.env.VITAL_QA_GUIDED==='1'
const ID=guided?'2224':'0025'
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'vital-camera-reps-')),fixture=path.join(tmp,'camera.y4m')
const frames=Buffer.alloc(W*H*3*FPS*SEC)
function pos(t){const active=t-6;return active<0||active>=6?160:160-90*(1-Math.abs((active%3)/1.5-1))}
for(let f=0;f<FPS*SEC;f++){
  const v=160-pos(f/FPS),y=guided?Math.round(160-v*8/9):Math.round(pos(f/FPS)),x=guided?Math.round(170+v*8/9):170,base=f*W*H*3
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
      await context.addInitScript(id=>{
        localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}')
        localStorage.setItem('gym_guest','1')
        if(!localStorage.getItem('gym_state_v1'))localStorage.setItem('gym_state_v1',JSON.stringify({unit:'kg',week:{},workouts:[],routines:[],active:{id:'qa-camera-reps',d:'2026-12-22',name:'Synthetic marker workout',start:Date.now(),cur:0,entries:[{id,target:{sets:2,reps:8,weight:60},sets:[{w:60,r:8,done:false},{w:60,r:8,done:false}]}]}}))
      },ID)
      const page=await context.newPage();page.setDefaultTimeout(15000)
      const writes=[];page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))writes.push(r.url())})
      try{
        await page.goto((process.env.VITAL_QA_URL||'http://127.0.0.1:4492/')+'#/library')
        if(guided)await page.getByPlaceholder('Search…').fill('sled 45 degrees leg press')
        await page.getByRole('button',{name:guided?/^sled 45 degrees leg press/i:/^barbell bench press/i}).first().click()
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
        if(guided){
          await dialog.getByLabel('Stroke start',{exact:true}).check()
          await mark(170,160);await mark(250,80)
          await dialog.getByLabel('I marked the expected full straight stroke from start to turn.').check()
        }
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
        assert.match(result,guided?/Peak sampled stroke speed/:/Peak sampled vertical speed/)
        const cm=Number(result.match(guided?/Projected stroke range: [\d.]+ px \(([\d.]+) cm\)/:/Vertical range: [\d.]+ px \(([\d.]+) cm\)/)[1]);assert(guided?cm>=54&&cm<=59:cm>=43&&cm<=47,result)
        const peak=Number(result.match(guided?/Peak sampled stroke speed: ([\d.]+) m\/s/:/Peak sampled vertical speed: ([\d.]+) m\/s/)[1]);assert(guided?peak>=0.3&&peak<=0.47:peak>=0.24&&peak<=0.37,result)
        const rows=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active.entries[0].sets)
        assert.deepEqual((await rows()).map(r=>[r.w,r.r,r.done]),[[60,8,false],[60,8,false]])
        assert.equal(await dialog.getByLabel('Reviewed repetitions').inputValue(),'2')
        const use=dialog.getByRole('button',{name:'Use reviewed reps',exact:true})
        assert.equal(await use.isDisabled(),true)
        await dialog.getByLabel('This capture is of the displayed exercise and set, and I checked the repetition estimate.').check()
        await use.click()
        await page.waitForFunction(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active.entries[0].sets[0].r===2)
        assert.deepEqual((await rows()).map(r=>[r.w,r.r,r.done]),[[60,2,false],[60,8,false]])
        assert.equal(writes.length,0)
        await context.setOffline(false);await page.reload();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('gym_state_v1')).active.entries[0].sets[0].r===2)
        assert.deepEqual((await rows()).map(r=>[r.w,r.r,r.done]),[[60,2,false],[60,8,false]])
        console.log('PASS '+width+'px '+(guided?'guided diagonal rail':'vertical barbell')+' live calibrated camera: two candidate reps safely prefilled matching first row only, no completion or network writes, durable reload')
      }catch(e){console.error(await page.locator('body').innerText().catch(()=>''));throw e}
      finally{await context.close();await browser.close()}
    }
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
