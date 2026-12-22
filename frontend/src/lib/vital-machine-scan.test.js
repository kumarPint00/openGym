import { describe, expect, it } from 'vitest'
import { CATALOGUE } from './exercises.ts'
import { SCANNABLE_MACHINES, canScanMachinePhoto, matchMachineLabels } from './vital-machine-scan.js'

const ids = text => matchMachineLabels(text).map(m=>m.id)
describe('local machine label matching',()=>{
  it('keeps bend-specific exact names and separates combined stations',()=>{
    expect(ids('SEATED leg\n curl')).toEqual(['seated-leg-curl'])
    expect(ids('Lying leg CURL')).toEqual(['lying-leg-curl'])
    expect(ids('Leg extension / Leg curl')).toEqual(['leg-extension','leg-curl'])
    expect(ids('LAT PULL-DOWN / SEATED ROW')).toEqual(['lat-pulldown','seated-row'])
    expect(ids('Chest Press Chest Press')).toEqual(['chest-press'])
  })
  it('does not guess from brand names, isolated movement words, or unknown text',()=>{
    for (const text of ['MODEL 100', 'LIFE FITNESS', 'PRESS', '', 'LEG PRESSES', 'WEIGHT STACK']) expect(ids(text)).toEqual([])
  })
  it('allows recognized photo extensions when Android provides no MIME',()=>{
    expect(canScanMachinePhoto({name:'CAM.JPG',type:'',size:100})).toBe(true)
    expect(canScanMachinePhoto({name:'nope.jpg',type:'image/svg+xml',size:100})).toBe(false)
    expect(canScanMachinePhoto({name:'large.png',type:'image/png',size:20*1024*1024})).toBe(false)
  })
  it('uses only unique, canonical exercise IDs, not aliases or removed items',()=>{
    const known=new Set(CATALOGUE.map(x=>x.id))
    expect(SCANNABLE_MACHINES).toHaveLength(23)
    expect(new Set(SCANNABLE_MACHINES.map(x=>x.id)).size).toBe(23)
    expect(SCANNABLE_MACHINES.every(x=>x.ids.length>0 && x.ids.every(id=>known.has(id)))).toBe(true)
  })
})
