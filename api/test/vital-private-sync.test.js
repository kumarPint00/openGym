// Private sync acceptance against the real API and an isolated loopback data directory.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { boundPort } from './helpers.mjs'

function request(base, cookie = '') {
  const send = async (route, method = 'GET', body) => {
    const r = await fetch(base + route, { method, ...(body && { body: JSON.stringify(body) }),
      headers: { ...(cookie && { Cookie: cookie }), ...(body && { 'Content-Type': 'application/json' }) } })
    return { status: r.status, body: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] }
  }
  return send
}
const assertOk = (r, expected = 200) => { assert.equal(r.status, expected, JSON.stringify(r.body)); return r }
const set = (id, d) => ({ id, d, name: id, start: Date.parse(d+'T08:00:00Z'), end: Date.parse(d+'T08:15:00Z'),
  entries: [{ id:'0025', sets:[{ w:20, r:8, done:true }] }] })
const ids = snap => snap.state.workouts.map(w => w.id).sort()
test('two authentic sessions sync training, refuse a stale write, and isolate a second account', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'vital-sync-qa-'))
  const api = fileURLToPath(new URL('../', import.meta.url))
  const child = spawn(process.execPath, ['server.js'], { cwd: api, env: {
    ...process.env, PORT:'0', LISTEN_HOST:'127.0.0.1', DATA_DIR:dir, ORIGIN:'http://localhost:8080', RP_ID:'localhost',
    PASSWORD_LOGIN:'1', INVITE_ONLY:'0', AUDIT_LOG:'0', VITAL_WELLNESS_SYNC:'1',
  }, stdio:['ignore','pipe','pipe'] })
  let log = ''
  child.stdout.on('data', c => { log += c })
  child.stderr.on('data', c => { log += c })
  t.after(async () => {
    await new Promise(resolve => { if (child.exitCode != null || child.signalCode) resolve(); else { child.once('close',resolve); child.kill() } })
    await rm(dir,{recursive:true,force:true})
  })
  const base = 'http://127.0.0.1:' + await boundPort(child, () => log)
  const lone = request(base)
  const creds = {name:'VITAL Sync QA',password:'qa-synthetic-password-4321!'}
  const reg = await lone('/api/register/password','POST',creds)
  assert.ok(reg.status === 200 || reg.status === 201, JSON.stringify(reg.body))
  assert.ok(reg.cookie)
  const second = assertOk(await lone('/api/login/password','POST',creds))
  assert.ok(second.cookie)
  const a = request(base,reg.cookie), b = request(base,second.cookie)
  assert.equal((await lone('/api/data')).status,401)
  const firstState = { workouts:[set('a-seed','2026-12-19')],routines:[],unit:'kg' }
  assertOk(await a('/api/data','PUT',{state:firstState}))
  const firstA = assertOk(await a('/api/data')).body
  const firstB = assertOk(await b('/api/data')).body
  assert.deepEqual(ids(firstB),['a-seed'])
  assertOk(await a('/api/data','PUT',{ baseRev:firstA.rev, state:{...firstA.state,workouts:[...firstA.state.workouts,set('a-new','2026-12-20')]} }))
  const conflict = await b('/api/data','PUT',{ baseRev:firstB.rev, state:{...firstB.state,workouts:[...firstB.state.workouts,set('b-offline','2026-12-21')]} })
  assert.equal(conflict.status,409)
  assert.deepEqual(ids(conflict.body),['a-new','a-seed'])
  // The actual client merge is covered by useStore's reconnect suite. Verify that a
  // rebased request is accepted and a reread from each session includes all workouts.
  const current = conflict.body.state
  assertOk(await b('/api/data','PUT',{baseRev:conflict.body.rev,state:{...current,workouts:[...current.workouts,set('b-offline','2026-12-21')]}}))
  for (const device of [a,b]) assert.deepEqual(ids(assertOk(await device('/api/data')).body),['a-new','a-seed','b-offline'])
  const other = await lone('/api/register/password','POST',{name:'Independent QA',password:'qa-unrelated-password-6789!'})
  assert.ok(other.cookie)
  const stranger = assertOk(await request(base,other.cookie)('/api/data')).body
  assert.equal(stranger.state?.workouts?.length || 0,0)
  const journal = '/api/vital/wellness-day?date=2026-12-22'
  assert.equal((await lone(journal)).status,401)
  assert.deepEqual(assertOk(await b(journal)).body,{rev:0,entry:null})
  const entry = {day:'2026-12-22', sleep_minutes:460, energy:3, mood:4, water:650,
    note:'Private check-in', supplements:'None', foods:[{name:'oats',kcal:120,protein:4,carbs:22,fat:2}]}
  assert.deepEqual(assertOk(await a(journal,'PUT',{rev:0,entry})).body,{rev:1,entry})
  assert.deepEqual(assertOk(await b(journal)).body,{rev:1,entry})
  assert.equal((await lone('/api/vital/wellness-index')).status,401)
  assert.deepEqual(assertOk(await b('/api/vital/wellness-index')).body,{days:[{day:entry.day,rev:1}]})
  assert.deepEqual(assertOk(await request(base,other.cookie)('/api/vital/wellness-index')).body,{days:[]})
  assert.equal((await b(journal,'PUT',{rev:0,entry:{...entry,note:'Stale'}})).status,409)
  assert.equal((await b(journal,'PUT',{rev:1,entry:{...entry,mood:99}})).status,400)
  assert.deepEqual(assertOk(await request(base,other.cookie)(journal)).body,{rev:0,entry:null})
  assert.equal(assertOk(await b('/api/data')).body.state.vitalWellness,undefined)
  assert.deepEqual(assertOk(await b(journal,'PUT',{rev:1,entry:null})).body,{rev:2,entry:null})
  assert.equal((await a(journal,'PUT',{rev:1,entry})).status,409)
  assert.deepEqual(assertOk(await a('/api/vital/wellness-index')).body,{days:[{day:entry.day,rev:2}]})
  assert.equal((await readdir(join(dir,'vital-journal'))).length,1)
  assertOk(await a('/api/account/delete','POST',{name:creds.name,current:creds.password}))
  assert.deepEqual(await readdir(join(dir,'vital-journal')),[])
  assert.equal((await b(journal)).status,401)


})
