import { describe, expect, it } from 'vitest'
import { createRateLimiter, handleChat, parseServiceTier } from '../../apps/shell/server/utils/aiChat'
import type { AiChatInput, AiConfig, AiResult } from '../../apps/shell/server/utils/aiChat'

const config: AiConfig = {
  openrouterApiKey: 'sk-test-key',
  openrouterModels: 'm-a',
  anthropicApiKey: 'sk-anthropic',
  anthropicModels: 'claude-x',
  openrouterServiceTier: 'flex',
  rateLimitPerHour: 5
}
const sse = (...events: unknown[]) => events.map(e => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join('')
const ok = (text = 'ok') => new Response(sse({ choices: [{ delta: { content: text } }] }, '[DONE]'), { headers: { 'content-type': 'text/event-stream' } })
const input = (body: unknown, extra: Partial<AiChatInput> = {}): AiChatInput => ({
  method: 'POST', headers: {}, host: 'app.test', ip: '1.2.3.4', body: JSON.stringify(body), ...extra
})
const valid = { provider: 'openrouter', model: 'm-a', messages: [{ role: 'user', content: 'hi' }] }
const read = async (r: AiResult) => {
  if (typeof r.body === 'string') return r.body
  const reader = r.body.getReader()
  const dec = new TextDecoder()
  let out = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return out
    out += dec.decode(value, { stream: true })
  }
}
const recorder = (...responses: Array<() => Response | Promise<Response>>) => {
  const bodies: Record<string, unknown>[] = []
  let i = 0
  const fetch = async (_url: string, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)))
    return responses[Math.min(i++, responses.length - 1)]!()
  }
  return { bodies, fetch }
}
const status = (code: number) => () => new Response('{"error":{"message":"x"}}', { status: code })
const kindOf = (r: AiResult) => JSON.parse(r.body as string).kind as string

describe('service tier parsing', () => {
  it.each([['flex', 'flex'], ['FLEX', 'flex'], [' priority ', 'priority'], ['ultrafast', 'ultrafast'], ['bogus', undefined], ['', undefined], [undefined, undefined]])(
    '%j -> %j', (value, expected) => expect(parseServiceTier(value)).toBe(expected)
  )
})

describe('service tier in the request', () => {
  it('sends service_tier for openrouter only and only when valid', async () => {
    const a = recorder(() => ok())
    await read(await handleChat({ ...config, openrouterServiceTier: ' Priority ' }, input(valid), { fetch: a.fetch }))
    expect(a.bodies[0]!.service_tier).toBe('priority')
    const b = recorder(() => ok())
    await read(await handleChat({ ...config, openrouterServiceTier: 'bogus' }, input(valid), { fetch: b.fetch }))
    expect(b.bodies[0]).not.toHaveProperty('service_tier')
    const c = recorder(() => new Response(sse({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'A' } }, { type: 'message_stop' })))
    await read(await handleChat(config, input({ ...valid, provider: 'anthropic', model: 'claude-x' }), { fetch: c.fetch }))
    expect(c.bodies[0]).not.toHaveProperty('service_tier')
  })
  it('does not let the client choose it', async () => {
    const r = recorder(() => ok())
    await read(await handleChat({ ...config, openrouterServiceTier: '' }, input({ ...valid, serviceTier: 'flex', service_tier: 'flex' }), { fetch: r.fetch }))
    expect(r.bodies[0]).not.toHaveProperty('service_tier')
    const s = recorder(() => ok())
    await read(await handleChat(config, input({ ...valid, serviceTier: 'ultrafast', service_tier: 'ultrafast' }), { fetch: s.fetch }))
    expect(s.bodies[0]!.service_tier).toBe('flex')
  })
})

describe('flex fallback', () => {
  it.each([[429], [503], [408]])('retries once without the tier after %i and counts once', async (code) => {
    const r = recorder(status(code), () => ok('fine'))
    const limiter = createRateLimiter()
    const out = await handleChat(config, input(valid), { fetch: r.fetch, limiter })
    expect(out.status).toBe(200)
    expect(await read(out)).toBe('fine')
    expect(r.bodies.map(b => b.service_tier)).toEqual(['flex', undefined])
    expect(r.bodies[1]!.messages).toEqual(valid.messages)
    // limit 5, one used: four more pass, then the next is refused
    for (let i = 0; i < 4; i++) expect((await handleChat(config, input(valid), { fetch: recorder(() => ok()).fetch, limiter })).status).toBe(200)
    expect((await handleChat(config, input(valid), { fetch: recorder(() => ok()).fetch, limiter })).status).toBe(429)
  })
  it('retries when the stream ends before any text', async () => {
    const r = recorder(() => new Response(sse('[DONE]')), () => ok('late'))
    expect(await read(await handleChat(config, input(valid), { fetch: r.fetch }))).toBe('late')
    expect(r.bodies).toHaveLength(2)
    expect(r.bodies[1]).not.toHaveProperty('service_tier')
  })
  it.each([[401], [402], [403], [400]])('does not retry %i', async (code) => {
    const r = recorder(status(code), () => ok())
    const out = await handleChat(config, input(valid), { fetch: r.fetch })
    expect(out.status).toBe(502)
    expect(r.bodies).toHaveLength(1)
  })
  it('maps a second failure normally', async () => {
    const r = recorder(status(503), status(429))
    const out = await handleChat(config, input(valid), { fetch: r.fetch })
    expect({ status: out.status, kind: kindOf(out) }).toEqual({ status: 429, kind: 'rate' })
    expect(r.bodies).toHaveLength(2)
    const t = recorder(status(429), status(401))
    expect(kindOf(await handleChat(config, input(valid), { fetch: t.fetch }))).toBe('auth')
    expect(t.bodies).toHaveLength(2)
  })
  it('never retries without the flex tier', async () => {
    const r = recorder(status(503), () => ok())
    const out = await handleChat({ ...config, openrouterServiceTier: 'priority' }, input(valid), { fetch: r.fetch })
    expect(out.status).toBe(502)
    expect(r.bodies).toHaveLength(1)
  })
  it('does not retry after text was streamed', async () => {
    const enc = new TextEncoder()
    let sent = false
    const r = recorder(() => new Response(new ReadableStream<Uint8Array>({
      pull(c) {
        if (sent) c.error(new Error('boom'))
        else {
          sent = true
          c.enqueue(enc.encode(sse({ choices: [{ delta: { content: 'part' } }] })))
        }
      }
    })), () => ok())
    const out = await handleChat(config, input(valid), { fetch: r.fetch })
    expect(await read(out)).toBe('part\n⟦ai-error:unreachable⟧')
    expect(r.bodies).toHaveLength(1)
  })
  it('does not retry after a client abort', async () => {
    const ctl = new AbortController()
    const r = recorder(async () => {
      ctl.abort()
      return status(503)()
    }, () => ok())
    await handleChat(config, input(valid, { signal: ctl.signal }), { fetch: r.fetch })
    expect(r.bodies).toHaveLength(1)
  })
})
