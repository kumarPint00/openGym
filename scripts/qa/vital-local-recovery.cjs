/* Run against a VITE_VITAL_HOSTED=1 build with Playwright on NODE_PATH. No account required. */
const {chromium, devices} = require('playwright')
const assert = require('node:assert/strict')
const url = process.env.BASE_URL || 'http://127.0.0.1:4380'
const day = new Intl.DateTimeFormat('sv-SE').format(new Date())
const entry = {
  day, sleep_minutes: 420, mood: 4, energy: 5, note: 'Synthetic check-in',
  water: 1200, supplements: 'Synthetic note', foods: [{name:'Dal QA',kcal:200,protein:12,carbs:34,fat:2}],
}
const synthetic = {
  format:'vital-local-backup',version:1,wellness:{[day]:entry},
  training: {unit:'kg',routines:[],workouts:[
    {id:'vital-smoke-1',d:day,name:'QA Session',entries:[{id:'0025',sets:[{w:20,r:8,done:true}]}]},
  ]},
}
async function restore(page, bytes) {
  await page.goto(url + '/#/settings/data')
  await page.getByText('Restore training + wellness', {exact:true}).waitFor()
  await page.getByLabel('Choose combined VITAL backup').setInputFiles({
    name:'synthetic.json',mimeType:'application/json',buffer:bytes,
  })
  await page.getByRole('button',{name:'Restore and merge',exact:true}).click()
  await page.getByText(/VITAL backup restored/).waitFor()
}
;(async () => {
  const browser = await chromium.launch(process.env.CHROME_EXECUTABLE ? {executablePath:process.env.CHROME_EXECUTABLE} : {})
  try {
    const source = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers:'block' })
    const original = await source.newPage()
    const failures = []
    original.on('pageerror',error=>failures.push(error.message))
    await restore(original,Buffer.from(JSON.stringify(synthetic)))
    const downloaded = original.waitForEvent('download')
    await original.getByText('Export training + wellness',{exact:true}).click()
    const dl = await downloaded
    const bytes = require('node:fs').readFileSync(await dl.path())
    const exported = JSON.parse(bytes.toString())
    assert.deepEqual(exported.wellness[day],entry)
    assert.equal(exported.training.workouts.filter(w=>w.id==='vital-smoke-1').length,1)
    const fresh = await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'})
    const copy = await fresh.newPage()
    copy.on('pageerror',error=>failures.push(error.message))
    await restore(copy, bytes)
    await copy.goto(url + '/#/wellness')
    await copy.getByText('Dal QA',{exact:true}).waitFor()
    await copy.reload()
    await copy.getByText('Dal QA',{exact:true}).waitFor()
    assert.equal(await copy.getByLabel('Water (ml)').inputValue(),'1200')
    await restore(copy,bytes)
    const again = copy.waitForEvent('download')
    await copy.getByText('Export training + wellness',{exact:true}).click()
    const savedAgain = JSON.parse(require('node:fs').readFileSync(await (await again).path(),'utf8'))
    assert.equal(savedAgain.training.workouts.filter(w=>w.id==='vital-smoke-1').length,1)
    assert.deepEqual(failures,[])
    console.log('PASS combined recovery: mobile-sized source → download → fresh desktop profile → reload; no duplicate workout after reimport')
    await source.close();await fresh.close()
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
