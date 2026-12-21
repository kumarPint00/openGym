import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8')
const origin = 'https://vital.test'
function worker({ vary = 'Origin', mime = 'text/javascript', ordinary } = {}) {
  const listeners = new Map()
  const asset = new Response('/* build asset */', { headers: { vary, 'content-type': mime } })
  const match = vi.fn(async (_req, opts) => opts?.ignoreVary ? asset : undefined)
  const fetch = vi.fn(async () => { throw Error('offline') })
  vm.runInNewContext(source, {
    self: { addEventListener: (name, handler) => listeners.set(name, handler) },
    location: new URL(origin + '/sw.js'), URL, Response,
    caches: { match: async () => ordinary, open: async () => ({ match }) },
    fetch, setTimeout, clearTimeout,
  })
  const request = (path) => {
    let result
    listeners.get('fetch')({
      request: { url: new URL(path, origin).href, method: 'GET', mode: 'cors' },
      respondWith: promise => { result = promise },
    })
    return result
  }
  return { request, match, fetch, asset }
}

describe('CORS variance of immutable offline build assets', () => {
  it('falls back to current-build JS when Vary: Origin prevented the ordinary cache hit', async () => {
    const { request, match, fetch, asset } = worker()
    await expect(request('/assets/index-abcdefgh.js')).resolves.toBe(asset)
    expect(match).toHaveBeenCalledWith(expect.anything(), { ignoreVary:true, ignoreSearch:true })
    expect(fetch).not.toHaveBeenCalled()
  })
  it('allows matching CSS, not a login page or private variant', async () => {
    await expect(worker({mime:'text/css'}).request('/assets/index-abcdefgh.css')).resolves.toBeDefined()
    await expect(worker({mime:'text/html'}).request('/assets/index-abcdefgh.js')).rejects.toThrow('offline')
    await expect(worker({vary:'Origin, Cookie'}).request('/assets/index-abcdefgh.js')).rejects.toThrow('offline')
  })
  it('does not use relaxed matching for APIs or another origin', () => {
    const w = worker()
    expect(w.request('/api/assets/index-abcdefgh.js')).toBeUndefined()
    expect(w.request('https://other.test/assets/index-abcdefgh.js')).toBeUndefined()
    expect(w.match).not.toHaveBeenCalled()
  })
})
