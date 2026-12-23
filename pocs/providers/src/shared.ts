// Shared parts of the provider runners: the error type, option checks and one conversation that keeps its history.

/** What `correctionLoop` (prompt-kit) and the workshop UI call: one prompt in, the answer text out. */
export type PromptRunner = (prompt: string, ctx?: PromptContext) => Promise<string>

/** The second argument of a runner. With `onPartial` a provider streams and reports the answer text received so far; without it, one plain request. */
export interface PromptContext {
  round?: number
  signal?: AbortSignal
  onPartial?: (textSoFar: string) => void
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

/** A runner that is a conversation: `history()` is a copy of the messages so far, `reset()` starts over. */
export type ConversationRunner = PromptRunner & {
  reset: () => void
  history: () => ChatMessage[]
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/** Class of a failure by HTTP status: 401/403 auth, 402 credit, 408/429 rate, 5xx server, anything else (also non-HTTP errors) other. */
export type ProviderErrorKind = 'auth' | 'credit' | 'rate' | 'server' | 'other'

export function errorKind(status: number): ProviderErrorKind {
  if (status === 401 || status === 403) return 'auth'
  if (status === 402) return 'credit'
  if (status === 408 || status === 429) return 'rate'
  if (status >= 500 && status <= 599) return 'server'
  return 'other'
}

/** A provider answered with an error status or with a body that has no answer text. Never holds the key or headers. */
export class ProviderError extends Error {
  readonly provider: string
  /** HTTP status; 0 when the response was not usable although the status was 2xx */
  readonly status: number
  /** Short excerpt of the response body */
  readonly body: string
  /** Class of the failure derived from the status; 'other' for errors that are not an HTTP status */
  readonly kind: ProviderErrorKind

  constructor(provider: string, status: number, message: string, body = '') {
    super(`${provider}: ${message}`)
    this.name = 'ProviderError'
    this.provider = provider
    this.status = status
    this.body = body
    this.kind = errorKind(status)
  }
}

export function requireText(provider: string, name: string, value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(`${provider}: option "${name}" is required and must be a non-empty string`)
  return value
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/** Only `localhost`, `127.0.0.1` and `[::1]` (the form of `URL.hostname`) are local; look-alikes such as `localhost.` or `127.0.0.2` are not. */
export function isLocalHost(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname)
}

/** The URL when `raw` is a usable base URL: http(s) only, a host, no credentials, query or fragment; undefined otherwise. */
export function parseBaseUrl(raw: string): URL | undefined {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    if (!url.hostname || url.username || url.password || url.search || url.hash) return undefined
    return url
  } catch {
    return undefined
  }
}

/** A key must go over https, or to a local proxy; `allowInsecureBaseUrl` opts out. Throws a TypeError. Call with the already built URL. */
export function requireSecureBaseUrl(provider: string, url: string, allowInsecure?: boolean): void {
  if (allowInsecure) return
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:' && !isLocalHost(parsed.hostname)) {
    throw new TypeError(`${provider}: option "baseUrl" must use https when an API key is sent (set "allowInsecureBaseUrl" for a local proxy)`)
  }
}

const trimSlash = (url: string) => url.replace(/\/+$/, '')

/** The endpoint URL: `path` appended to the pathname of `baseUrl`. Rejects a base URL that is not http(s) or that holds credentials, a query or a fragment. */
export function buildUrl(provider: string, baseUrl: string, path: string): string {
  let url: URL
  try {
    url = new URL(baseUrl)
  } catch {
    throw new TypeError(`${provider}: option "baseUrl" is not a valid URL`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new TypeError(`${provider}: option "baseUrl" must use http or https`)
  if (url.username || url.password) throw new TypeError(`${provider}: option "baseUrl" must not contain credentials (use "headers")`)
  if (url.search || url.hash) throw new TypeError(`${provider}: option "baseUrl" must not contain a query or a fragment`)
  url.pathname = trimSlash(url.pathname) + path
  return url.toString()
}

const SECRET_HEADER = /authorization|api[-_]?key|token|secret|cookie|auth|session|pass(?:word)?|credential/i

/** What must never show up in an error: the key (as is, without a `Bearer ` prefix, URL-encoded) and the values of secret headers (those matching the default pattern plus the names in `secretHeaders`). */
export function collectSecrets(apiKey: string | undefined, headers: Record<string, string> | undefined, secretHeaders?: string[]): string[] {
  const names = (secretHeaders ?? []).map(n => n.toLowerCase())
  const out = new Set<string>()
  const add = (value: string | undefined) => {
    if (!value) return
    out.add(value)
    out.add(value.replace(/^Bearer\s+/i, ''))
    out.add(encodeURIComponent(value))
  }
  add(apiKey)
  for (const [name, value] of Object.entries(headers ?? {})) {
    if (SECRET_HEADER.test(name) || names.includes(name.toLowerCase())) add(value)
  }
  out.delete('')
  return [...out]
}

// An `{error:{message}}` body (OpenRouter) is reduced to its message; anything else stays as is
const errorText = (text: string): string => {
  try {
    const json: unknown = JSON.parse(text)
    if (isRecord(json) && isRecord(json.error) && typeof json.error.message === 'string' && json.error.message) return json.error.message
  } catch {
    // not JSON: keep the text
  }
  return text
}

const excerpt = (text: string, secrets: string[]) => {
  let out = text
  for (const secret of [...secrets].sort((a, b) => b.length - a.length)) if (secret) out = out.split(secret).join('[redacted]')
  return out.length > 300 ? `${out.slice(0, 300)}...` : out
}

export interface ConversationConfig {
  provider: string
  url: string
  headers: Record<string, string>
  fetch?: FetchLike
  /** The request body for the messages to send; `stream` is true when the answer is streamed */
  body: (messages: ChatMessage[], stream: boolean) => Record<string, unknown>
  /** The answer text of a parsed response body, undefined when there is none */
  extract: (json: unknown) => string | undefined
  /** Strings that must never show up in an error (the key) */
  secrets: string[]
  /** How the streamed body is framed and read; without it the runner never streams */
  stream?: StreamConfig
}

/** One decoded stream event as seen by a provider */
export interface StreamStep {
  /** Answer text to append */
  delta?: string
  /** The provider marked the answer as complete */
  done?: boolean
  /** The provider reported an error inside the stream */
  error?: string
}

export interface StreamConfig {
  /** `sse`: `data:` lines (`[DONE]` is passed as the string `[DONE]`); `ndjson`: one JSON object per line */
  format: 'sse' | 'ndjson'
  /** Reads one parsed event (or the raw `[DONE]` marker) */
  step: (event: unknown) => StreamStep
}

/** Longest line (characters) the stream reader holds while waiting for its end */
export const MAX_STREAM_LINE = 1024 * 1024
/** Longest answer (characters) a stream may add up to */
export const MAX_STREAM_ANSWER = 16 * 1024 * 1024

// Reads the body as lines (the decoder keeps a character that is split across chunks together) and hands each payload on.
// `onLine` returns true to stop: the reader is cancelled without waiting for the server to close the body.
async function readLines(provider: string, body: ReadableStream<Uint8Array>, onLine: (line: string) => boolean): Promise<void> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      let index = buffer.indexOf('\n')
      while (index >= 0) {
        if (onLine(buffer.slice(0, index).replace(/\r$/, ''))) return
        buffer = buffer.slice(index + 1)
        index = buffer.indexOf('\n')
      }
      if (buffer.length > MAX_STREAM_LINE) throw new ProviderError(provider, 0, 'the stream holds a line that is too long')
      if (done) break
    }
    if (buffer.trim()) onLine(buffer.replace(/\r$/, ''))
  } finally {
    reader.cancel().catch(() => {})
  }
}

