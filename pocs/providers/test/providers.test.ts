import { describe, expect, it } from 'vitest'
import { correctionLoop } from '@sfxcode/quillmancer-prompt-kit'
import { checkDraft, readDraft } from '@sfxcode/quillmancer-story-format'
import type { FetchLike } from '../src/index'
import { createAnthropicRunner, createOllamaRunner, createOpenRouterRunner, ProviderError } from '../src/index'

const KEY = 'sk-secret-key-123'

interface Call { url: string, init: RequestInit, body: { messages: Array<{ role: string, content: string }> } & Record<string, unknown> }
const fakeFetch = (replies: Array<{ status?: number, body: unknown }>) => {
  const calls: Call[] = []
  const fn = async (url: string, init?: RequestInit) => {
    calls.push({ url, init: init!, body: JSON.parse(String(init!.body)) })
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)]!
    return new Response(typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body), { status: reply.status ?? 200 })
  }
  return { fn, calls }
}
const headersOf = (call: Call) => call.init.headers as Record<string, string>

const providers = [
  {
    name: 'openrouter',
    make: (f: FetchLike, extra = {}) => createOpenRouterRunner({ apiKey: KEY, model: 'm', fetch: f, ...extra }),
    ok: (text: string) => ({ choices: [{ message: { content: text } }] }),
    malformed: { choices: [] }
  },
  {
    name: 'ollama',
    make: (f: FetchLike, extra = {}) => createOllamaRunner({ model: 'm', fetch: f, ...extra }),
    ok: (text: string) => ({ message: { role: 'assistant', content: text } }),
    malformed: { done: true }
  },
  {
    name: 'anthropic',
    make: (f: FetchLike, extra = {}) => createAnthropicRunner({ apiKey: KEY, model: 'm', fetch: f, ...extra }),
    ok: (text: string) => ({ content: [{ type: 'text', text }] }),
    malformed: { content: [] }
  }
]

