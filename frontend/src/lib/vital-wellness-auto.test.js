import { expect, it, vi } from 'vitest'
import { blankDay, validateDay } from './vital-wellness.js'
import { backupWellnessOnSave, readWellnessAuto, setWellnessAuto } from './vital-wellness-auto.js'

const before = validateDay({...blankDay('2026-12-22'),water:725})
const next = {...before,water:900}
function scenario(remote, allowed = () => true) {
  const request = vi.fn().mockResolvedValueOnce(remote).mockResolvedValueOnce({rev:(remote?.rev || 0)+1,entry:next})
  return {request,run:()=>backupWellnessOnSave({request,owner:'synthetic-user',before,next,allowed})}
}
it('does not request anything without consent or upload after consent is withdrawn while reading', async()=>{
  const off=scenario({rev:0,entry:null},()=>false)
  expect(await off.run()).toBe('off')
  expect(off.request).not.toHaveBeenCalled()
  const changing=scenario({rev:0,entry:null},vi.fn().mockReturnValueOnce(true).mockReturnValue(false))
  expect(await changing.run()).toBe('off')
  expect(changing.request).toHaveBeenCalledTimes(1)
})
it('backs up a new day or one that still matches the local baseline, with CAS', async()=>{
  for (const [remote,rev] of [[{rev:0,entry:null},0],[{rev:12,entry:{...before}},12]]) {
    const {request,run}=scenario(remote)
    expect(await run()).toBe('saved')
    expect(request).toHaveBeenLastCalledWith('/api/vital/wellness-day?date=2026-12-22',
      {method:'PUT',headers:{'x-opengym-account':'synthetic-user'},body:JSON.stringify({rev,entry:next})})
  }
})
it('does not overwrite different remote entries, resurrect deletions or duplicate uploads', async()=>{
  for (const [remote,result] of [[{rev:3,entry:null},'conflict'],[{rev:13,entry:{...before,water:999}},'conflict'],[{rev:11,entry:next},'saved']]) {
    const {request,run}=scenario(remote)
    expect(await run()).toBe(result)
    expect(request).toHaveBeenCalledTimes(1)
  }
})
it('reports an unavailable or changed server without retrying', async()=>{
  for(const [status,result] of [[409,'conflict'],[503,'unavailable']]) {
    const {request,run}=scenario({rev:0,entry:null})
    request.mockReset().mockResolvedValueOnce({rev:0,entry:null}).mockRejectedValueOnce({status})
    expect(await run()).toBe(result)
    expect(request).toHaveBeenCalledTimes(2)
  }
})
it('retains consent separately per server, owner and only when enabled',()=>{
  const m=new Map()
  const storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}
  setWellnessAuto('a','server1',true,storage)
  expect(readWellnessAuto('a','server1',storage)).toBe(true)
  expect(readWellnessAuto('b','server1',storage)).toBe(false)
  expect(readWellnessAuto('a','server2',storage)).toBe(false)
  setWellnessAuto('a','server1',false,storage)
  expect(readWellnessAuto('a','server1',storage)).toBe(false)
})
