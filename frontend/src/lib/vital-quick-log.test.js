import { describe, expect, it } from 'vitest'
import { canQuickLog, quickLogTarget, sameQuickLogTarget, quickDraftValue, quickDraftKey } from './vital-quick-log.js'
const base = () => ({ unit:'kg', active:{id:'session',d:'2026-12-22', entries:[{id:'0025',sets:[{w:60,r:8,done:false},{w:65,r:8,done:false}]}]} })
describe('private keypad target and number handling', () => {
  it('binds the exact exercise, row, session and units; rejects any modified entry', () => {
    const s=base(), target=quickLogTarget(s,0,0)
    expect(target.row.w).toBe(60)
    expect(sameQuickLogTarget(target, structuredClone(s))).toBe(true)
    for(const change of [x=>x.active.id='other', x=>x.active.d='2026-12-21', x=>x.unit='lb', x=>x.active.entries[0].sets[0].done=true, x=>x.active.entries[0].sets.reverse(), x=>x.active.entries.splice(0,0,{id:'0613',sets:[]}), x=>x.active.entries[0].sets[1].w=95]) {
      const changed=structuredClone(s); change(changed)
      expect(sameQuickLogTarget(target,changed)).toBe(false)
    }
  })
  it('does not offer the shortcut over completed/complex rows',()=>{
    expect(canQuickLog({w:20,r:8,done:false})).toBe(true)
    for (const row of [null,{done:true},{side:'L'},{sides:{L:{r:8},R:{r:8}}},{drops:[{w:10,r:3}]},{clusters:[{r:3,restSec:10}]}]) expect(canQuickLog(row)).toBe(false)
  })
  it('supports replace, decimal separator, zero and empty optional values without silently accepting invalid numbers',()=>{
    expect(quickDraftKey('20','7',{decimal:true,replace:true})).toBe('7')
    expect(quickDraftKey('7',',',{decimal:true,replace:false})).toBe('7.')
    expect(quickDraftKey('7.','5',{decimal:true,replace:false})).toBe('7.5')
    expect(quickDraftKey('7.5','Backspace',{decimal:true,replace:false})).toBe('7.')
    expect(quickDraftKey('12','.',{decimal:false,replace:false})).toBe('12')
    expect(quickDraftValue('0',{decimal:false})).toBe(0)
    expect(quickDraftValue('7.5',{decimal:true})).toBe(7.5)
    expect(quickDraftValue('',{nullable:true})).toBeNull()
    for(const x of ['', '.', '100000000', '-2', '2.5', 'Infinity']) expect(quickDraftValue(x,{decimal:false})).toBeUndefined()
  })
})
