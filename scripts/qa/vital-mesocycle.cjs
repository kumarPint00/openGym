const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const origin=process.env.BASE_URL||'http://127.0.0.1:4466'
const daysAgo=n=>{const d=new Date();d.setDate(d.getDate()-n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const cfg={id:'0025',sets:3,reps:8,weight:50,prog:'triple',inc:2.5,repsMin:6,setsMax:5}
const days=[13,11,6,4].map(daysAgo)
const training={unit:'kg',workouts:days.map((d,i)=>({id:'w'+i,d,rid:'qa',entries:[{id:cfg.id,rid:'qa',target:cfg,sets:Array.from({length:3},()=>({w:50,r:8,done:true,rir:1}))}]})),week:{1:['qa'],3:['qa']},routines:[{id:'qa',name:'QA press',ex:[cfg]}],dayForm:Object.fromEntries([...days.map(d=>['volume-review:'+d,{volumeFeedback:{pump:1,sore:1,jointPain:1},_ts:1}]),['mesocycle-policy',{mesocycle:{enabled:true,start:daysAgo(14),muscle:'chest',min:12,max:16,weeks:4},_ts:1}]])}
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
 await section.getByRole('button',{name:'Undo mesocycle change'}).click()
 await section.getByText('Mesocycle change undone',{exact:true}).waitFor()
 await p.reload()
 await section.getByText('Mesocycle change undone',{exact:true}).waitFor()
 await section.getByRole('button',{name:'Save with automatic adjustment off'}).click()
 await section.getByText(/Automatic adjustment off/).waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS 390px: triple effort gate, imported prior weeks, automatic dated change, persistent undo, disable.')
 await ctx.close()
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
