// Synthetic phone-width visual regression. No user records or external network.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const base=process.env.BASE_URL||'http://127.0.0.1:4482/'
const out=process.env.VITAL_VISUAL_OUT
const variants=[{width:320,height:740,text:'default',theme:'dark'},{width:360,height:800,text:'default',theme:'dark'},{width:393,height:852,text:'default',theme:'dark'},{width:430,height:932,text:'default',theme:'dark'},{width:360,height:800,text:'largest',theme:'dark'},{width:320,height:740,text:'largest',theme:'dark'},{width:393,height:852,text:'largest',theme:'light'},{width:1440,height:900,text:'default',theme:'dark'}]
const routes=[['home','home'],['desk','workout'],['programmes','explore?tab=programmes'],['exercise','explore'],['equipment','explore?browse=equipment'],['coach','explore?tab=coaches'],['library','saved'],['you','you'],['exercise-catalogue','library'],['settings','settings'],['stats','stats'],['muscles','muscles'],['planner','plan']]
;(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true})
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--use-gl=angle','--use-angle=swiftshader']})
 try{
 for(const v of variants){
  const page=await browser.newPage({viewport:{width:v.width,height:v.height},deviceScaleFactor:1,isMobile:v.width<600,hasTouch:v.width<600,reducedMotion:'reduce',serviceWorkers:'block'})
  const stamp=`${v.width}-${v.text}-${v.theme}`, errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort())
  await page.addInitScript(v=>{
    localStorage.setItem('gym_guest','1');localStorage.setItem('gym_seen_version','1.4.7');localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}')
    localStorage.setItem('gym_display',JSON.stringify({text:v.text,motion:'less'}))
    if(!localStorage.getItem('gym_state_v1')){
      const now=Date.now(),d=new Date().toLocaleDateString('en-CA')
      const record=(id,name,offset,ex)=>({id,name,d,start:now-offset-25*60000,end:now-offset,entries:ex.map(id=>({id,sets:[{w:65,r:10,done:true},{w:65,r:10,done:true},{w:65,r:10,done:true}]})),prs:['0025']})
      localStorage.setItem('gym_state_v1',JSON.stringify({theme:v.theme,accent:'lime',unit:'kg',workouts:[record('qa-1','Upper body QA',120000,['0025','0027','0405']),record('qa-2','Evening QA',60000,['0025','0027']),record('qa-3','Lower body QA',3600000,['0043','0463'])],routines:[],week:{},dayPlan:{},weighIn:false,previewStart:false,restSec:0,seasonal:{christmas:'off',halloween:'off'}}))
    }
  },v)
  async function shot(label,el){if(!out||!(v.width===360||v.width===393||v.width===320&&v.text==='largest'))return;if(el)await el.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,stamp+'-'+label+'.png')})}
  async function validate(label,{nav=true}={}){
   const result=await page.evaluate(()=>{
     const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
     return {viewport:innerWidth,document:document.documentElement.scrollWidth,
      nav:[...document.querySelectorAll('#tabbar button')].map(e=>({label:e.innerText,icon:!!e.querySelector('svg path,svg circle,svg rect'),width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right,left:e.getBoundingClientRect().left})),
      rails:[...document.querySelectorAll('.vital-programme-rail')].filter(visible).map(e=>({width:e.clientWidth,scroll:e.scrollWidth,cards:[...e.children].map(c=>c.getBoundingClientRect().width)})),
      clips:[...document.querySelectorAll('.vital-programme-tile-meta h3,.vital-programme-kind,.vital-recovery-name,.vth-insight-links .btn,.vital-profile-counts > div,.vital-you-tabs button,.vital-browse-tile b,.vth-metric strong')].filter(visible).filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>({text:e.innerText,client:e.clientWidth,scroll:e.scrollWidth})),
      coverCollisions:[...document.querySelectorAll('.vital-programme-art')].filter(visible).filter(e=>{const mark=e.querySelector('.vital-programme-mark'),art=e.querySelector('.vital-programme-art-image,.vital-programme-art-fallback');if(!mark||!art)return false;const a=mark.getBoundingClientRect(),b=art.getBoundingClientRect();return !(a.bottom<=b.top+1||a.top>=b.bottom-1||a.right<=b.left+1||a.left>=b.right-1)}).map(e=>e.innerText),
      recovery:[...document.querySelectorAll('.vital-recovery-details li')].filter(visible).map(e=>({name:e.querySelector('strong')?.innerText,eta:e.querySelector('.vital-recovery-eta')?.innerText,width:e.clientWidth,scroll:e.scrollWidth})),
      scale:getComputedStyle(document.documentElement).fontSize}
   })
   assert.ok(result.document<=result.viewport+1,stamp+' '+label+' page overflow '+JSON.stringify(result))
   if(nav){assert.equal(result.nav.length,5,stamp+' '+label+' five tabs');assert.ok(result.nav.every(x=>x.icon&&x.width>35&&x.left>=-1&&x.right<=result.viewport+1),stamp+' navigation '+JSON.stringify(result.nav))}
   for(const r of result.rails){assert.ok(r.cards.every(w=>w>=Math.min(r.width-4,160)),stamp+' compressed programme cards '+JSON.stringify(r));if(r.cards.length>=4)assert.ok(r.scroll>r.width+30,stamp+' shelf must scroll '+JSON.stringify(r))}
   assert.ok(!result.clips.length,stamp+' clipped prominent text '+JSON.stringify(result.clips))
   assert.ok(!result.coverCollisions.length,stamp+' cover text collides with thumbnail '+JSON.stringify(result.coverCollisions))
   assert.ok(result.recovery.every(r=>r.name&&r.eta&&r.scroll<=r.width+1),stamp+' recovery rows '+JSON.stringify(result.recovery))
   console.log('PASS',stamp,label,JSON.stringify({scale:result.scale,rails:result.rails.map(r=>[Math.round(r.width),r.scroll,r.cards.map(Math.round)]),rows:result.recovery.length}))
  }
  try{
    for(const [label,route] of routes){
      await page.goto(base+'#/'+route);await page.waitForTimeout(200);await page.locator('#tabbar').waitFor({timeout:18000}); await page.evaluate(()=>scrollTo(0,0))
      if(label==='programmes')await page.getByRole('list',{name:'Lift technique',exact:true}).waitFor({state:'visible',timeout:25000})
      await validate(label);await shot(label)
      if(label==='desk'){
        const recovery=page.locator('.vth-insights.card')
        await shot('recovery',recovery);const review=page.getByRole('button',{name:'Workout analysis',exact:true}).first()
        await review.click();await page.getByRole('dialog').waitFor();await validate('workout-analysis');await shot('workout-analysis');await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).first().click()
      }
      if(label==='programmes'){
        const rail=page.getByRole('list',{name:'Lift technique',exact:true})
        await shot('technique-rail',rail)
        assert.ok(await rail.evaluate(e=>{e.scrollLeft=e.scrollWidth;return e.scrollWidth>e.clientWidth}))
        await page.waitForFunction(()=>[...document.querySelectorAll('.vital-programme-rail')].some(e=>e.scrollLeft>0))
        const last=rail.locator('button').last();await last.click();await page.locator('.vital-premium-preview').waitFor();await validate('programme-preview');await shot('programme-preview',page.locator('.vital-premium-preview'))
      }
      if(label==='you'){
        for(const tab of ['Exercises','Measures','History']){
          await page.locator('.vital-you-tabs').getByRole('button',{name:tab,exact:true}).click();await validate('you-'+tab);await shot('you-'+tab)
        }
      }
    }
    await page.goto(base+'#/workout');await page.getByRole('button',{name:'Start another session',exact:true}).click();await page.getByRole('button',{name:'Finish',exact:true}).waitFor();await validate('active-workout',{nav:false});await shot('active-workout')
    const picker=page.getByRole('button',{name:/Add exercise/i}).first();if(await picker.count()){await picker.click();await page.getByRole('dialog').waitFor();await validate('exercise-picker',{nav:false});await shot('exercise-picker')}
    assert.deepEqual(errors,[],stamp+' browser errors')
  }catch(e){if(out)await page.screenshot({path:path.join(out,stamp+'-error.png')}).catch(()=>{});throw e}
  finally{await page.close()}
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
