import { describe, expect, it } from 'vitest'
import { AI_ERROR_MARKER_RE, formatAiErrorMarker, parseAiErrorMarker } from '../../apps/shell/shared/aiMarker'
import { aiStatus, createRateLimiter, handleChat } from '../../apps/shell/server/utils/aiChat'
import type { AiChatInput, AiConfig, AiResult } from '../../apps/shell/server/utils/aiChat'

const KEY = 'sk-secret-key-1234567890'
const config: AiConfig = {
  defaultProvider: 'openrouter',
  openrouterApiKey: KEY,
  openrouterModels: 'm-a, m-b',
  anthropicApiKey: `${KEY}-anthropic`,
  anthropicModels: 'claude-x',
  ollamaUrl: 'http://ollama.internal:11434',
  ollamaModels: 'llama3',
  maxPromptChars: 100,
  rateLimitPerHour: 3
}

const sse = (...events: unknown[]) => events.map(e => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join('')
const orChunk = (content: string) => ({ choices: [{ delta: { content } }] })
const streamOf = (parts: string[], then?: 'error') => {
  const enc = new TextEncoder()
  let i = 0
  return new ReadableStream<Uint8Array>({
    pull(c) {
      if (i < parts.length) c.enqueue(enc.encode(parts[i++]))
      else if (then === 'error') c.error(new Error('boom'))
      else c.close()
    }
  })
}
const sseResponse = (body: BodyInit) => new Response(body, { headers: { 'content-type': 'text/event-stream' } })

const input = (body: unknown, extra: Partial<AiChatInput> = {}): AiChatInput => ({
  method: 'POST',
  headers: {},
  host: 'app.test',
  ip: '1.2.3.4',
  body: typeof body === 'string' ? body : JSON.stringify(body),
  ...extra
})
const valid = { provider: 'openrouter', model: 'm-a', messages: [{ role: 'user', content: 'hi' }] }

const read = async (result: AiResult) => {
  if (typeof result.body === 'string') return result.body
  const reader = result.body.getReader()
  const dec = new TextDecoder()
  let out = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return out
    out += dec.decode(value, { stream: true })
  }
}
const boom = (error: unknown) => () => Promise.reject(error)
const errorOf = (r: AiResult) => JSON.parse(r.body as string) as { kind: string, message: string }

describe('marker', () => {
  it('formats and parses', () => {
    expect(formatAiErrorMarker('rate')).toBe('\n⟦ai-error:rate⟧')
    expect(parseAiErrorMarker(`partial${formatAiErrorMarker('server')}`)).toEqual({ text: 'partial', kind: 'server' })
    expect(parseAiErrorMarker('fine')).toBeUndefined()
    expect(parseAiErrorMarker('x\n⟦ai-error:nope⟧')).toBeUndefined()
    expect(AI_ERROR_MARKER_RE.test('a\n⟦ai-error:auth⟧')).toBe(true)
  })
})

describe('status', () => {
  it('lists configured providers without secrets', () => {
    const r = aiStatus(config)
    expect(r.status).toBe(200)
    expect(r.headers['cache-control']).toBe('no-store')
    expect(JSON.parse(r.body as string)).toEqual({
      providers: [
        { id: 'openrouter', models: ['m-a', 'm-b'], defaultModel: 'm-a' },
        { id: 'anthropic', models: ['claude-x'], defaultModel: 'claude-x' },
        { id: 'ollama', models: ['llama3'], defaultModel: 'llama3' }
      ],
      defaultProvider: 'openrouter'
    })
    expect(r.body).not.toContain('secret')
    expect(r.body).not.toContain('ollama.internal')
  })
  it('skips providers without key or models and an unconfigured default', () => {
    const r = aiStatus({ defaultProvider: 'anthropic', openrouterApiKey: KEY, anthropicApiKey: KEY, anthropicModels: '' })
    expect(JSON.parse(r.body as string)).toEqual({ providers: [], defaultProvider: null })
    expect(aiStatus({}).status).toBe(200)
  })
})

