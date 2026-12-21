/* No real accounts: pure local sender/recipient smoke. Browser share target is captured, not sent. */
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE_URL || 'http://127.0.0.1:4403'
const plan = { opengym_plan: 1, name: 'QA routine', unit: 'kg',
  routines: [{ id: 'qa-push', name: 'QA Push', ex: [{ id: '0025', sets: 3, reps: 8, weight: 80 }] }] }

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE || undefined })
  try {
    for (const width of [390, 1440]) {
      const send = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' })
      const receive = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' })
      await send.addInitScript(() => {
        localStorage.setItem('gym_tour_v1', JSON.stringify({ done: 1 }))
        Object.defineProperty(navigator, 'share', { configurable: true, value: async payload => { window.qaShare = payload } })
      })
      await receive.addInitScript(() => localStorage.setItem('gym_tour_v1', JSON.stringify({ done: 1 })))
      const sent = await send.newPage(), got = await receive.newPage()
      const libraryRequests = []
      for (const page of [sent, got]) {
        page.setDefaultTimeout(12000)
        page.on('request', r => { if (new URL(r.url()).pathname.startsWith('/api/shared')) libraryRequests.push(r.url()) })
      }
      try {
        await sent.goto(base + '/#/you', { waitUntil: 'domcontentloaded', timeout: 45000 })
        const sharing = sent.getByRole('region', { name: 'Sharing' })
        await sharing.getByLabel('Import a friend’s plan file').setInputFiles({
          name: 'qa-plan.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(plan)),
        })
        await sent.getByRole('dialog').getByRole('button', { name: 'Add to my plan', exact: true }).click()
        await sent.waitForURL(url => url.hash === '#/plan')
        await sent.goto(base + '/#/you', { waitUntil: 'domcontentloaded' })
        await sharing.getByRole('button', { name: 'Share with a friend', exact: true }).click()
        const share = sent.getByRole('dialog')
        assert.equal(await share.getByRole('switch', { name: 'Include my weights' }).getAttribute('aria-checked'), 'false')
        await share.getByRole('button', { name: 'Share link', exact: true }).click()
        const captured = await sent.waitForFunction(() => window.qaShare?.url).then(x => x.jsonValue())
        assert.equal(new URL(captured).origin, new URL(base).origin)
        await got.goto(captured, { waitUntil: 'domcontentloaded' })
        const imported = got.getByRole('dialog')
        await imported.getByRole('heading', { name: 'QA Push', exact: true }).waitFor()
        assert.equal(await imported.getByText(/80 kg/).count(), 0)
        await imported.getByRole('button', { name: 'Add to my routines', exact: true }).click()
        await got.waitForURL(url => /^#\/plan\/r\/[^/?#]+$/.test(url.hash))
        assert.deepEqual(libraryRequests, [])
        assert.equal(await sent.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
        console.log('PASS ' + width + ': plan import, private share handoff, routine preview/import, hidden weight, no library requests')
      } catch (error) {
        console.error('sender', sent.url(), (await sent.locator('body').innerText()).slice(-1800))
        console.error('recipient', got.url(), (await got.locator('body').innerText()).slice(-1800))
        throw error
      } finally { await send.close(); await receive.close() }
    }
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
