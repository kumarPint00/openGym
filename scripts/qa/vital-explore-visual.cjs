/* Hosted-mode visual discovery acceptance; the optional entry path is for isolated route fixtures. */
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = process.env.BASE_URL || 'http://127.0.0.1:4397'
const entry = process.env.VITAL_EXPLORE_ENTRY || '/'
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE || undefined })
  try {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' })
      await page.addInitScript(() => localStorage.setItem('gym_tour_v1', JSON.stringify({ done: 1 })))
      page.setDefaultTimeout(12000)
      try {
        await page.goto(base + entry + '#/explore', { waitUntil: 'domcontentloaded', timeout: 45000 })
        const anatomy = page.getByRole('region', { name: 'Train a muscle' })
        const chest = anatomy.locator('.bodymap').getByRole('button', { name: 'Chest', exact: true })
        await chest.press('Enter')
        assert.equal(await chest.getAttribute('aria-pressed'), 'true')
        await anatomy.getByPlaceholder('Search…').fill('barbell bench press')
        const bench = anatomy.getByRole('button', { name: /^barbell bench press/i }).first()
        await bench.click()
        await page.getByRole('dialog').getByRole('heading', { name: /^barbell bench press$/i }).waitFor()
        await page.keyboard.press('Escape')
        await page.getByRole('dialog').waitFor({ state: 'hidden' })

        const unchanged = await page.evaluate(() => localStorage.getItem('gym_state_v1'))
        await page.getByRole('group', { name: 'Explore views' }).getByRole('button', { name: 'Programmes', exact: true }).click()
        assert.ok(page.url().includes('tab=programmes'))
        const catalogue = page.getByRole('region', { name: 'Explore programmes' })
        await catalogue.getByLabel('Equipment', { exact: true }).selectOption('bodyweight')
        await catalogue.getByRole('button', { name: 'Preview At-home foundation', exact: true }).click()
        const preview = page.getByRole('region', { name: 'At-home foundation', exact: true })
        await preview.getByText('Bodyweight A', { exact: true }).waitFor()
        await preview.getByText('3 × 40 s', { exact: true }).waitFor()
        await preview.getByRole('button', { name: 'Wednesday, training', exact: true }).click()
        await preview.getByText('Bodyweight B', { exact: true }).waitFor()
        await preview.getByText('3 × 30 s', { exact: true }).waitFor()
        await preview.getByText('How the weeks change', { exact: true }).click()
        await preview.getByText('Week 4', { exact: true }).waitFor()
        assert.equal(await page.evaluate(() => localStorage.getItem('gym_state_v1')), unchanged)
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
        await page.getByRole('group', { name: 'Explore views' }).getByRole('button', { name: 'Exercises by muscle' }).click()
        assert.equal(await chest.getAttribute('aria-pressed'), 'true')
        assert.equal(await anatomy.getByPlaceholder('Search…').inputValue(), 'barbell bench press')
        await page.getByRole('group', { name: 'Explore views' }).getByRole('button', { name: 'Programmes', exact: true }).click()
        await catalogue.getByRole('button', { name: 'Add At-home foundation to my programmes', exact: true }).click()
        await page.waitForURL('**/#/plan/prog/*')
        await page.getByRole('button', { name: 'Start programme', exact: true }).waitFor()
        console.log('PASS ' + width + ': map keyboard selection, detail, saved filters, true weekly preview, no preview writes, separately saved programme and no overflow')
      } catch (err) {
        console.error(page.url(), (await page.locator('body').innerText().catch(() => '')).slice(-2200))
        throw err
      } finally { await page.close() }
    }
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
