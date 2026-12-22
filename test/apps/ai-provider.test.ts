import { describe, expect, it } from 'vitest'
import { createRunnerFromSettings, emptySettings, parseEnvDefaults, readPublicSettings } from '../../apps/shell/app/utils/aiProvider'

const settings = (patch: Partial<ReturnType<typeof emptySettings>>) => ({ ...emptySettings(), ...patch })

describe('settings to runner', () => {
  it('gives no runner for "none", whatever else is filled in', () => {
    expect(createRunnerFromSettings(settings({ model: 'm', apiKey: 'k' }))).toEqual({})
  })

  it('names what is missing', () => {
    expect(createRunnerFromSettings(settings({ provider: 'ollama' })).problem).toBe('model')
    expect(createRunnerFromSettings(settings({ provider: 'openrouter', model: 'a/b' })).problem).toBe('apiKey')
    expect(createRunnerFromSettings(settings({ provider: 'anthropic', model: 'm', apiKey: ' ' })).problem).toBe('apiKey')
    expect(createRunnerFromSettings(settings({ provider: 'ollama', model: 'm', baseUrls: { ollama: 'ftp://x' } })).problem).toBe('baseUrl')
  })

  it('builds an Ollama runner without a key that talks to the configured fake fetch', async () => {
    const urls: string[] = []
    const fetch = async (url: string) => {
      urls.push(url)
      return new Response(JSON.stringify({ message: { content: 'hi' } }))
    }
    const { runner } = createRunnerFromSettings(settings({ provider: 'ollama', model: 'llama', baseUrls: { ollama: 'http://box:1/' } }), { fetch })
    expect(await runner!('x')).toBe('hi')
    expect(urls).toEqual(['http://box:1/api/chat'])
    expect(runner!.history()).toHaveLength(2)
  })

  it('sends the browser header and the key only to Anthropic and keeps the key out of errors', async () => {
    const calls: Array<Record<string, string>> = []
    const fetch = async (_: string, init?: RequestInit) => {
      calls.push(init!.headers as Record<string, string>)
      return new Response('bad sk-live-1', { status: 401 })
    }
    const { runner } = createRunnerFromSettings(settings({ provider: 'anthropic', model: 'm', apiKey: 'sk-live-1' }), { fetch })
    const error = await runner!('x').catch(e => e)
    expect(calls[0]!['anthropic-dangerous-direct-browser-access']).toBe('true')
    expect(JSON.stringify([error.message, error.body])).not.toContain('sk-live-1')
  })

  it('builds an OpenRouter runner with its own history per instance', () => {
    const a = createRunnerFromSettings(settings({ provider: 'openrouter', model: 'a/b', apiKey: 'k' })).runner
    const b = createRunnerFromSettings(settings({ provider: 'openrouter', model: 'a/b', apiKey: 'k' })).runner
    expect(a).toBeDefined()
    expect(a).not.toBe(b)
  })
})

describe('base URL of the provider', () => {
  const urls: string[] = []
  const fetch = async (url: string) => {
    urls.push(url)
    return new Response(JSON.stringify({ content: [{ type: 'text', text: 'ok' }] }))
  }

  it('does not carry the Ollama base URL over to a keyed provider', async () => {
    urls.length = 0
    const s = settings({ provider: 'anthropic', model: 'm', apiKey: 'sk-1', baseUrls: { ollama: 'http://localhost:11434' } })
    await createRunnerFromSettings(s, { fetch }).runner!('x')
    expect(urls).toEqual(['https://api.anthropic.com/v1/messages'])
  })

  it('rejects http with a key, but allows https and a local proxy', async () => {
    const build = (provider: 'anthropic' | 'openrouter', baseUrl: string) => createRunnerFromSettings(settings({ provider, model: 'm', apiKey: 'k', baseUrls: { [provider]: baseUrl } }), { fetch })
    expect(build('anthropic', 'http://example.com').problem).toBe('baseUrlInsecure')
    expect(build('openrouter', 'http://192.168.1.5:8080').problem).toBe('baseUrlInsecure')
    expect(build('anthropic', 'https://proxy.example.com/x').runner).toBeDefined()
    for (const local of ['http://localhost:8787', 'http://127.0.0.1:8787', 'http://[::1]:8787']) expect(build('anthropic', local).runner).toBeDefined()
    urls.length = 0
    await build('anthropic', 'http://localhost:8787/').runner!('x')
    expect(urls).toEqual(['http://localhost:8787/v1/messages'])
  })

  it('rejects bad schemes, credentials, query and fragment', () => {
    for (const bad of ['ftp://x', 'javascript:alert(1)', 'file:///etc', 'http://', 'https://u:p@example.com', 'https://u@example.com', 'https://example.com?a=1', 'https://example.com#x', 'not a url']) {
      expect(createRunnerFromSettings(settings({ provider: 'ollama', model: 'm', baseUrls: { ollama: bad } })).problem, bad).toBe('baseUrl')
    }
  })
})

