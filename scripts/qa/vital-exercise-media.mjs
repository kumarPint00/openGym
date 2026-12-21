#!/usr/bin/env node
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EXDB } from '../../frontend/src/lib/exercises-data.js'
import { commonMovementIds, guidedMovementIds, substituteMovementIds } from '../../frontend/src/lib/vital-exercise-guide.js'

const read = path => readFileSync(new URL('../../' + path, import.meta.url))
const byId = new Map(EXDB.map(ex => [ex.id, ex]))
const clips = new Set()
const stills = new Set()
let alternates = 0, substitutions = 0
function verify(drawing) {
  const clip = read('catalogue/media/clip/' + drawing + '.mp4')
  const still = read('catalogue/media/still/' + drawing + '.webp')
  assert.equal(clip.toString('ascii', 4, 8), 'ftyp', drawing + ': clip header')
  assert.equal(still.toString('ascii', 0, 4), 'RIFF', drawing + ': still RIFF header')
  assert.equal(still.toString('ascii', 8, 12), 'WEBP', drawing + ': still WebP header')
  clips.add(drawing)
  stills.add(drawing)
}
assert.equal(new Set(commonMovementIds).size, commonMovementIds.length)
for (const id of commonMovementIds) {
  const source = JSON.parse(read('catalogue/exercises/' + id + '.json'))
  const ex = byId.get(id)
  assert.equal(ex.id, source.id, id + ': canonical id')
  assert.equal(ex.n, source.name, id + ': movement name')
  assert.equal(ex.eq, source.equipment, id + ': equipment')
  assert.ok(source.instructions?.length, id + ': source instruction steps')
  assert.equal(ex.img, id + '.webp', id + ': canonical still')
  assert.equal(ex.gif, id + '.mp4', id + ': canonical clip')
  verify(id)
  for (const [key, sourceKey] of [['fv', 'femaleVariant'], ['mv', 'maleVariant']]) {
    assert.equal(ex[key], source[sourceKey], id + ': alternate figure')
    if (ex[key]) { verify(ex[key]); alternates++ }
  }
  for (const alternative of substituteMovementIds(id)) {
    assert.notEqual(id, alternative, id + ': self-alternative')
    assert.ok(byId.has(alternative), id + ': unknown alternative')
    substitutions++
  }
}
console.log(JSON.stringify({ curated: commonMovementIds.length, guided: guidedMovementIds.length, alternateFigureMappings: alternates, uniqueClips: clips.size, uniqueStills: stills.size, directedSubstitutes: substitutions }))
