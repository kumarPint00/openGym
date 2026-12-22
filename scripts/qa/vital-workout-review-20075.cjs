// Real Chromium local-hosted acceptance. Synthetic records only.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const base=process.env.BASE_URL||'http://127.0.0.1:4588/'
;(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
try {
for(const width of [320,390,1440]) {
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'})
 const aiRequests=[];const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*', r=>{const url=new URL(r.request().url());if(/^\/api\/(?:coach|ai|chat)(?:\/|$)/.test(url.pathname)) aiRequests.push(url.pathname);return url.origin===new URL(base).origin?r.continue():r.abort()})
 await page.addInitScript(()=>{localStorage.setItem('gym_guest','1');localStorage.setItem('gym_seen_version','1.4.7');localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}');if(!localStorage.getItem('gym_state_v1')){const now=new Date(),d=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');let session=(id,name,w,offset)=>({id,name,d,start:+now-offset-60001,end:+now-offset,entries:[{id:'0025',planned:{sets:2,reps:8},sets:[{w,r:8,done:true},{w,r:8,done:false}]}],prs:['0025']});localStorage.setItem('gym_state_v1',JSON.stringify({unit:'kg',workouts:[session('a','Earlier QA press',20,120000),session('b','Current QA press',25,0)],routines:[],week:{},dayPlan:{},weighIn:false,previewStart:false,seasonal:{christmas:'off',halloween:'off'}}))}})
 page.setDefaultTimeout(18000)
 try {
  await page.goto(base+'#/workout');let desk=page.locator('.vital-training-desk');await desk.locator('.vth-history-row').first().waitFor()
  const workoutsBefore=await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('gym_state_v1')).workouts))
  const exact=desk.locator('article').filter({has:page.getByRole('button',{name:/Current QA press/})}); await exact.getByRole('button',{name:'Workout analysis',exact:true}).click()
  let review=page.locator('.vital-workout-review');await review.getByText('Offline · Rule-based review',{exact:false}).waitFor()
  const body=await review.innerText();for(const term of ['Current QA press','Session highlights','Earlier QA press','200 kg','160 kg','1/2 planned sets reached 8 reps.','Next logging tip','No AI request'])assert.ok(body.includes(term),term+': '+body)
  const fit=await review.evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth,over:[...e.querySelectorAll('*')].filter(x=>x.getBoundingClientRect().right>e.getBoundingClientRect().right+1).map(x=>[x.className,x.tagName,x.getBoundingClientRect().width,x.textContent.slice(0,90)])}));assert.ok(fit.scroll<=fit.width+1,JSON.stringify(fit));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await review.getByRole('button',{name:'Close',exact:true}).last().click();await review.waitFor({state:'detached'})
  await desk.locator('section.vth-insights').getByRole('button',{name:'Workout analysis',exact:true}).click();await review.getByText('Earlier QA press',{exact:false}).waitFor();await review.getByRole('button',{name:'Close',exact:true}).last().click()
  await page.goto(base+'#/home');await page.reload();const first=page.locator('.vital-home-workout').filter({has:page.getByRole('button',{name:/Earlier QA press/})});await first.getByRole('button',{name:'Workout analysis',exact:true}).click();await review.getByText(/No earlier workout with the same completed exercise mix/).waitFor()
  assert.equal(await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('gym_state_v1')).workouts)),workoutsBefore)
  assert.deepEqual(aiRequests,[]);assert.deepEqual(errors,[])
  console.log('PASS '+width+': exact row review, offline highlights and prior comparable workout, insights entry, Home baseline, no AI requests or history mutation')
 }catch(e){console.error(width,page.url(),(await page.locator('body').innerText().catch(()=>'' )).slice(-3500));throw e}finally{await page.close()}
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
