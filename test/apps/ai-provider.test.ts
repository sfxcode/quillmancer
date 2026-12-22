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
    expect(createRunnerFromSettings(settings({ provider: 'ollama', model: 'm', baseUrl: 'ftp://x' })).problem).toBe('baseUrl')
  })

  it('builds an Ollama runner without a key that talks to the configured fake fetch', async () => {
    const urls: string[] = []
    const fetch = async (url: string) => {
      urls.push(url)
      return new Response(JSON.stringify({ message: { content: 'hi' } }))
    }
    const { runner } = createRunnerFromSettings(settings({ provider: 'ollama', model: 'llama', baseUrl: 'http://box:1/' }), { fetch })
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

describe('defaults and stored settings', () => {
  it('parses non-secret build-time defaults and ignores the rest', () => {
    expect(parseEnvDefaults({ VITE_QUILLMANCER_PROVIDER: ' Ollama ', VITE_QUILLMANCER_MODEL: 'llama3', VITE_QUILLMANCER_OLLAMA_URL: 'http://h:1', VITE_QUILLMANCER_API_KEY: 'nope' }))
      .toEqual({ provider: 'ollama', model: 'llama3', baseUrl: 'http://h:1' })
    expect(parseEnvDefaults({ VITE_QUILLMANCER_PROVIDER: 'bogus' })).toEqual({ provider: 'none', model: '', baseUrl: '' })
    expect(parseEnvDefaults({})).toEqual({ provider: 'none', model: '', baseUrl: '' })
  })

  it('reads stored settings tolerantly and never a stored key', () => {
    const fallback = parseEnvDefaults({})
    expect(readPublicSettings('{{', fallback)).toEqual(fallback)
    expect(readPublicSettings(null, fallback)).toEqual(fallback)
    const read = readPublicSettings(JSON.stringify({ provider: 'anthropic', model: 'm', baseUrl: 3, apiKey: 'sk' }), fallback)
    expect(read).toEqual({ provider: 'anthropic', model: 'm', baseUrl: '' })
  })
})
