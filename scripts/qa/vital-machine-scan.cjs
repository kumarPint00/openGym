// Run against a local production preview with VITE_VITAL_HOSTED=1. No external or user images.
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const root = process.env.VITAL_QA_URL || 'http://127.0.0.1:4458/'
const opts = {executablePath:process.env.CHROME_BIN, args:process.env.VITAL_QA_SELFSIGNED==='1' ? ['--ignore-certificate-errors'] : []}
;(async()=>{
  const browser=await chromium.launch(opts)
  try {
    for (const width of [390,1440]) {
      const ctx=await browser.newContext({viewport:{width,height:900}})
      const page=await ctx.newPage()
      await ctx.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
      const requests=[]
      page.on('request', r=>requests.push([r.url(),r.method()]))
      try {
        await page.goto(root+'#/explore')
        await page.getByRole('button',{name:'Scan a machine',exact:true}).waitFor()
        await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
        const files=await page.evaluate(async()=>{
          const make=(label,model) => {
            const canvas=document.createElement('canvas')
            canvas.width=1200; canvas.height=700
            const c=canvas.getContext('2d')
            const bg=c.createLinearGradient(0,0,1200,700)
            bg.addColorStop(0,'#252632');bg.addColorStop(.55,'#3f4553');bg.addColorStop(1,'#19222d')
            c.fillStyle=bg;c.fillRect(0,0,1200,700)
            c.translate(160,112);c.rotate(-.045)
            c.fillStyle='#7c8283';c.fillRect(13,16,905,460)
            const plaque=c.createLinearGradient(0,0,870,400)
            plaque.addColorStop(0,'#b4b9b9');plaque.addColorStop(.5,'#eff1ed');plaque.addColorStop(1,'#b2b7b5')
            c.fillStyle=plaque;c.fillRect(0,0,900,445)
            for(let i=0;i<350;i++){
              c.strokeStyle=i%2?'rgba(0,0,0,0.03)':'rgba(255,255,255,0.12)'
              c.beginPath();c.moveTo(0,i*1.25);c.lineTo(900,i*1.25);c.stroke()
            }
            for(const [x,y] of [[20,20],[880,20],[20,425],[880,425]]){
              c.fillStyle='#6b6d78';c.beginPath();c.arc(x,y,9,0,2*Math.PI);c.fill()
            }
            c.font='bold 91px sans-serif';c.textAlign='center';c.fillStyle='#182127';c.fillText(label,450,242)
            c.font='31px sans-serif';c.fillText(model,450,324)
            return canvas.toDataURL('image/jpeg',.83).split(',')[1]
          }
          return [make('LEG PRESS','MODEL LP-38'),make('MODEL 100','TRAINING STATION')]
        })
        if (process.env.OCR_QA_FIXTURES) {
          const fs=require('node:fs'), path=require('node:path')
          fs.mkdirSync(process.env.OCR_QA_FIXTURES,{recursive:true})
          for(const [i,name] of ['leg-press.jpg','unknown-label.jpg'].entries()){
            fs.writeFileSync(path.join(process.env.OCR_QA_FIXTURES,name),Buffer.from(files[i],'base64'))
          }
        }
        // First scan on this profile takes place after network is disabled. Bundled assets must be
        // available through the real service worker, not a mocked recognizer or cached prior result.
        await ctx.setOffline(true)
        await page.getByRole('button',{name:'Scan a machine',exact:true}).click()
        const attach = (picture,label)=>page.getByLabel(label).setInputFiles({
          name:'synthetic-plate.jpg',mimeType:'image/jpeg',buffer:Buffer.from(picture,'base64')
        })
        await attach(files[0],'Choose a label photo')
        await page.getByRole('radio',{name:'Leg press',exact:true}).check({timeout:45000})
        assert.equal(await page.getByRole('button',{name:'Add to a routine',exact:true}).isDisabled(),true)
        const exercise=page.getByRole('radio',{name:/45.*leg press/}).first()
        await exercise.check()
        await page.getByRole('button',{name:'Add to a routine',exact:true}).click()
        const sheet=page.getByRole('dialog')
        await sheet.getByText(/Pick one routine or more/).waitFor()
        await sheet.getByText('New routine',{exact:true}).click()
        await page.getByRole('dialog').getByRole('button',{name:'Add to routine',exact:true}).click()
        await page.waitForURL(u=>/^#\/plan\/r\//.test(u.hash))
        await page.waitForFunction(()=>JSON.parse(localStorage.getItem('gym_state_v1') || '{}').routines?.some(r=>r.ex.some(x=>x.id==='0739')))
        await page.goto(root+'#/explore?tab=machine')
        await attach(files[1],'Take a label photo')
        await page.getByRole('status').filter({hasText:/No supported label/}).waitFor({timeout:45000})
        await page.getByLabel('Machine type',{exact:true}).selectOption('shoulder-press')
        await page.getByRole('radio',{name:/lever shoulder press/i}).first().check()
        await page.getByRole('button',{name:'View exercise',exact:true}).click()
        await page.getByRole('dialog').waitFor()
        const ocr=requests.filter(([u])=>u.includes('/ocr/v1/'))
        assert(ocr.some(([u])=>u.endsWith('/eng.traineddata.gz')))
        assert(ocr.every(([u,m])=>new URL(u).origin===new URL(root).origin && m==='GET'))
        assert(!requests.some(([u,m])=>m==='POST' && u.includes('ocr')))
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        console.log('PASS '+width+'px: Explore, offline JPEG recognition, explicit machine/exercise, add sheet, unsupported label and manual fallback')
      } catch (e) {
        console.error('scan controls:', await page.getByRole('status').allTextContents())
        console.error('scan assets:',requests.filter(([url])=>url.includes('ocr') || url.includes('machine')))
        throw e
      } finally { await ctx.close() }
    }
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