describe('chat validation', () => {
  const bad = async (body: unknown, kind: string, status: number) => {
    const r = await handleChat(config, input(body), { fetch: boom(new Error('must not call upstream')) })
    expect({ status: r.status, kind: errorOf(r).kind }).toEqual({ status, kind })
    expect(r.headers['cache-control']).toBe('no-store')
    expect(r.body).not.toContain(KEY)
  }
  it('rejects malformed input', async () => {
    await bad('not json', 'bad-request', 400)
    await bad([], 'bad-request', 400)
    await bad({ ...valid, provider: 'nope' }, 'bad-request', 400)
    await bad({ ...valid, provider: 5 }, 'bad-request', 400)
    await bad({ ...valid, model: '' }, 'bad-request', 400)
    await bad({ ...valid, jsonMode: 'yes' }, 'bad-request', 400)
    await bad({ ...valid, messages: [] }, 'bad-request', 400)
    await bad({ ...valid, messages: 'hi' }, 'bad-request', 400)
    await bad({ ...valid, messages: [{ role: 'system', content: 'x' }] }, 'bad-request', 400)
    await bad({ ...valid, messages: [{ role: 'user', content: 5 }] }, 'bad-request', 400)
    await bad({ ...valid, messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }] }, 'bad-request', 400)
    await bad({ ...valid, messages: Array.from({ length: 65 }, () => ({ role: 'user', content: 'x' })) }, 'bad-request', 400)
  })
  it('rejects too much text with 413', async () => {
    await bad({ ...valid, messages: [{ role: 'user', content: 'x'.repeat(101) }] }, 'too-large', 413)
    const r = await handleChat(config, input('x'.repeat(100 * 4 + 16385)))
    expect(r.status).toBe(413)
    expect((await handleChat(config, input(valid, { body: undefined }))).status).toBe(413)
  })
  it('404 for a provider that is not configured, 400 for a model outside the allowlist', async () => {
    const r = await handleChat({ ...config, ollamaModels: '' }, input({ ...valid, provider: 'ollama', model: 'llama3' }))
    expect({ status: r.status, kind: errorOf(r).kind }).toEqual({ status: 404, kind: 'unconfigured' })
    await bad({ ...valid, model: 'm-z' }, 'bad-request', 400)
    await bad({ ...valid, provider: 'anthropic', model: 'm-a' }, 'bad-request', 400)
  })
})