describe.each(providers)('$name runner', (p) => {
  it('keeps a conversation and extends it on success only', async () => {
    const { fn, calls } = fakeFetch([{ body: p.ok('a1') }, { status: 500, body: 'boom' }, { body: p.ok('a2') }])
    const run = p.make(fn)
    expect(await run('q1', { round: 1 })).toBe('a1')
    await expect(run('q2')).rejects.toBeInstanceOf(ProviderError)
    expect(run.history()).toEqual([{ role: 'user', content: 'q1' }, { role: 'assistant', content: 'a1' }])
    expect(await run('q3')).toBe('a2')
    expect(calls[2]!.body.messages.filter(m => m.role !== 'system')).toEqual([
      { role: 'user', content: 'q1' }, { role: 'assistant', content: 'a1' }, { role: 'user', content: 'q3' }
    ])
    run.reset()
    expect(run.history()).toEqual([])
  })

  it('throws a ProviderError for a non-2xx status without leaking the key', async () => {
    const { fn } = fakeFetch([{ status: 401, body: p.name === 'ollama' ? 'unauthorized' : `invalid key ${KEY}` }])
    const error = await p.make(fn)('hi').catch(e => e)
    expect(error).toBeInstanceOf(ProviderError)
    expect(error.status).toBe(401)
    expect(error.provider).toBe(p.name)
    expect(JSON.stringify([error.message, error.body, error.stack])).not.toContain(KEY)
  })

  it('throws a ProviderError for a malformed body', async () => {
    for (const body of [p.malformed, 'not json', [], null]) {
      const { fn } = fakeFetch([{ body }])
      const run = p.make(fn)
      await expect(run('hi')).rejects.toBeInstanceOf(ProviderError)
      expect(run.history()).toEqual([])
    }
  })

  it('sends extra headers after the defaults and keeps them out of errors', async () => {
    const ok = fakeFetch([{ body: p.ok('a') }])
    await p.make(ok.fn, { headers: { 'x-proxy-token': 'tok-777', 'content-type': 'application/json; charset=utf-8' } })('hi')
    expect(headersOf(ok.calls[0]!)['x-proxy-token']).toBe('tok-777')
    expect(headersOf(ok.calls[0]!)['content-type']).toBe('application/json; charset=utf-8')
    const failing = fakeFetch([{ status: 403, body: `denied tok-777 ${p.name === 'ollama' ? '' : KEY}` }])
    const error = await p.make(failing.fn, { headers: { 'x-proxy-token': 'tok-777' } })('hi').catch(e => e)
    expect(JSON.stringify([error.message, error.body, error.stack])).not.toMatch(/tok-777|sk-secret/)
  })

  it('redacts the key in its variants but not harmless header values', async () => {
    const body = `true ${KEY} Bearer ${KEY} ${encodeURIComponent(KEY)} custom-secret-9 keep-me`
    const { fn } = fakeFetch([{ status: 400, body }])
    const headers = { 'anthropic-dangerous-direct-browser-access': 'true', 'x-custom': 'custom-secret-9', 'x-note': 'keep-me' }
    const error = await p.make(fn, { headers, secretHeaders: ['X-Custom'] })('hi').catch(e => e)
    if (p.name !== 'ollama') expect(error.body).not.toContain(KEY)
    expect(error.body).toContain('true')
    expect(error.body).toContain('keep-me')
    expect(error.body).not.toContain('custom-secret-9')
  })

  it('rejects a baseUrl with credentials, a query, a fragment or another scheme at factory time', () => {
    for (const baseUrl of ['https://u:p@x.example', 'https://x.example/?a=1', 'https://x.example/#f', 'ftp://x.example', 'nope']) {
      expect(() => p.make(async () => new Response(''), { baseUrl }), baseUrl).toThrow(TypeError)
    }
  })

  it('appends the path to the pathname of the baseUrl', async () => {
    const ok = fakeFetch([{ body: p.ok('a') }])
    await p.make(ok.fn, { baseUrl: 'https://proxy.example/prefix//' })('hi')
    expect(new URL(ok.calls[0]!.url).pathname.startsWith('/prefix/')).toBe(true)
    expect(ok.calls[0]!.url).not.toContain('//api')
  })

  it('passes the signal and propagates an abort', async () => {
    const controller = new AbortController()
    let seen: AbortSignal | undefined
    const fn = async (_url: string, init?: RequestInit) => {
      seen = init!.signal as AbortSignal
      controller.abort()
      throw new DOMException('aborted', 'AbortError')
    }
    const run = p.make(fn)
    await expect(run('hi', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' })
    expect(seen).toBe(controller.signal)
    expect(run.history()).toEqual([])
  })
})

describe('request shapes', () => {
  it('openrouter', async () => {
    const { fn, calls } = fakeFetch([{ body: { choices: [{ message: { content: 'x' } }] } }])
    await createOpenRouterRunner({ apiKey: KEY, model: 'a/b', system: 'sys', temperature: 0.2, maxTokens: 100, fetch: fn })('hi')
    const call = calls[0]!
    expect(call.url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect(headersOf(call).authorization).toBe(`Bearer ${KEY}`)
    expect(call.body).toEqual({ model: 'a/b', messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'hi' }], temperature: 0.2, max_tokens: 100 })
  })

  it('ollama', async () => {
    const { fn, calls } = fakeFetch([{ body: { message: { content: 'x' } } }])
    await createOllamaRunner({ model: 'llama', system: 'sys', options: { temperature: 0 }, baseUrl: 'http://host:1/', fetch: fn })('hi')
    const call = calls[0]!
    expect(call.url).toBe('http://host:1/api/chat')
    expect(call.body).toEqual({ model: 'llama', stream: false, messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'hi' }], options: { temperature: 0 } })
    expect(JSON.stringify(headersOf(call))).not.toContain('authorization')
  })

  it('anthropic', async () => {
    const { fn, calls } = fakeFetch([{ body: { content: [{ type: 'text', text: 'x' }] } }])
    await createAnthropicRunner({ apiKey: KEY, model: 'claude-sonnet-5-5', system: 'sys', fetch: fn })('hi')
    const call = calls[0]!
    expect(call.url).toBe('https://api.anthropic.com/v1/messages')
    expect(headersOf(call)['x-api-key']).toBe(KEY)
    expect(headersOf(call)['anthropic-version']).toBe('2023-06-01')
    expect(call.body).toEqual({ model: 'claude-sonnet-5-5', max_tokens: 8192, system: 'sys', messages: [{ role: 'user', content: 'hi' }] })
    expect(String(call.init.body)).not.toContain(KEY)
  })
})

