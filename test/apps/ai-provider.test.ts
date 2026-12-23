import { describe, expect, it } from 'vitest'
import { AiError, createChatRunner, parseAiStatus, readSelection, serializeSelection, validateSelection } from '../../apps/shell/app/utils/aiProvider'
import type { AiSelection, AiStatus, FetchLike } from '../../apps/shell/app/utils/aiProvider'
import { formatAiErrorMarker } from '../../apps/shell/shared/aiMarker'

const status: AiStatus = {
  providers: [
    { id: 'openrouter', models: ['a/b', 'c/d'], defaultModel: 'a/b' },
    { id: 'ollama', models: ['llama3'], defaultModel: 'llama3' }
  ],
  defaultProvider: 'openrouter'
}
const encoder = new TextEncoder()
function streamOf(chunks: Uint8Array[]) {
  return new ReadableStream<Uint8Array>({
    start(c) {
      for (const chunk of chunks) c.enqueue(chunk)
      c.close()
    }
  })
}
const textResponse = (chunks: Array<string | Uint8Array>, init?: ResponseInit) =>
  new Response(streamOf(chunks.map(c => typeof c === 'string' ? encoder.encode(c) : c)), { status: 200, ...init })
const jsonResponse = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const selection: AiSelection = { provider: 'openrouter', model: 'a/b' }

function runnerWith(respond: FetchLike, sel: AiSelection | null = selection, extra: { jsonMode?: boolean } = {}) {
  const requests: Array<{ url: string, init: Parameters<FetchLike>[1] }> = []
  const fetch: FetchLike = async (url, init) => {
    requests.push({ url, init })
    return respond(url, init)
  }
  return { runner: createChatRunner({ selection: () => sel, fetch, ...extra }), requests }
}

describe('chat runner', () => {
  it('keeps the history only after a successful answer and sends all of it', async () => {
    let n = 0
    const { runner, requests } = runnerWith(async () => n++ === 1 ? jsonResponse({ kind: 'rate', message: 'slow down' }, 429) : textResponse(['one']))
    expect(await runner('first')).toBe('one')
    await expect(runner('second')).rejects.toMatchObject({ kind: 'rate' })
    expect(runner.history()).toEqual([{ role: 'user', content: 'first' }, { role: 'assistant', content: 'one' }])
    await runner('third')
    expect(JSON.parse(requests[2]!.init.body).messages).toEqual([
      { role: 'user', content: 'first' }, { role: 'assistant', content: 'one' }, { role: 'user', content: 'third' }
    ])
    runner.reset()
    expect(runner.history()).toEqual([])
  })

  it('streams partial text, also when a multi-byte character is split across chunks', async () => {
    const bytes = encoder.encode('Gr\u00FC\u00DFe \u{1F409}!')
    const cut = bytes.indexOf(0xC3) + 1 // inside the umlaut
    const cut2 = bytes.indexOf(0xF0) + 2 // inside the dragon
    const { runner } = runnerWith(async () => textResponse([bytes.slice(0, cut), bytes.slice(cut, cut2), bytes.slice(cut2)]))
    const partials: string[] = []
    const answer = await runner('x', { onPartial: t => partials.push(t) })
    expect(answer).toBe('Gr\u00FC\u00DFe \u{1F409}!')
    expect(partials.at(-1)).toBe('Gr\u00FC\u00DFe \u{1F409}!')
    expect(partials.length).toBe(3)
    expect(partials.every(p => !p.includes('�'))).toBe(true)
  })

  it('turns a marker at the end into a typed error, strips it from partials and keeps the history', async () => {
    const { runner } = runnerWith(async () => textResponse(['half an ans', `wer${formatAiErrorMarker('credit')}`]))
    const partials: string[] = []
    const error = await runner('x', { onPartial: t => partials.push(t) }).catch(e => e)
    expect(error).toBeInstanceOf(AiError)
    expect(error.kind).toBe('credit')
    expect(partials.at(-1)).toBe('half an answer')
    expect(runner.history()).toEqual([])
  })

  it('maps JSON error bodies to an AiError with kind and server message', async () => {
    const { runner } = runnerWith(async () => jsonResponse({ kind: 'auth', message: 'key rejected' }, 502))
    const error = await runner('x').catch(e => e)
    expect(error).toMatchObject({ name: 'AiError', kind: 'auth', message: 'key rejected' })
    const odd = await runnerWith(async () => jsonResponse({ kind: 'mystery' }, 400)).runner('x').catch(e => e)
    expect(odd.kind).toBe('other')
    const html = await runnerWith(async () => new Response('<html>', { status: 404 })).runner('x').catch(e => e)
    expect(html.kind).toBe('other')
  })

  it('reports an unreachable server and an off selection', async () => {
    const down = await runnerWith(async () => {
      throw new TypeError('fetch failed')
    }).runner('x').catch(e => e)
    expect(down.kind).toBe('unreachable')
    const off = await runnerWith(async () => textResponse(['x']), null).runner('x').catch(e => e)
    expect(off.kind).toBe('unconfigured')
  })

  it('passes an abort on and rethrows it as it is', async () => {
    const controller = new AbortController()
    const { runner, requests } = runnerWith(async (_, init) => {
      controller.abort()
      if (init.signal?.aborted) throw new DOMException('aborted', 'AbortError')
      return textResponse(['x'])
    })
    const error = await runner('x', { signal: controller.signal }).catch(e => e)
    expect(error.name).toBe('AbortError')
    expect(requests[0]!.init.signal).toBe(controller.signal)
    expect(runner.history()).toEqual([])
  })

  it('sends nothing but provider, model, messages and jsonMode, and no key header', async () => {
    const { runner, requests } = runnerWith(async () => textResponse(['x']), selection, { jsonMode: true })
    await runner('hello')
    const { url, init } = requests[0]!
    expect(url).toBe('/api/ai/chat')
    expect(init.method).toBe('POST')
    expect(Object.keys(init.headers)).toEqual(['content-type'])
    expect(Object.keys(JSON.parse(init.body)).sort()).toEqual(['jsonMode', 'messages', 'model', 'provider'])
    expect(JSON.parse(init.body)).toMatchObject({ provider: 'openrouter', model: 'a/b', jsonMode: true })
    const plain = runnerWith(async () => textResponse(['x']))
    await plain.runner('hello')
    expect(Object.keys(JSON.parse(plain.requests[0]!.init.body)).sort()).toEqual(['messages', 'model', 'provider'])
  })

  it('keeps separate conversations per runner instance', async () => {
    const a = runnerWith(async () => textResponse(['a'])).runner
    const b = runnerWith(async () => textResponse(['b'])).runner
    await a('x')
    expect(b.history()).toEqual([])
  })
})

