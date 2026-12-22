import { vi, describe, it, expect, beforeEach } from 'vitest'
const m = vi.hoisted(() => ({
  platform:'android', installed:true, status:vi.fn(), generate:vi.fn(), download:vi.fn(), cancel:vi.fn(),
  fetch:vi.fn()
}))
vi.mock('@capacitor/core', () => ({
  Capacitor:{ isNativePlatform:()=>true, getPlatform:()=>m.platform, isPluginAvailable:()=>m.installed },
  registerPlugin:()=>({status:m.status,generate:m.generate,download:m.download,cancel:m.cancel})
}))
vi.mock('./capacitor-fetch.js', () => ({ nativeFetch: (...a)=>m.fetch(...a) }))
import { nanoStatus, downloadNano, nanoInvoke, phoneLocalFetch, phoneAdapter, PHONE_SERVER_BASE } from './coach-phone-ai.js'

beforeEach(()=>{
  m.platform='android';m.installed=true
  m.status.mockReset().mockResolvedValue({status:'available'})
  m.generate.mockReset().mockResolvedValue({status:'ok',text:'{}'})
  m.download.mockReset().mockResolvedValue({status:'downloading'})
  m.cancel.mockReset().mockResolvedValue({})
  m.fetch.mockReset()
})

describe('real phone AI transport boundaries (native SDK mocked)',()=>{
  it('checks availability without starting generation or downloading models',async()=>{
    expect(await nanoStatus()).toBe('available')
    expect(m.status).toHaveBeenCalledTimes(1)
    expect(m.generate).not.toHaveBeenCalled()
    expect(m.download).not.toHaveBeenCalled()
    expect(m.fetch).not.toHaveBeenCalled()
    m.installed=false
    expect(await nanoStatus()).toBe('unavailable')
  })
  it('never downloads without explicit user confirmation',async()=>{
    expect(await downloadNano(false)).toBe('unavailable')
    expect(m.download).not.toHaveBeenCalled()
    expect(await downloadNano(true)).toBe('downloading')
    expect(m.download).toHaveBeenCalledWith({confirmed:true})
  })
  it('does not try Android SDK on unsupported shell',async()=>{
    m.platform='ios'
    expect(await nanoStatus()).toBe('unavailable')
    expect((await nanoInvoke({prompt:'test'})).spawnError).toBe(true)
    expect(m.generate).not.toHaveBeenCalled()
  })
  it('routes prompt only through native SDK and bounds tokens',async()=>{
    expect(await nanoInvoke({system:'rules',prompt:'data',maxTokens:99999})).toEqual({code:0,text:'{}'})
    expect(m.generate).toHaveBeenCalledWith(expect.objectContaining({prompt:'rules\n\n---\n\ndata',maxTokens:1600}))
    expect(m.fetch).not.toHaveBeenCalled()
    expect(await nanoInvoke({prompt:'a'.repeat(24001)})).toMatchObject({code:1,stderr:expect.stringContaining('context')})
    expect(m.generate).toHaveBeenCalledTimes(1)
  })
  it('limits runtime and cancels abandoned requests',async()=>{
    m.generate.mockImplementation(()=>new Promise(()=>{}))
    const ctl=new AbortController()
    const pending=nanoInvoke({prompt:'test',signal:ctl.signal})
    await vi.waitFor(()=>expect(m.generate).toHaveBeenCalledTimes(1))
    ctl.abort()
    expect(await pending).toMatchObject({code:1,stderr:'Request cancelled'})
    expect(m.cancel).toHaveBeenCalledWith({requestId:m.generate.mock.calls[0][0].requestId})
  })
  it('refuses redirects and arbitrary loopback destinations',async()=>{
    m.fetch.mockResolvedValue({ok:true})
    await phoneLocalFetch(PHONE_SERVER_BASE+'/models',{})
    expect(m.fetch).toHaveBeenCalledWith(PHONE_SERVER_BASE+'/models',{redirect:'error'})
    for(const bad of [
      'http://localhost:8080/v1/models',
      'http://127.0.0.1:11434/v1/models',
      'http://127.0.0.1:8080/v1/models?x=y',
      'http://192.168.0.2:8080/v1/models',
      'https://example.org/v1/chat/completions',
      'http://127.0.0.1:8080/private'
    ]) await expect(phoneLocalFetch(bad,{})).rejects.toThrow('refused')
    expect(m.fetch).toHaveBeenCalledTimes(1)
  })
  it('requires a separate key and never invokes an unconfigured local server',async()=>{
    expect(await phoneAdapter.models(null)).toMatchObject({ok:false})
    expect(await phoneAdapter.invoke({env:{},prompt:'x'})).toMatchObject({code:1,stderr:expect.stringContaining('401')})
    expect(m.fetch).not.toHaveBeenCalled()
  })
})