describe('base URL edge hosts', () => {
  const make = (baseUrl: string) => createRunnerFromSettings(settings({ provider: 'openrouter', model: 'm', apiKey: 'sk-1', baseUrls: { openrouter: baseUrl } }))
  it('rejects these with a key', () => {
    for (const url of ['http://localhost.', 'http://localhost.evil.com', 'http://127.0.0.1.evil.com', 'http://[::ffff:127.0.0.1]', 'http://127.0.0.2', 'http://evil.com\\@127.0.0.1', 'http://127.0.0.1#@evil.com', 'http://evil.com#@localhost', 'ws://localhost', 'HTTP://evil']) {
      expect(make(url).runner, url).toBeUndefined()
      expect(make(url).problem, url).toMatch(/^baseUrl/)
    }
  })
  it('allows local hosts', () => {
    for (const url of ['http://[::1]:8080', 'http://127.0.0.1:8080', 'http://localhost:8080']) expect(make(url).runner, url).toBeDefined()
  })
})

describe('defaults and stored settings', () => {
  it('parses non-secret build-time defaults and ignores the rest', () => {
    expect(parseEnvDefaults({ VITE_QUILLMANCER_PROVIDER: ' Ollama ', VITE_QUILLMANCER_MODEL: 'llama3', VITE_QUILLMANCER_OLLAMA_URL: 'http://h:1', VITE_QUILLMANCER_API_KEY: 'nope' }))
      .toEqual({ provider: 'ollama', model: 'llama3', baseUrls: { ollama: 'http://h:1' } })
    expect(parseEnvDefaults({ VITE_QUILLMANCER_PROVIDER: 'bogus' })).toEqual({ provider: 'none', model: '', baseUrls: {} })
    expect(parseEnvDefaults({})).toEqual({ provider: 'none', model: '', baseUrls: {} })
  })

  it('ignores prototype keys in stored baseUrls', () => {
    const raw = '{"provider":"anthropic","baseUrls":{"__proto__":"https://evil.example","constructor":"https://evil.example","anthropic":"https://p.example"}}'
    const read = readPublicSettings(raw, parseEnvDefaults({}))
    expect(Object.keys(read.baseUrls)).toEqual(['anthropic'])
    expect(({} as Record<string, unknown>).evil).toBeUndefined()
    expect(Object.getPrototypeOf(read.baseUrls)).toBe(Object.prototype)
  })

  it('reads stored settings tolerantly and never a stored key', () => {
    const fallback = parseEnvDefaults({})
    expect(readPublicSettings('{{', fallback)).toEqual(fallback)
    expect(readPublicSettings(null, fallback)).toEqual(fallback)
    const read = readPublicSettings(JSON.stringify({ provider: 'anthropic', model: 'm', baseUrl: 3, apiKey: 'sk' }), fallback)
    expect(read).toEqual({ provider: 'anthropic', model: 'm', baseUrls: {} })
  })

  it('tolerates the old single baseUrl: kept for Ollama only, never moved to a keyed provider', () => {
    const fallback = parseEnvDefaults({})
    expect(readPublicSettings(JSON.stringify({ provider: 'ollama', model: 'm', baseUrl: 'http://localhost:11434' }), fallback).baseUrls).toEqual({ ollama: 'http://localhost:11434' })
    expect(readPublicSettings(JSON.stringify({ provider: 'anthropic', model: 'm', baseUrl: 'http://localhost:11434' }), fallback).baseUrls).toEqual({})
    expect(readPublicSettings(JSON.stringify({ provider: 'anthropic', baseUrls: { anthropic: 'https://p.example', ollama: 5, none: 'x' } }), fallback).baseUrls).toEqual({ anthropic: 'https://p.example' })
    expect(readPublicSettings(JSON.stringify({ provider: 'ollama', baseUrls: [] }), fallback).baseUrls).toEqual({})
  })

  it('applies the Ollama env default to Ollama only', () => {
    const defaults = parseEnvDefaults({ VITE_QUILLMANCER_PROVIDER: 'anthropic', VITE_QUILLMANCER_OLLAMA_URL: 'http://h:1' })
    expect(defaults.baseUrls).toEqual({ ollama: 'http://h:1' })
    expect(defaults.baseUrls.anthropic).toBeUndefined()
  })
})
