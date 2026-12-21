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
   await source.goto(site+'/#/private-sync')
   await source.getByRole('heading',{name:'Private training sync'}).waitFor({state:'attached'})
   await source.getByText('All synced',{exact:true}).waitFor({state:'attached'})
   await source.goto(site+'/#/wellness')
   await source.getByLabel('Water (ml)').fill('725')
   await source.getByLabel('Notes',{exact:true}).fill('Synthetic owner-only note')
   await source.getByRole('button',{name:'Save day locally',exact:true}).click()
   const server=source.getByRole('region',{name:'Your private wellness server'})
   await server.getByRole('button',{name:'Check server copy',exact:true}).click()
   await server.getByText('There is no server copy for this date.').waitFor()
   await server.getByRole('button',{name:'Send saved day',exact:true}).click()
   await source.getByRole('dialog').getByRole('button',{name:'Send saved day',exact:true}).click()
   await server.getByText('This date was saved on your private server.').waitFor()
   await target.goto(site+'/#/wellness')
   assert.equal(await target.getByLabel('Water (ml)').inputValue(),'')
   const targetServer=target.getByRole('region',{name:'Your private wellness server'})
   await targetServer.getByRole('button',{name:'Check server copy',exact:true}).click()
   await targetServer.getByText('Server copy ready to review.').waitFor()
   assert.equal(await target.getByLabel('Water (ml)').inputValue(),'')
   await targetServer.getByRole('button',{name:'Use server copy',exact:true}).click()
   await target.getByRole('dialog').getByRole('button',{name:'Use server copy',exact:true}).click()
   await targetServer.getByText('Server copy saved on this device.').waitFor()
   assert.equal(await target.getByLabel('Water (ml)').inputValue(),'725')
   assert.equal(await target.locator('textarea[maxlength="1000"]').first().inputValue(),'Synthetic owner-only note')
   await target.reload()
   assert.equal(await target.getByLabel('Water (ml)').inputValue(),'725')
   console.log('PASS: separate real browser sessions, explicit wellness upload/download, no silent overwrite, and saved day after reload')
 } finally {
   if(browser)await browser.close()
   if(child && child.exitCode==null && !child.signalCode) await new Promise(resolve=>{child.once('close',resolve);child.kill()})
   await new Promise(resolve=>proxy.close(resolve))
   fs.rmSync(dir,{recursive:true,force:true})
 }
})().catch(e=>{console.error(e);process.exitCode=1})
