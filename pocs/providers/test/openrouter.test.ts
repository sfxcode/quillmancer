import { describe, expect, it } from 'vitest'
import type { FetchLike } from '../src/index'
import { createOpenRouterRunner, ProviderError } from '../src/index'

const KEY = 'sk-secret-key-123'
const ok = { choices: [{ message: { content: 'hi' } }] }

const fake = (status = 200, body: unknown = ok) => {
  const calls: Array<{ headers: Record<string, string>, body: Record<string, unknown> }> = []
  const fn: FetchLike = async (_url, init) => {
    calls.push({ headers: init!.headers as Record<string, string>, body: JSON.parse(String(init!.body)) })
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  }
  return { fn, calls }
}
const make = (f: FetchLike, extra = {}) => createOpenRouterRunner({ apiKey: KEY, model: 'm', fetch: f, ...extra })

const sse = (lines: string[]) => async (_u: string, init?: RequestInit) => {
  void init
  return new Response(lines.join('\n') + '\n', { status: 200, headers: { 'content-type': 'text/event-stream' } })
}

describe('openrouter headers', () => {
  it('sends the default attribution headers', async () => {
    const f = fake()
    await make(f.fn)('p')
    expect(f.calls[0]!.headers['X-Title']).toBe('Quillmancer')
    expect(f.calls[0]!.headers['HTTP-Referer']).toBe('https://github.com/sfxcode/quillmancer')
    expect(f.calls[0]!.headers.authorization).toBe(`Bearer ${KEY}`)
  })
  it('lets the headers option override them, case-insensitively', async () => {
    const f = fake()
    await make(f.fn, { headers: { 'x-title': 'Mine', 'HTTP-Referer': 'https://example.org' } })('p')
    const h = f.calls[0]!.headers
    expect(h['x-title']).toBe('Mine')
    expect(h['X-Title']).toBeUndefined()
    expect(h['HTTP-Referer']).toBe('https://example.org')
  })
  it('still redacts a secret header value', async () => {
    const f = fake(500, 'boom proxy-secret-1')
    const err = await make(f.fn, { headers: { 'x-proxy-token': 'proxy-secret-1' } })('p').catch(e => e)
    expect(err.body).not.toContain('proxy-secret-1')
    expect(err.body).toContain('[redacted]')
  })
})

describe('provider error kind', () => {
  const cases: Array<[number, string]> = [[401, 'auth'], [403, 'auth'], [402, 'credit'], [408, 'rate'], [429, 'rate'], [500, 'server'], [503, 'server'], [400, 'other'], [404, 'other']]
  for (const [status, kind] of cases) {
    it(`maps ${status} to ${kind}`, async () => {
      const err = await make(fake(status, 'x').fn)('p').catch(e => e)
      expect(err).toBeInstanceOf(ProviderError)
      expect(err.kind).toBe(kind)
    })
  }
  it('uses other for a non-HTTP error', async () => {
    const err = await make(fake(200, 'not json').fn)('p').catch(e => e)
    expect(err.kind).toBe('other')
  })
  it('uses the OpenRouter error message in the redacted, bounded excerpt', async () => {
    const message = `no credits for ${KEY} ${'x'.repeat(400)}`
    const err = await make(fake(402, { error: { code: 402, message } }).fn)('p').catch(e => e)
    expect(err.kind).toBe('credit')
    expect(err.body).toContain('no credits for [redacted]')
    expect(err.body).not.toContain(KEY)
    expect(err.body.length).toBeLessThanOrEqual(303)
    expect(err.body).not.toContain('"error"')
  })
  it('never holds the key in message or body', async () => {
    const err = await make(fake(401, { error: { message: `bad key ${KEY}` } }).fn)('p').catch(e => e)
    expect(JSON.stringify([err.message, err.body])).not.toContain(KEY)
  })
})

describe('openrouter body', () => {
  const body = async (extra = {}) => {
    const f = fake()
    await make(f.fn, extra)('p')
    return f.calls[0]!.body
  }
  it('defaults max_tokens to 8192 and clamps given values', async () => {
    expect((await body()).max_tokens).toBe(8192)
    expect((await body({ maxTokens: 10 })).max_tokens).toBe(256)
    expect((await body({ maxTokens: 99999 })).max_tokens).toBe(16384)
    expect((await body({ maxTokens: 1000 })).max_tokens).toBe(1000)
  })
  it('sets response_format for jsonMode only', async () => {
    expect((await body({ jsonMode: true })).response_format).toEqual({ type: 'json_object' })
    expect((await body()).response_format).toBeUndefined()
  })
  it('accepts valid service tiers and ignores others', async () => {
    expect((await body({ serviceTier: 'flex' })).service_tier).toBe('flex')
    expect((await body({ serviceTier: 'ultrafast' })).service_tier).toBe('ultrafast')
    expect((await body({ serviceTier: 'bogus' })).service_tier).toBeUndefined()
  })
  it('merges extraBody but protects model, messages and stream', async () => {
    const b = await body({ extraBody: { models: ['a', 'b'], provider: { sort: 'price' }, model: 'evil', messages: [], stream: true } })
    expect(b.models).toEqual(['a', 'b'])
    expect(b.provider).toEqual({ sort: 'price' })
    expect(b.model).toBe('m')
    expect(b.stream).toBeUndefined()
    expect(Array.isArray(b.messages) && b.messages.length).toBe(1)
  })
  it('sends the same fields when streaming', async () => {
    const calls: Array<Record<string, unknown>> = []
    const reply = sse(['data: {"choices":[{"delta":{"content":"a"},"finish_reason":"stop"}]}', 'data: [DONE]'])
    const fn: FetchLike = async (u, init) => {
      calls.push(JSON.parse(String(init!.body)))
      return reply(u, init)
    }
    const runner = make(fn, { jsonMode: true, serviceTier: 'priority', extraBody: { stream: false, plugins: [{ id: 'web' }] } })
    await runner('p', { onPartial: () => {} })
    expect(calls[0]).toMatchObject({ stream: true, max_tokens: 8192, response_format: { type: 'json_object' }, service_tier: 'priority', plugins: [{ id: 'web' }] })
  })
})
