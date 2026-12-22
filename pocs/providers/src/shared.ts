// Shared parts of the provider runners: the error type, option checks and one conversation that keeps its history.

/** What `correctionLoop` (prompt-kit) and the workshop UI call: one prompt in, the answer text out. */
export type PromptRunner = (prompt: string, ctx?: { round?: number, signal?: AbortSignal }) => Promise<string>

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

/** A provider answered with an error status or with a body that has no answer text. Never holds the key or headers. */
export class ProviderError extends Error {
  readonly provider: string
  /** HTTP status; 0 when the response was not usable although the status was 2xx */
  readonly status: number
  /** Short excerpt of the response body */
  readonly body: string

  constructor(provider: string, status: number, message: string, body = '') {
    super(`${provider}: ${message}`)
    this.name = 'ProviderError'
    this.provider = provider
    this.status = status
    this.body = body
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
  /** The request body for the messages to send */
  body: (messages: ChatMessage[]) => Record<string, unknown>
  /** The answer text of a parsed response body, undefined when there is none */
  extract: (json: unknown) => string | undefined
  /** Strings that must never show up in an error (the key) */
  secrets: string[]
}

export function createConversation(config: ConversationConfig): ConversationRunner {
  let messages: ChatMessage[] = []
  const run: PromptRunner = async (prompt, ctx) => {
    const doFetch: FetchLike = config.fetch ?? ((input, init) => globalThis.fetch(input, init))
    const next: ChatMessage[] = [...messages, { role: 'user', content: prompt }]
    const response = await doFetch(config.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...config.headers },
      body: JSON.stringify(config.body(next)),
      signal: ctx?.signal
    })
    const text = await response.text()
    if (!response.ok) {
      throw new ProviderError(config.provider, response.status, `request failed with status ${response.status}`, excerpt(text, config.secrets))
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
    return answer
  }
  return Object.assign(run, {
    reset: () => { messages = [] },
    history: () => messages.map(m => ({ ...m }))
  })
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export { trimSlash }
