/* Actual hosted VITAL UI; only synthetic local training. npm run build with VITE_VITAL_HOSTED=1. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const assert=require('node:assert/strict')
const origin=process.env.BASE_URL || 'http://127.0.0.1:4461'
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const daysAgo=n=>{const d=new Date();d.setDate(d.getDate()-n);return iso(d)}
const cfg={id:'0025',sets:3,reps:8,weight:50,prog:'linear',inc:2.5}
const training={unit:'kg',workouts:[1,2].map((n,i)=>({id:'vqa'+i,d:daysAgo(n),rid:'qa',entries:[{id:cfg.id,rid:'qa',target:cfg,sets:Array.from({length:3},()=>({w:50,r:8,done:true,rir:1}))}]})),weighIn:false,previewStart:false,restSec:45,week:{0:['qa'],1:['qa'],2:['qa'],3:['qa'],4:['qa'],5:['qa'],6:['qa']},routines:[{id:'qa',name:'QA press',ex:[cfg]}]}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE || undefined,args:['--no-sandbox']})
 try{
  for(const width of [390,1440]){
   const ctx=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'})
   const p=await ctx.newPage()
   const errors=[]; p.on('pageerror',e=>errors.push(e.message))
   const route=path=>p.goto(origin+'/#/'+path)
   const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')))
   try{
    await p.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
    await route('settings/data')
    await p.getByLabel('Choose combined VITAL backup').setInputFiles({name:'review.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'vital-local-backup',version:1,wellness:{},training}))})
    await p.getByRole('button',{name:'Restore and merge',exact:true}).click()
    await p.getByText(/VITAL backup restored/).waitFor()
    await route('plan/r/qa')
    await p.locator('[data-row-open]').first().click()
    await p.getByText('Effort gate',{exact:true}).click()
    await p.getByText('RIR 2+ / RPE 8 or less',{exact:true}).click()
    await p.getByRole('button',{name:'Save',exact:true}).click()
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem('gym_state_v1')).routines.find(r=>r.id==='qa').ex[0].effortGateRir===2)
    await route('you')
    const section=p.locator('section').filter({has:p.getByRole('heading',{name:'Weekly training review'})})
    for(const n of [1,2]){
     await section.getByLabel('Workout day',{exact:true}).selectOption(daysAgo(n))
     for(const [label,v] of [['Muscle pump','3'],['Soreness','4'],['Joint discomfort','1']])await section.getByLabel(label,{exact:true}).selectOption(v)
     await section.getByRole('button',{name:'Save training feedback'}).click()
    }
    assert.equal((await state()).dayForm['volume-review:'+daysAgo(1)].volumeFeedback.sore,4)
    await section.getByRole('button',{name:'Preview and confirm reduction'}).click()
    await p.getByRole('button',{name:'Apply reviewed sessions'}).click()
    await p.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('gym_state_v1')).sessionTargets||{}).some(x=>x.vitalVolumeReview && !x.off))
    let s=await state()
    assert.equal(Object.values(s.sessionTargets).filter(x=>x.vitalVolumeReview&&!x.off).length,7)
    assert.equal(s.routines.find(r=>r.id==='qa').ex[0].sets,3)
    assert.equal(s.workouts.length,2)
    await p.getByRole('button',{name:'Undo',exact:true}).click()
    await p.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('gym_state_v1')).sessionTargets||{}).every(x=>!x.vitalVolumeReview || x.off))
    await p.reload()
    assert.equal((await state()).routines.find(r=>r.id==='qa').ex[0].effortGateRir,2)
    assert.equal((await state()).dayForm['volume-review:'+daysAgo(2)].volumeFeedback.sore,4)
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    assert.deepEqual(errors,[])
    console.log('PASS '+width+'px: effort gate settings, actual backup import, two dated ratings, reviewed seven-day targets, safe undo, persistent feedback.')
   }catch(e){console.error((await p.locator('body').innerText().catch(()=>'' )).slice(-5000));throw e}
   finally{await ctx.close()}
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
