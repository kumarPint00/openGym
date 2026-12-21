/* Hosted-mode acceptance. This test only restores synthetic workouts into a new local profile. */
const { chromium, devices } = require('playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE_URL || 'http://127.0.0.1:4395'
const start = Date.now()
const bench = '0025'
const entry = (day, w) => {
  const t = start - day * 86400000
  return { id: 'qa-' + day, d: new Date(t).toISOString().slice(0, 10), start: t, end: t + 300000, name: 'QA workout',
    entries: [{ id: bench, target: { id: bench, mode: 'reps' }, sets: [{ w, r: 5, done: true }] }] }
}
const fixtures = { format: 'vital-local-backup', version: 1, wellness: {}, training: { unit: 'kg', exWeights: {}, routines: [],
  workouts: [entry(365, 80), entry(45, 100), entry(14, 95), entry(10, 100), entry(3, 105)],
} }
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE || undefined })
  try {
    for (const [label, options] of [['phone', devices['Pixel 7']], ['desktop', { viewport: { width: 1440, height: 900 } }]]) {
      const context = await browser.newContext({ ...options, serviceWorkers: 'block' })
      // This scenario starts with an experienced user's local profile, not onboarding.
      await context.addInitScript(() => { localStorage.setItem('gym_tour_v1', JSON.stringify({ done: 1 })) })
      const page = await context.newPage()
      page.setDefaultTimeout(10000)
      try {
        await page.goto(base + '/#/settings/data')
        await page.getByLabel('Choose combined VITAL backup').waitFor({ state: 'attached' })
        await page.getByLabel('Choose combined VITAL backup').setInputFiles({
          name: 'exercise-progress.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixtures)),
        })
        await page.getByRole('button', { name: 'Restore and merge', exact: true }).click()
        await page.getByText(/VITAL backup restored/).waitFor()
        await page.goto(base + '/#/library')
        await page.getByRole('button', { name: /^barbell bench press/i }).first().click()
        const dialog = page.getByRole('dialog')
        await dialog.getByText('Form at a glance').waitFor()
        await dialog.getByText('Equipment alternatives').click()
        await dialog.getByRole('button', { name: /dumbbell bench press/i }).waitFor()
        await dialog.getByRole('button', { name: 'Exercise progress', exact: true }).click()
        await page.waitForURL('**/#/stats?focus=exercise-progress')
        const stats = page.locator('#exercise-progress')
        await stats.getByText(/Barbell Bench Press/i).first().waitFor()
        const progress = stats.getByRole('group', { name: 'Progress views' })
        await progress.getByRole('button', { name: 'Volume', exact: true }).click()
        await stats.locator('.seg button').filter({ hasText: /^1M$/ }).click()
        const recent = stats.getByRole('list', { name: 'Recent points in this period' })
        assert.deepEqual(await recent.locator('b').allTextContents(), ['525 kg', '500 kg', '475 kg'])
        await progress.getByRole('button', { name: 'Personal records', exact: true }).click()
        assert.deepEqual(await recent.locator('b').allTextContents(), ['105 kg'])
        await stats.locator('.seg button').filter({ hasText: /^All$/ }).click()
        assert.deepEqual(await recent.locator('b').allTextContents(), ['105 kg', '100 kg', '80 kg'])
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
        console.log('PASS ' + label + ': guidance/substitutes → selected lift → date-filtered volume and all-time-baseline PRs')
      } catch (err) {
        console.error(page.url(), (await page.locator('body').innerText().catch(() => '')).slice(-2400))
        throw err
      } finally { await context.close() }
    }
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