describe('option validation', () => {
  it('rejects empty keys and models', () => {
    expect(() => createOpenRouterRunner({ apiKey: '', model: 'm' })).toThrow(/apiKey/)
    expect(() => createOpenRouterRunner({ apiKey: 'k', model: ' ' })).toThrow(/model/)
    expect(() => createOllamaRunner({ model: '' })).toThrow(/model/)
    expect(() => createAnthropicRunner({ apiKey: '', model: 'm' })).toThrow(/apiKey/)
    expect(() => createAnthropicRunner({ apiKey: 'k', model: '' })).toThrow(/model/)
  })
})

describe('secret headers', () => {
  const failing = () => fakeFetch([{ status: 400, body: 'x dflt-1 extra-2 cookie-3 sess-4 pw-5 open-6' }])
  const run = async (headers: Record<string, string>, secretHeaders?: string[]) => {
    const { fn } = failing()
    return createOpenRouterRunner({ apiKey: KEY, model: 'm', fetch: fn, headers, ...(secretHeaders && { secretHeaders }) })('hi').catch(e => e)
  }
  it('extends the default pattern with the explicit names', async () => {
    const error = await run({ 'authorization': 'Bearer dflt-1', 'x-custom': 'extra-2', 'cookie': 'cookie-3', 'x-session-id': 'sess-4', 'password': 'pw-5', 'x-open': 'open-6' }, ['X-Custom'])
    expect(error.body).not.toMatch(/dflt-1|extra-2|cookie-3|sess-4|pw-5/)
    expect(error.body).toContain('open-6')
  })
  it('still redacts an auth header when other names are given', async () => {
    const error = await run({ 'x-auth': 'dflt-1' }, ['x-other'])
    expect(error.body).not.toContain('dflt-1')
  })
  it('keeps the harmless browser-access header readable', async () => {
    const { fn } = fakeFetch([{ status: 400, body: 'true' }])
    const error = await createAnthropicRunner({ apiKey: KEY, model: 'm', fetch: fn, headers: { 'anthropic-dangerous-direct-browser-access': 'true' } })('hi').catch(e => e)
    expect(error.body).toBe('true')
  })
})

describe('insecure base urls', () => {
  const makers = [createOpenRouterRunner, createAnthropicRunner]
  it.each(makers.map(m => [m.name, m] as const))('%s requires https for a keyed remote base url', (_n, make) => {
    const fn = async () => new Response('')
    expect(() => make({ apiKey: KEY, model: 'm', baseUrl: 'http://proxy.example', fetch: fn })).toThrow(TypeError)
    expect(() => make({ apiKey: KEY, model: 'm', baseUrl: 'http://proxy.example', allowInsecureBaseUrl: true, fetch: fn })).not.toThrow()
    for (const baseUrl of ['http://localhost:8080', 'http://127.0.0.1:8080', 'http://[::1]:8080', 'https://proxy.example']) {
      expect(() => make({ apiKey: KEY, model: 'm', baseUrl, fetch: fn }), baseUrl).not.toThrow()
    }
  })
  it('exempts ollama', () => {
    expect(() => createOllamaRunner({ model: 'm', baseUrl: 'http://gpu-box:11434' })).not.toThrow()
  })
})

describe('with correctionLoop', () => {
  it('corrects an invalid answer in the same conversation', async () => {
    const draft = { campaign: { name: 'The Silent Bells', description: 'A village.' }, entries: [], encounters: [], sessions: [] }
    const { fn, calls } = fakeFetch([
      { body: { content: [{ type: 'text', text: 'Sorry, no JSON here.' }] } },
      { body: { content: [{ type: 'text', text: JSON.stringify(draft) }] } }
    ])
    const run = createAnthropicRunner({ apiKey: KEY, model: 'claude-sonnet-5-5', fetch: fn })
    const result = await correctionLoop({
      prompt: 'Write a draft',
      run,
      evaluate: (answer) => {
        const read = readDraft(answer)
        if (!read.data) return { ok: false, findings: read.findings, truncated: read.truncated }
        const checked = checkDraft(read.data)
        const errors = checked.findings.filter(f => f.level === 'error')
        return errors.length || !checked.draft ? { ok: false, findings: errors } : { ok: true, result: checked.draft, findings: [] }
      }
    })
    expect(result.reason).toBe('valid')
    expect(result.result?.campaign.name).toBe('The Silent Bells')
    expect(calls).toHaveLength(2)
    expect(calls[1]!.body.messages).toHaveLength(3)
    expect(run.history()).toHaveLength(4)
  })
})
