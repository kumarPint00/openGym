import { describe, it, expect } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { buildServer } from '../src/server.js'
async function connected(opts, fn) {
  const server=buildServer(opts), client=new Client({name:'vital-test',version:'1'})
  const [a,b]=InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(b),client.connect(a)])
  try { return await fn(client) } finally { await client.close(); await server.close() }
}
describe('VITAL read-only MCP policy',()=>{
  it('never registers mutations even with apply scopes or unrestricted local files',async()=>{
    for(const scopes of [null,{plans:'apply',workouts:'apply',bodyweight:'apply',measurements:'view'}]) await connected({scopes,readOnly:true},async c=>{
      const tools=(await c.listTools()).tools
      expect(tools).toHaveLength(13)
      expect(tools.every(t=>t.annotations.readOnlyHint)).toBe(true)
      expect(tools.map(t=>t.name)).toContain('estimate_1rm')
      expect(tools.map(t=>t.name)).not.toContain('log_workout')
      try { const result=await c.callTool({name:'log_workout',arguments:{}});expect(result.isError).toBe(true) } catch(e) {expect(String(e)).toMatch(/not found|unknown|not registered/i)}
    })
  })
  it('intersects read-only policy with token scope and preserves explicit legacy write mode',async()=>{
    await connected({scopes:{workouts:'view'},readOnly:true},async c=>{const n=(await c.listTools()).tools.map(t=>t.name);expect(n).toContain('list_workouts');expect(n).not.toContain('get_measurements');expect(n).not.toContain('list_routines')})
    await connected({},async c=>expect((await c.listTools()).tools.map(t=>t.name)).toContain('log_workout'))
  })
})
