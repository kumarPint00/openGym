const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const origin=process.env.BASE_URL||'http://127.0.0.1:4466'
const daysAgo=n=>{const d=new Date();d.setDate(d.getDate()-n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const cfg={id:'0025',sets:3,reps:8,weight:50,prog:'triple',inc:2.5,repsMin:6,setsMax:5}
const squat={...cfg,id:'0043'}
const days=[13,11,6,4].map(daysAgo)
const training={unit:'kg',workouts:days.map((d,i)=>({id:'w'+i,d,rid:'qa',entries:[cfg,squat].map(c=>({id:c.id,rid:'qa',target:c,sets:Array.from({length:3},()=>({w:50,r:8,done:true,rir:1}))}))})),week:{1:['qa'],3:['qa']},routines:[{id:'qa',name:'QA press',ex:[cfg,squat]}],dayForm:Object.fromEntries([...days.flatMap(d=>['chest','quadriceps'].map(m=>['mesocycle-feedback:'+d+':'+m,{volumeFeedback:{pump:1,sore:1,jointPain:1},_ts:1}])),['mesocycle-policy',{mesocycle:{enabled:true,start:daysAgo(14),groups:{chest:{min:12,max:16},quadriceps:{min:12,max:16}},weeks:4},_ts:1}]])}
;(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined,args:['--no-sandbox']});try{
 const ctx=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:'block'}),p=await ctx.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
 await p.goto(origin+'/#/settings/data')
 await p.getByLabel('Choose combined VITAL backup').setInputFiles({name:'review.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'vital-local-backup',version:1,wellness:{},training}))})
 await p.getByRole('button',{name:'Restore and merge',exact:true}).click()
 await p.getByText(/VITAL backup restored/).waitFor()
 await p.goto(origin+'/#/plan/r/qa')
 await p.locator('[data-row-open]').first().click()
 await p.getByText('Effort gate',{exact:true}).click()
 await p.getByText('RIR 2+ / RPE 8 or less',{exact:true}).click()
 await p.getByRole('button',{name:'Save',exact:true}).click()
 await p.goto(origin+'/#/you')
 const section=p.getByRole('region',{name:'Mesocycle regulation'})
 await section.getByText('Latest automatic change').waitFor()
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')))
 const latest=Object.entries((await state()).dayForm).find(([k])=>k.startsWith('mesocycle-review:'))[1].review
 assert.equal(latest.adjustments.length,2)
 assert.equal(new Set(latest.adjustments.map(c=>c.exercise)).size,2)
 await section.getByRole('button',{name:'Undo mesocycle change'}).click()
 await section.getByText('Mesocycle change undone',{exact:true}).waitFor()
 await p.reload()
 await section.getByText('Mesocycle change undone',{exact:true}).waitFor()
 await section.getByRole('button',{name:'Save with automatic adjustment off'}).click()
 await section.getByText(/Automatic adjustment off/).waitFor()
 await section.getByLabel('Add muscle focus').selectOption('biceps')
 await section.getByRole('button',{name:'Add muscle',exact:true}).click()
 await section.getByRole('button',{name:'Save with automatic adjustment off'}).click()
 assert.equal(Object.keys((await state()).dayForm['mesocycle-policy'].mesocycle.groups).length,3)
 assert.deepEqual(errors,[])
 console.log('PASS 390px: triple effort gate, independent muscle history, two automatic dated changes, persistent batch undo, disable, add a muscle landmark.')
 await ctx.close()
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
