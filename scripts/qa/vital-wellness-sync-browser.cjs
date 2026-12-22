// Local, disposable self-hosted QA: loopback listener, synthetic password accounts.
const assert = require('node:assert/strict')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const http = require('node:http')
const { spawn } = require('node:child_process')
const { pipeline } = require('node:stream')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const root = path.resolve(__dirname,'../..')
const dist = path.resolve(process.env.VITAL_SYNC_DIST || path.join(root,'frontend/dist'))
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'}
const listen = server => new Promise((resolve,reject)=>{
 server.once('error',reject)
 server.listen(0,'127.0.0.1',()=>resolve(server.address().port))
})
;(async()=>{
 const dir = fs.mkdtempSync(path.join(os.tmpdir(),'vital-private-browser-'))
 let child, browser, apiPort
 const proxy = http.createServer((req,res)=>{
   const u = new URL(req.url,'http://localhost')
   if (u.pathname.startsWith('/api/')) {
     const q = http.request({hostname:'127.0.0.1',port:apiPort,path:req.url,method:req.method,headers:req.headers},r=>{
       res.writeHead(r.statusCode,r.headers)
       r.pipe(res)
     })
     q.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end()})
     req.pipe(q)
     return
   }
   const file=path.resolve(dist,'.'+(u.pathname==='/'?'/index.html':u.pathname))
   if(!file.startsWith(dist+'/')){res.writeHead(404);res.end();return}
   fs.stat(file,(e,st)=>{
      if(e||!st.isFile()){res.writeHead(404);res.end();return}
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':st.size})
      pipeline(fs.createReadStream(file),res,()=>{})
   })
 })
 try {
   const port=await listen(proxy), site='http://127.0.0.1:'+port
   child=spawn(process.execPath,['server.js'],{cwd:path.join(root,'api'),env:{
     ...process.env, PORT:'0', LISTEN_HOST:'127.0.0.1', RP_ID:'127.0.0.1', ORIGIN:site,
     DATA_DIR:dir, PASSWORD_LOGIN:'1', INVITE_ONLY:'0', VITAL_WELLNESS_SYNC:'1', AUDIT_LOG:'0',
   }})
   apiPort=await new Promise((resolve,reject)=>{
     let log=''
     const timer=setTimeout(()=>reject(new Error(log)),15000)
     const out=c=>{ log+=c; const match=log.match(/gym-api on :(\d+)/);if(match){clearTimeout(timer);resolve(+match[1])} }
     child.stdout.on('data',out);child.stderr.on('data',out)
     child.once('exit',()=>{clearTimeout(timer);reject(new Error(log))})
   })
   browser=await chromium.launch({executablePath:process.env.CHROME_BIN})
   const a=await browser.newContext({viewport:{width:390,height:844}}), b=await browser.newContext({viewport:{width:390,height:844}})
   for(const ctx of [a,b])await ctx.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
   const c={name:'Private VITAL QA',password:'synthetic-journal-password-9273!'}
   for (const [ctx,mode] of [[a,'register'],[b,'login']]) {
     const r=await ctx.request.post(site+'/api/'+mode+'/password',{data:c,headers:{Origin:site}})
     assert(r.ok(),await r.text())
   }
   const source=await a.newPage(), target=await b.newPage()
   for(const page of [source,target]) await page.goto(site+'/#/wellness')
   const region=page=>page.getByRole('region',{name:'Your private wellness server'})
   const enable=async page=>{
     await region(page).getByRole('button',{name:'Enable two-way sync',exact:true}).click()
     await page.getByRole('dialog').getByRole('button',{name:'Enable two-way sync',exact:true}).click()
     await region(page).getByRole('button',{name:'Turn off two-way sync',exact:true}).waitFor()
   }
   const save=async page=>page.getByRole('button',{name:'Save day locally',exact:true}).click()
   const synced=async page=>region(page).getByText('Sync status: synced',{exact:true}).waitFor({timeout:30000})
   const sync=async page=>{await region(page).getByRole('button',{name:'Sync now',exact:true}).click();await synced(page)}
   const fieldValue=async(page,label,value)=>{const input=label==='Notes'?page.locator('textarea[maxlength="1000"]').first():page.getByLabel(label,{exact:true});await input.evaluate((el,v)=>new Promise((resolve,reject)=>{let n=0;const tick=()=>el.value===v?resolve():++n>300?reject(Error('Expected '+v+', got '+el.value)):setTimeout(tick,100);tick()}),value)}
   await source.getByLabel('Water (ml)').fill('725');await save(source)
   await enable(source);await synced(source)
   await enable(target);await synced(target)
   assert.equal(await target.getByLabel('Water (ml)').inputValue(),'725')
   await a.setOffline(true)
   await source.getByLabel('Water (ml)').fill('975');await save(source)
   await target.getByLabel('Notes',{exact:true}).fill('Separate device edit');await save(target)
   await sync(target)
   await a.setOffline(false);await sync(source)
   await sync(target)
   await fieldValue(target,'Water (ml)','975')
   await fieldValue(source,'Notes','Separate device edit')
   await target.reload();await synced(target)
   await fieldValue(target,'Water (ml)','975')
   // Both edit same field while offline. Reconnect source first, then target.
   await a.setOffline(true);await b.setOffline(true)
   await source.getByLabel('Water (ml)').fill('1100');await save(source)
   await target.getByLabel('Water (ml)').fill('1300');await save(target)
   await a.setOffline(false);await sync(source)
   await b.setOffline(false)
   await region(target).getByRole('button',{name:'Sync now',exact:true}).click()
   await region(target).getByText(/Sync status: conflict/).waitFor({timeout:30000})
   assert.equal(await target.getByLabel('Water (ml)').inputValue(),'1300')
   await region(target).getByRole('button',{name:'Check server copy',exact:true}).click()
   await region(target).getByText('Server copy ready to review.').waitFor()
   await region(target).getByText('Review server copy',{exact:true}).click()
   await region(target).getByText(/Water: 1100 ml/).waitFor()
   await region(target).getByRole('button',{name:'Use server copy',exact:true}).click()
   await target.getByRole('dialog').getByRole('button',{name:'Use server copy',exact:true}).click()
   await sync(target)
   assert.equal(await target.getByLabel('Water (ml)').inputValue(),'1100')
   console.log('PASS: real two-account-session opt-in, two-way sync, offline independent field merge, durable reopen, same-field conflict preserved and explicit resolution')
 } finally {
   if(browser)await browser.close()
   if(child && child.exitCode==null && !child.signalCode) await new Promise(resolve=>{child.once('close',resolve);child.kill()})
   await new Promise(resolve=>proxy.close(resolve))
   fs.rmSync(dir,{recursive:true,force:true})
 }
})().catch(e=>{console.error(e);process.exitCode=1})