describe('chat upstream', () => {
  it('streams the deltas as plain text and sends the whole history', async () => {
    const calls: { url: string, init?: RequestInit }[] = []
    const fetch = async (url: string, init?: RequestInit) => {
      calls.push({ url, init })
      return sseResponse(streamOf([sse(orChunk('Hel')), sse(orChunk('lo'), orChunk(' world'), { choices: [{ delta: {}, finish_reason: 'stop' }] }, '[DONE]')]))
    }
    const history = [{ role: 'user', content: 'one' }, { role: 'assistant', content: 'two' }, { role: 'user', content: 'three' }]
    const r = await handleChat(config, input({ ...valid, messages: history, jsonMode: true }), { fetch })
    expect(r.status).toBe(200)
    expect(r.headers).toMatchObject({ 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' })
    expect(await read(r)).toBe('Hello world')
    const sent = JSON.parse(String(calls[0]!.init?.body))
    expect(sent.messages).toEqual(history)
    expect(sent).toMatchObject({ model: 'm-a', stream: true, response_format: { type: 'json_object' } })
    expect(calls[0]!.url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect((calls[0]!.init?.headers as Record<string, string>).authorization).toBe(`Bearer ${KEY}`)
  })
  it('streams anthropic and ollama too', async () => {
    const a = await handleChat(config, input({ ...valid, provider: 'anthropic', model: 'claude-x' }), {
      fetch: async () => sseResponse(sse({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'A' } }, { type: 'message_stop' }))
    })
    expect(await read(a)).toBe('A')
    const urls: string[] = []
    const o = await handleChat(config, input({ ...valid, provider: 'ollama', model: 'llama3' }), {
      fetch: async (url) => {
        urls.push(url)
        return new Response('{"message":{"content":"O"}}\n{"done":true}\n', { headers: { 'content-type': 'application/x-ndjson' } })
      }
    })
    expect(await read(o)).toBe('O')
    expect(urls[0]).toBe('http://ollama.internal:11434/api/chat')
  })
  it('ignores a base URL, headers and extra fields from the client (SSRF)', async () => {
    const calls: { url: string, init?: RequestInit }[] = []
    const fetch = async (url: string, init?: RequestInit) => {
      calls.push({ url, init })
      return sseResponse(sse(orChunk('ok'), '[DONE]'))
    }
    const r = await handleChat(config, input({
      ...valid, baseUrl: 'https://evil.test', url: 'http://169.254.169.254', headers: { 'authorization': 'Bearer evil', 'x-evil': '1' }, extraBody: { x: 1 }
    }), { fetch })
    await read(r)
    expect(calls[0]!.url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect(JSON.stringify(calls[0]!.init?.headers)).not.toContain('evil')
    expect(String(calls[0]!.init?.body)).not.toContain('evil')
  })
  it('refuses a configured plain http base URL for a key', async () => {
    const r = await handleChat({ ...config, openrouterBaseUrl: 'http://remote.test/v1' }, input(valid), { fetch: boom(new Error('no')) })
    expect(errorOf(r).kind).toBe('unconfigured')
  })
  it.each([
    [401, 502, 'auth'], [403, 502, 'auth'], [402, 502, 'credit'], [429, 429, 'rate'], [408, 429, 'rate'],
    [500, 502, 'server'], [503, 502, 'server'], [400, 502, 'other'], [404, 502, 'other']
  ])('maps upstream %i to %i %s without leaking the body', async (up, status, kind) => {
    const r = await handleChat(config, input(valid), {
      fetch: async () => new Response(JSON.stringify({ error: { message: `leak ${KEY} upstream detail` } }), { status: up })
    })
    expect({ status: r.status, kind: errorOf(r).kind }).toEqual({ status, kind })
    expect(r.body).not.toContain('leak')
    expect(r.body).not.toContain(KEY)
  })
  it('maps a network failure to 502 unreachable', async () => {
    const r = await handleChat(config, input(valid), { fetch: boom(new TypeError(`fetch failed ${KEY}`)) })
    expect({ status: r.status, kind: errorOf(r).kind }).toEqual({ status: 502, kind: 'unreachable' })
    expect(r.body).not.toContain(KEY)
  })
  it('ends the stream with the marker when it breaks after bytes were sent', async () => {
    const r = await handleChat(config, input(valid), {
      fetch: async () => sseResponse(streamOf([sse(orChunk('part'))], 'error'))
    })
    expect(r.status).toBe(200)
    const text = await read(r)
    expect(text).toBe('part\n⟦ai-error:unreachable⟧')
    expect(parseAiErrorMarker(text)).toEqual({ text: 'part', kind: 'unreachable' })
  })
  it('uses the stream error of the upstream as marker without leaking it', async () => {
    const r = await handleChat(config, input(valid), {
      fetch: async () => sseResponse(sse(orChunk('x'), { error: { message: `bad ${KEY}` } }))
    })
    const text = await read(r)
    expect(text).toBe('x\n⟦ai-error:other⟧')
    expect(text).not.toContain(KEY)
  })
  it('aborts the upstream when the client disconnects', async () => {
    const client = new AbortController()
    let upstream: AbortSignal | undefined
    const fetch = async (_url: string, init?: RequestInit) => {
      upstream = init?.signal ?? undefined
      const enc = new TextEncoder()
      return sseResponse(new ReadableStream<Uint8Array>({
        start(c) { c.enqueue(enc.encode(sse(orChunk('a')))) },
        pull: () => new Promise(() => {}) // never ends
      }))
    }
    const r = await handleChat(config, input(valid, { signal: client.signal }), { fetch })
    const reader = (r.body as ReadableStream<Uint8Array>).getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe('a')
    expect(upstream?.aborted).toBe(false)
    client.abort()
    expect(upstream?.aborted).toBe(true)
  })
  it('aborts the upstream when the response stream is cancelled', async () => {
    let upstream: AbortSignal | undefined
    const r = await handleChat(config, input(valid), {
      fetch: async (_url, init) => {
        upstream = init?.signal ?? undefined
        return sseResponse(new ReadableStream<Uint8Array>({
          start(c) { c.enqueue(new TextEncoder().encode(sse(orChunk('a')))) },
          pull: () => new Promise(() => {})
        }))
      }
    })
    await (r.body as ReadableStream<Uint8Array>).cancel()
    expect(upstream?.aborted).toBe(true)
  })
})

describe('guards', () => {
  const ok = () => sseResponse(sse(orChunk('ok'), '[DONE]'))
  it('only POST', async () => {
    const r = await handleChat(config, input(valid, { method: 'GET' }), { fetch: async () => ok() })
    expect(r.status).toBe(405)
    expect(r.headers.allow).toBe('POST')
  })
  it('rejects a cross-site request with 403', async () => {
    for (const headers of [{ 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { origin: 'https://evil.test' }, { origin: 'null' }]) {
      const r = await handleChat(config, input(valid, { headers }), { fetch: async () => ok() })
      expect(r.status, JSON.stringify(headers)).toBe(403)
    }
  })
  it('accepts the same origin and requests without browser headers', async () => {
    for (const headers of [{ 'sec-fetch-site': 'same-origin', 'origin': 'https://app.test' }, { origin: 'https://app.test' }, {}]) {
      const r = await handleChat(config, input(valid, { headers }), { fetch: async () => ok() })
      expect(r.status).toBe(200)
      await read(r)
    }
  })
  it('limits requests per client IP in a sliding window with Retry-After', async () => {
    const limiter = createRateLimiter()
    let now = 1_000_000
    const call = (ip: string) => handleChat(config, input(valid, { ip }), { fetch: async () => ok(), limiter, now: () => now })
    for (let i = 0; i < 3; i++) {
      now += 1000
      await read(await call('9.9.9.9'))
    }
    const limited = await call('9.9.9.9')
    expect({ status: limited.status, kind: errorOf(limited).kind }).toEqual({ status: 429, kind: 'rate' })
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(3590)
    expect((await call('8.8.8.8')).status).toBe(200)
    now += 3_600_000
    expect((await call('9.9.9.9')).status).toBe(200)
  })
  it('a limit of 0 turns the limit off, an empty value means 60', async () => {
    const limiter = createRateLimiter()
    for (let i = 0; i < 70; i++) {
      const r = await handleChat({ ...config, rateLimitPerHour: 0 }, input(valid), { fetch: async () => ok(), limiter })
      expect(r.status).toBe(200)
      await read(r)
    }
    const l2 = createRateLimiter()
    let last = 200
    for (let i = 0; i < 61; i++) {
      const r = await handleChat({ ...config, rateLimitPerHour: '' }, input(valid), { fetch: async () => ok(), limiter: l2 })
      last = r.status
      await read(r)
    }
    expect(last).toBe(429)
  })
  it('the key never shows up in a response header or error', async () => {
    const results = [
      aiStatus(config),
      await handleChat(config, input('x')),
      await handleChat(config, input(valid, { method: 'PUT' })),
      await handleChat(config, input(valid), { fetch: async () => new Response(KEY, { status: 500 }) })
    ]
    for (const r of results) expect(JSON.stringify([r.headers, r.body])).not.toContain('secret-key')
  })
})