describe('status and selection', () => {
  it('accepts the status shape only', () => {
    expect(parseAiStatus(status)).toEqual(status)
    expect(parseAiStatus('<html>')).toBeNull()
    expect(parseAiStatus(null)).toBeNull()
    expect(parseAiStatus({ providers: [{ id: 'bogus', models: [], defaultModel: '' }] })).toBeNull()
    expect(parseAiStatus({ providers: [], defaultProvider: 'ollama' })).toEqual({ providers: [], defaultProvider: null })
  })

  it('validates a choice against the status and falls back to the default', () => {
    expect(validateSelection({ provider: 'ollama', model: 'llama3' }, status)).toEqual({ provider: 'ollama', model: 'llama3' })
    expect(validateSelection({ provider: 'openrouter', model: 'zzz' }, status)).toEqual({ provider: 'openrouter', model: 'a/b' })
    expect(validateSelection({ provider: 'anthropic', model: 'm' }, status)).toEqual({ provider: 'openrouter', model: 'a/b' })
    expect(validateSelection({ provider: 'ollama' }, status)).toEqual({ provider: 'ollama', model: 'llama3' })
    expect(validateSelection(null, { ...status, defaultProvider: null })).toBeNull()
    expect(validateSelection({ provider: 'ollama', model: 'llama3' }, null)).toBeNull()
  })

  it('persists provider and model only and reads them back', () => {
    const raw = serializeSelection({ provider: 'ollama', model: 'llama3' })
    expect(JSON.parse(raw)).toEqual({ provider: 'ollama', model: 'llama3' })
    expect(readSelection(raw, status)).toEqual({ provider: 'ollama', model: 'llama3' })
  })

  it('keeps an explicit "off", and follows the default for nothing or garbage stored', () => {
    expect(readSelection(serializeSelection(null), status)).toBeNull()
    expect(readSelection(null, status)).toEqual({ provider: 'openrouter', model: 'a/b' })
    expect(readSelection('{{', status)).toEqual({ provider: 'openrouter', model: 'a/b' })
    expect(readSelection('{"provider":"gone","model":"x"}', status)).toEqual({ provider: 'openrouter', model: 'a/b' })
    expect(readSelection('{"provider":"ollama","model":"gone","apiKey":"sk"}', status)).toEqual({ provider: 'ollama', model: 'llama3' })
  })

  it('is off without an AI server', () => {
    expect(readSelection(serializeSelection({ provider: 'ollama', model: 'llama3' }), null)).toBeNull()
  })
})
