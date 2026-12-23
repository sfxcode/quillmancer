import { describe, expect, it } from 'vitest'
import type { FetchLike } from '../src/index'
import { createAnthropicRunner, createOllamaRunner, createOpenRouterRunner, ProviderError } from '../src/index'

const KEY = 'sk-secret-key-123'
const TEXT = ['Hello ', 'w\u00F6rld ', '\u{1F600} ', '**bold**']
const FULL = TEXT.join('')

const sse = (...data: unknown[]) => data.map(d => `data: ${typeof d === 'string' ? d : JSON.stringify(d)}\n\n`).join('')
const lines = (...data: unknown[]) => data.map(d => `${JSON.stringify(d)}\n`).join('')

const providers = [
  {
    name: 'openrouter',
    make: (f: FetchLike) => createOpenRouterRunner({ apiKey: KEY, model: 'm', fetch: f }),
    ok: () => `: keep-alive\n\n${sse(...TEXT.map(t => ({ choices: [{ delta: { content: t }, finish_reason: null }] })), { choices: [{ delta: {}, finish_reason: 'stop' }] }, '[DONE]')}`,
    error: () => sse({ choices: [{ delta: { content: 'Hel' } }] }, { error: { message: `broke ${KEY}` } }),
    cut: () => sse({ choices: [{ delta: { content: 'Hel' } }] }),
    json: (t: string) => ({ choices: [{ message: { content: t } }] }),
    empty: () => sse({ choices: [{ delta: {}, finish_reason: 'stop' }] }, '[DONE]'),
    last: () => sse({ choices: [{ delta: { content: 'Hi' } }] }, '[DONE]')
  },
  {
    name: 'ollama',
    make: (f: FetchLike) => createOllamaRunner({ model: 'm', fetch: f }),
    ok: () => lines(...TEXT.map(t => ({ message: { role: 'assistant', content: t }, done: false })), { message: { role: 'assistant', content: '' }, done: true }),
    error: () => lines({ message: { content: 'Hel' }, done: false }, { error: 'model crashed' }),
    cut: () => lines({ message: { content: 'Hel' }, done: false }),
    json: (t: string) => ({ message: { role: 'assistant', content: t } }),
    empty: () => lines({ message: { content: '' }, done: true }),
    last: () => lines({ message: { content: 'Hi' }, done: false }, { message: { content: '' }, done: true })
  },
  {
    name: 'anthropic',
    make: (f: FetchLike) => createAnthropicRunner({ apiKey: KEY, model: 'm', fetch: f }),
    ok: () => `event: message_start\n${sse({ type: 'message_start' }, { type: 'content_block_start' }, ...TEXT.map(text => ({ type: 'content_block_delta', delta: { type: 'text_delta', text } })), { type: 'ping' }, { type: 'message_stop' })}`,
    error: () => sse({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hel' } }, { type: 'error', error: { type: 'overloaded_error', message: `overloaded ${KEY}` } }),
    cut: () => sse({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hel' } }),
    json: (t: string) => ({ content: [{ type: 'text', text: t }] }),
    empty: () => sse({ type: 'message_stop' }),
    last: () => sse({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hi' } }, { type: 'message_stop' })
  }
]

// A streamed response whose chunks are `size` bytes long, so lines and multi-byte characters are cut anywhere
const streamed = (body: string, size: number, fail?: Error) => {
  const bytes = new TextEncoder().encode(body)
  let offset = 0
  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.length) {
        if (fail) controller.error(fail)
        else controller.close()
        return
      }
      controller.enqueue(bytes.slice(offset, offset + size))
      offset += size
    }
  }), { status: 200 })
}

const fetchOf = (make: () => Response) => {
  const bodies: Array<Record<string, unknown>> = []
  const fn: FetchLike = async (_url, init) => {
    bodies.push(JSON.parse(String(init!.body)))
    return make()
  }
  return { fn, bodies }
}

describe.each(providers)('$name streaming', (p) => {
  it.each([1, 2, 3, 7, 1000])('streams the whole text with chunks of %i bytes', async (size) => {
    const { fn, bodies } = fetchOf(() => streamed(p.ok(), size))
    const run = p.make(fn)
    const partials: string[] = []
    const answer = await run('q', { onPartial: t => partials.push(t) })
    expect(answer).toBe(FULL)
    expect(partials.at(-1)).toBe(FULL)
    expect(partials[0]).toBe('Hello ')
    expect(partials).toHaveLength(TEXT.length)
    expect(bodies[0]!.stream).toBe(true)
    expect(run.history()).toEqual([{ role: 'user', content: 'q' }, { role: 'assistant', content: FULL }])
  })

  it('does not stream without onPartial', async () => {
    const plain = p.name === 'ollama' ? { message: { content: 'x' } } : p.name === 'openrouter' ? { choices: [{ message: { content: 'x' } }] } : { content: [{ type: 'text', text: 'x' }] }
    const { fn, bodies } = fetchOf(() => new Response(JSON.stringify(plain)))
    expect(await p.make(fn)('q')).toBe('x')
    expect(bodies[0]!.stream).not.toBe(true)
  })

  it('rejects on an error inside the stream, keeps no history and does not leak the key', async () => {
    const { fn } = fetchOf(() => streamed(p.error(), 5))
    const run = p.make(fn)
    const partials: string[] = []
    const error = await run('q', { onPartial: t => partials.push(t) }).catch(e => e)
    expect(error).toBeInstanceOf(ProviderError)
    expect(partials).toEqual(['Hel'])
    expect(JSON.stringify([error.message, error.body, error.stack])).not.toContain(KEY)
    expect(run.history()).toEqual([])
  })

  it('rejects on a stream that ends early', async () => {
    const run = p.make(fetchOf(() => streamed(p.cut(), 4)).fn)
    await expect(run('q', { onPartial: () => {} })).rejects.toThrow(/ended before/)
    expect(run.history()).toEqual([])
  })

  it('rejects when the connection dies mid-stream', async () => {
    const run = p.make(fetchOf(() => streamed(p.ok().slice(0, 40), 10, new TypeError('network error'))).fn)
    await expect(run('q', { onPartial: () => {} })).rejects.toThrow('network error')
    expect(run.history()).toEqual([])
  })

  it('rejects on a line that is not JSON', async () => {
    const body = p.name === 'ollama' ? 'not json\n' : 'data: not json\n\n'
    const run = p.make(fetchOf(() => streamed(body, 6)).fn)
    await expect(run('q', { onPartial: () => {} })).rejects.toBeInstanceOf(ProviderError)
  })

  it('keeps the status error of a failed request', async () => {
    const run = p.make(fetchOf(() => new Response(p.name === 'ollama' ? 'bad' : `bad ${KEY}`, { status: 401 })).fn)
    const error = await run('q', { onPartial: () => {} }).catch(e => e)
    expect(error).toBeInstanceOf(ProviderError)
    expect(error.status).toBe(401)
    expect(error.body).not.toContain(KEY)
  })

  it('passes the abort signal and rejects when it aborts mid-stream', async () => {
    const controller = new AbortController()
    let seen: AbortSignal | null | undefined
    const fn: FetchLike = async (_url, init) => {
      seen = init!.signal
      const encoder = new TextEncoder()
      return new Response(new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(encoder.encode(p.cut()))
          init!.signal!.addEventListener('abort', () => c.error(new DOMException('aborted', 'AbortError')))
        }
      }))
    }
    const run = p.make(fn)
    const pending = run('q', { signal: controller.signal, onPartial: () => controller.abort() })
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(seen).toBe(controller.signal)
    expect(run.history()).toEqual([])
  })

  it('accepts an empty streamed answer like the plain path and records the history', async () => {
    const run = p.make(fetchOf(() => streamed(p.empty(), 5)).fn)
    expect(await run('q', { onPartial: () => {} })).toBe('')
    expect(run.history()).toEqual([{ role: 'user', content: 'q' }, { role: 'assistant', content: '' }])
    const plain = p.make(fetchOf(() => Response.json(p.json(''))).fn)
    expect(await plain('q')).toBe('')
    expect(plain.history()).toHaveLength(2)
  })

  it('falls back to the JSON path when a proxy ignores stream and answers with JSON', async () => {
    const run = p.make(fetchOf(() => Response.json(p.json('Plain **answer**'))).fn)
    const partials: string[] = []
    expect(await run('q', { onPartial: t => partials.push(t) })).toBe('Plain **answer**')
    expect(partials).toEqual(['Plain **answer**'])
    expect(run.history()[1]).toEqual({ role: 'assistant', content: 'Plain **answer**' })
  })

  it('stops at the end marker without waiting for the server to close the body', async () => {
    let cancelled = false
    const encoder = new TextEncoder()
    const fn: FetchLike = async () => new Response(new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(encoder.encode(p.last())) // never closes
      },
      cancel() {
        cancelled = true
      }
    }))
    const run = p.make(fn)
    expect(await run('q', { onPartial: () => {} })).toBe('Hi')
    expect(cancelled).toBe(true)
  })

  it('rejects an endless line and keeps no history', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(256 * 1024))
    let sent = 0
    const fn: FetchLike = async () => new Response(new ReadableStream<Uint8Array>({
      pull(c) {
        c.enqueue(chunk) // no newline, never closes
        sent++
      }
    }))
    const run = p.make(fn)
    await expect(run('q', { onPartial: () => {} })).rejects.toBeInstanceOf(ProviderError)
    expect(sent).toBeLessThan(10)
    expect(run.history()).toEqual([])
  })
})

describe('answer size cap', () => {
  it('rejects an answer that grows past the limit and keeps no history', async () => {
    const piece = 'a'.repeat(1024 * 1024)
    const line = new TextEncoder().encode(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`)
    const fn: FetchLike = async () => new Response(new ReadableStream<Uint8Array>({
      pull(c) {
        c.enqueue(line)
      }
    }))
    const run = createOpenRouterRunner({ apiKey: KEY, model: 'm', fetch: fn })
    await expect(run('q', { onPartial: () => {} })).rejects.toBeInstanceOf(ProviderError)
    expect(run.history()).toEqual([])
  })
})
