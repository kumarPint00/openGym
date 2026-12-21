/* Hosted-mode Chromium acceptance. No account, no live data. Playwright on NODE_PATH. */
const { chromium, devices } = require('playwright')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const base = process.env.BASE_URL || 'http://127.0.0.1:4453'
assert.ok(/^http:\/\/127\.0\.0\.1:\d+$/.test(base), 'Run only against an isolated loopback VITAL instance.')
const clip = path.resolve(__dirname, '../../catalogue/media/clip/4194.mp4')
const route = (page, name) => page.goto(base + '/#/' + name)
const removeTour = async page => {
  const skip = page.getByRole('button', { name: 'Skip', exact: true })
  if (await skip.isVisible()) await skip.click()
}
const files = async (page, name, input) => {
  await route(page, 'library')
  await removeTour(page)
  await page.getByRole('button', { name: /create your own exercise/i }).click()
  await page.getByPlaceholder('Exercise name').fill(name)
  await page.locator('[data-tour="cx-bp"]').getByRole('button', { name: 'Chest', exact: true }).click()
  await page.locator('[data-tour="cx-eq"]').getByRole('button', { name: /^body weight$/i }).click()
  await page.locator('[data-tour="cx-media"] input[type=file]').setInputFiles(input)
  await page.getByRole('button',{ name: /photo, gif or video.*change|change.*photo, gif or video/i }).waitFor()
  await page.getByRole('button', { name: 'Create exercise', exact: true }).click()
}
async function importZip(page, buffer) {
  await route(page, 'settings/data')
  await removeTour(page)
  await page.locator('input[type=file][accept^=".json,.zip"]').setInputFiles({ name: 'media-qa.zip', mimeType: 'application/zip', buffer })
  await page.getByRole('button', { name: 'Import', exact: true }).click()
}
async function archive(page, label = 'Export with photos & videos (.zip)') {
  await route(page, 'settings/data')
  const download = page.waitForEvent('download')
  await page.getByText(label, { exact: true }).click()
  return readFileSync(await (await download).path())
}
async function combinedRestore(page, name, buffer, preview) {
  await route(page, 'settings/data')
  await page.getByLabel('Choose combined VITAL backup').setInputFiles({ name, mimeType: name.endsWith('.zip') ? 'application/zip' : 'application/json', buffer })
  await page.getByRole('heading', { name: 'Restore VITAL backup?', exact: true }).waitFor()
  if (preview) await page.getByText(preview).waitFor()
  await removeTour(page)
  await page.getByRole('button', { name: 'Restore and merge', exact: true }).click()
  await page.getByText(/VITAL backup restored/).waitFor()
}
function mediaFiles(zip) {
  // This app exports stored (not compressed) ZIP local entries.
  const map = new Map()
  for (let i = 0; zip.readUInt32LE(i) === 0x04034b50;) {
    assert.equal(zip.readUInt16LE(i + 8), 0)
    const n = zip.readUInt16LE(i + 26), size = zip.readUInt32LE(i + 18)
    const bytesAt = i + 30 + n + zip.readUInt16LE(i + 28)
    const name = zip.toString('utf8', i + 30, i + 30 + n)
    if (name.startsWith('media/')) map.set(name, zip.subarray(bytesAt, bytesAt + size))
    i = bytesAt + size
  }
  return map
}
;(async () => {
  const browser = await chromium.launch(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {})
  try {
    const source = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' })
    const original = await source.newPage()
    original.setDefaultTimeout(10000)
    await route(original, 'home')
    const day = new Intl.DateTimeFormat('sv-SE').format(new Date())
    const fixture = {
      format: 'vital-local-backup', version: 1,
      training: { unit: 'kg', routines: [], workouts: [{ id: 'qa-combined-1', d: day, name: 'Combined QA Session', entries: [{ id: '0025', sets: [{ w: 20, r: 8, done: true }] }] }] },
      wellness: { [day]: { day, note: 'Combined ZIP journal QA', water: 650, foods: [{ name: 'Combined QA food', kcal: 100 }] } },
    }
    await combinedRestore(original, 'qa-old-backup.json', Buffer.from(JSON.stringify(fixture)))
    const image = await original.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 48; c.height = 48
      c.getContext('2d').fillRect(0, 0, 48, 48)
      return c.toDataURL('image/png').split(',')[1]
    })
    await files(original, 'QA import photo', { name: 'media-qa.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') })
    await files(original, 'QA import video', clip)
    const shipped = await archive(original)
    const expected = mediaFiles(shipped)
    assert.ok([...expected.keys()].some(n => n.endsWith('.mp4')))
    assert.ok([...expected.keys()].some(n => /\.(webp|png|jpg)$/.test(n)))
    assert.ok(expected.size >= 2)
    const target = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })
    let fresh = await target.newPage()
    await importZip(fresh, shipped)
    await fresh.getByText('Backup imported', { exact: true }).waitFor()
    await fresh.close()
    fresh = await target.newPage()
    await route(fresh, 'library')
    await fresh.getByText('QA import photo', { exact: true }).waitFor()
    await fresh.getByText('QA import video', { exact: true }).waitFor()
    assert.deepEqual(mediaFiles(await archive(fresh)), expected)
    console.log('PASS media recovery: custom exercise photo and video restored into a clean browser profile; reopened, and re-exported the exact same bytes.')

    const combinedLabel = 'Export training + wellness + media (ZIP)'
    const complete = await archive(original, combinedLabel)
    assert.deepEqual(mediaFiles(complete), expected)
    const combinedProfile = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })
    let combined = await combinedProfile.newPage()
    await combinedRestore(combined, 'qa-combined.zip', complete, /This archive contains [0-9]+ media file/)
    await combined.close()
    combined = await combinedProfile.newPage()
    await route(combined, 'wellness')
    await combined.getByText('Combined QA food', { exact: true }).waitFor()
    assert.equal(await combined.getByLabel('Water (ml)').inputValue(), '650')
    const saved = () => combined.evaluate(() => JSON.parse(localStorage.getItem('gym_state_v1')).workouts.filter(w => w.id === 'qa-combined-1').length)
    assert.equal(await saved(), 1)
    assert.deepEqual(mediaFiles(await archive(combined, combinedLabel)), expected)
    await combinedRestore(combined, 'qa-combined.zip', complete)
    assert.equal(await saved(), 1)
    await combinedProfile.close()
    console.log('PASS combined ZIP: workouts, wellness, photo and video restored together; verified after reopen and no duplicate workout after reimport.')

    // Flip a byte inside one media entry, retaining ZIP structure. Its content digest must fail.
    const broken = Buffer.from(shipped)
    const video = [...expected].find(([name]) => name.endsWith('.mp4'))[1]
    const byte = video.byteOffset - shipped.byteOffset + video.length - 1
    broken[byte] ^= 1
    const partial = await browser.newContext({ serviceWorkers: 'block' })
    const partialPage = await partial.newPage()
    await importZip(partialPage, broken)
    await partialPage.getByText('Backup imported, but 1 media file could not be restored.', { exact: true }).waitFor()
    assert.equal(mediaFiles(await archive(partialPage)).size, expected.size - 1)
    console.log('PASS partial ZIP: corrupted media skipped and identified as a partial restore.')

    // This recreates the known Title/Date shape; it is not a file from a real Lyfta account.
    const csv = [
      'Title,Date,Duration,Exercise,Superset id,Weight,Reps,Distance,Time,Set Type',
      '"QA Bench, morning",2026-11-10 08:00,40m,Barbell Bench Press,0,40,8,,,Warmup',
      '"QA Bench, morning",2026-11-10 08:00,40m,Barbell Bench Press,0,70,5,,,Normal',
      'QA Plank evening,2026-11-10 18:00,25m,Plank,,,,,00:00:45,Normal',
      'broken,invalid,25m,Plank,,,,,00:00:45,Normal',
    ].join('\r\n')
    const csvInput = fresh.locator('input[type=file][accept^=".csv,"]')
    const selectCsv = () => csvInput.setInputFiles({ name: 'lyfta-synthetic.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
    await route(fresh, 'settings/data')
    await selectCsv()
    await fresh.getByRole('heading', { name: 'Import from Lyfta', exact: true }).waitFor()
    await fresh.getByText(/1 row skipped/).waitFor()
    await removeTour(fresh)
    await fresh.getByRole('button', { name: 'Import', exact: true }).click()
    await fresh.getByText('2 workouts imported', { exact: true }).waitFor()
    await fresh.reload()
    const workouts = await fresh.evaluate(() => JSON.parse(localStorage.getItem('gym_state_v1')).workouts)
    const morning = workouts.find(w => w.name === 'QA Bench, morning')
    const evening = workouts.find(w => w.name === 'QA Plank evening')
    assert.deepEqual(morning.entries[0].sets.map(s => s.w), [40, 70])
    assert.equal(evening.entries[0].sets[0].sec, 45)
    assert.equal(morning.end - morning.start, 40 * 60_000)
    assert.equal(evening.end - evening.start, 25 * 60_000)
    await selectCsv()
    const duplicate = fresh.getByRole('button', { name: 'Nothing new to import', exact: true })
    await duplicate.waitFor()
    assert.equal(await duplicate.isDisabled(), true)
    console.log('PASS synthetic Lyfta CSV: same-day sessions, weights and timed set persisted; invalid row was disclosed and reimport was blocked.')
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 })
