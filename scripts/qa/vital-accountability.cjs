/* Run after wiring /accountability and the You link, against a disposable self-hosted VITAL instance. */
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const url = process.env.VITAL_QA_URL || 'http://127.0.0.1:4453/'
const sleep = ms => new Promise(r => setTimeout(r,ms))
;(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN})
  try {
    for (const width of [390,1440]) {
      const suffix = ' QA ' + width + ' ' + Date.now()
      const contexts=[]
      async function person(name) {
        const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'})
        contexts.push(context)
        await context.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'))
        const signup=await context.request.post(url+'api/register/password',{data:{name,password:'qa-synthetic-password-4321!'}})
        assert(signup.ok(),await signup.text())
        const page=await context.newPage()
        await page.goto(url+'#/you')
        await page.getByRole('link',{name:/Accountability partners/}).click()
        await page.waitForURL('**/#/accountability')
        assert.equal(await page.locator('h1').filter({hasText:'Accountability partners'}).textContent(), 'Accountability partners')
        await page.getByRole('button',{name:'Generate code',exact:true}).waitFor()
        return page
      }
      try {
        const alpha = 'Alpha'+suffix, bravo = 'Bravo'+suffix
        const a=await person(alpha), b=await person(bravo)
        const personCard = (p,name) => p.locator('article').filter({has:p.getByRole('heading',{name,exact:true})})
        await b.getByRole('button',{name:'Generate code',exact:true}).click()
        const code=await b.getByLabel('Your private invitation code').inputValue()
        await a.getByLabel('Their private invitation code').fill(code)
        // No date or workout details are transmitted.
        const snapshotData=[]
        a.on('request', r=>{ if (r.url().endsWith('/api/vital/accountability') && r.method()==='POST') snapshotData.push(r.postDataJSON()) })
        await a.getByRole('button',{name:'Send invitation',exact:true}).click()
        await personCard(a,bravo).getByText('Waiting for acceptance').waitFor()
        assert.equal(await personCard(a,bravo).getByText('Preview seven-day snapshot').count(),0)
        await b.reload()
        await personCard(b,alpha).getByRole('button',{name:'Accept invitation'}).click()
        await personCard(b,alpha).getByText('No snapshot shared by this partner.').waitFor()
        await a.reload()
        await personCard(a,bravo).getByRole('button',{name:'Preview seven-day snapshot'}).click()
        assert.equal(snapshotData.length,1)
        await a.getByLabel('My training-days goal').selectOption('4')
        await a.getByRole('button',{name:'Confirm share'}).click()
        await personCard(a,bravo).getByText(/Your shared snapshot: 0 training days out of a goal of 4/).waitFor()
        assert.deepEqual(Object.keys(snapshotData[1]).sort(),['action','days','goal','id'])
        await b.reload()
        await personCard(b,alpha).getByText(/Partner’s snapshot: 0 training days out of a goal of 4/).waitFor()
        await personCard(a,bravo).getByRole('button',{name:'Stop sharing snapshot'}).click()
        await a.getByText('Connected',{exact:true}).waitFor()
        await b.reload()
        await personCard(b,alpha).getByText('No snapshot shared by this partner.').waitFor()
        await personCard(b,alpha).getByRole('button',{name:'Block account'}).click()
        await personCard(b,alpha).getByRole('button',{name:'Confirm block'}).click()
        await personCard(b,alpha).getByText('Blocked',{exact:true}).waitFor()
        await a.reload()
        await a.getByText('No partners or pending invitations yet.').waitFor()
        await b.getByRole('button',{name:'Generate code',exact:true}).click()
        await a.getByLabel('Their private invitation code').fill(await b.getByLabel('Your private invitation code').inputValue())
        await a.getByRole('button',{name:'Send invitation',exact:true}).click()
        assert.match(await a.getByRole('alert').innerText(),/This invitation is unavailable/)
        for (const p of [a,b]) assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        console.log('PASS '+width+'px You → accountability, separate sessions, consent, minimal snapshot, revoke and block')
        await sleep(100)
      } finally { for (const c of contexts) await c.close() }
    }
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