export function createConversation(config: ConversationConfig): ConversationRunner {
  let messages: ChatMessage[] = []
  const run: PromptRunner = async (prompt, ctx) => {
    const doFetch: FetchLike = config.fetch ?? ((input, init) => globalThis.fetch(input, init))
    const next: ChatMessage[] = [...messages, { role: 'user', content: prompt }]
    const onPartial = config.stream ? ctx?.onPartial : undefined
    const response = await doFetch(config.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...config.headers },
      body: JSON.stringify(config.body(next, !!onPartial)),
      signal: ctx?.signal
    })
    // A proxy may ignore `stream: true` and answer with plain JSON: that goes the plain way
    if (onPartial && response.ok && !isPlainJson(response)) {
      const answer = await readStream(config, response, onPartial)
      messages = [...next, { role: 'assistant', content: answer }]
      return answer
    }
    const text = await response.text()
    if (!response.ok) {
      throw new ProviderError(config.provider, response.status, `request failed with status ${response.status}`, excerpt(errorText(text), config.secrets))
    }
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      throw new ProviderError(config.provider, 0, 'the response is not JSON', excerpt(text, config.secrets))
    }
    const answer = config.extract(json)
    if (typeof answer !== 'string') throw new ProviderError(config.provider, 0, 'the response has no answer text', excerpt(text, config.secrets))
    messages = [...next, { role: 'assistant', content: answer }]
    onPartial?.(answer)
    return answer
  }
  return Object.assign(run, {
    reset: () => { messages = [] },
    history: () => messages.map(m => ({ ...m }))
  })
}

// Only an explicit `application/json` (not `application/x-ndjson`, not `text/event-stream`, not a missing type) is plain JSON
const isPlainJson = (response: Response) => /^\s*application\/json\b/i.test(response.headers.get('content-type') ?? '')

async function readStream(config: ConversationConfig, response: Response, onPartial: (text: string) => void): Promise<string> {
  const { provider, secrets } = config
  const stream = config.stream!
  if (!response.body) throw new ProviderError(provider, 0, 'the response has no stream body')
  let answer = ''
  let finished = false
  const handle = (event: unknown, raw: string) => {
    const step = stream.step(event)
    if (step.error !== undefined) throw new ProviderError(provider, 0, `the stream reported an error: ${excerpt(step.error, secrets)}`, excerpt(raw, secrets))
    if (step.delta) {
      answer += step.delta
      if (answer.length > MAX_STREAM_ANSWER) throw new ProviderError(provider, 0, 'the stream answer is too long')
      onPartial(answer)
    }
    if (step.done) finished = true
  }
  await readLines(provider, response.body, (line) => {
    let payload: string
    if (stream.format === 'sse') {
      // Comments, `event:` and other fields carry no answer text
      if (!line.startsWith('data:')) return finished
      payload = line.slice(5).trim()
      if (payload === '[DONE]') {
        handle('[DONE]', payload)
        return finished
      }
    } else {
      payload = line.trim()
    }
    if (!payload) return finished
    let event: unknown
    try {
      event = JSON.parse(payload)
    } catch {
      throw new ProviderError(provider, 0, 'the stream holds a line that is not JSON', excerpt(payload, secrets))
    }
    handle(event, payload)
    return finished
  })
  if (!finished) throw new ProviderError(provider, 0, 'the stream ended before the answer was complete', excerpt(answer.slice(-100), secrets))
  return answer
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export { trimSlash }
