// The AI routes as pure functions: config, request-ish input and an injected fetch in, a response description out.
// The h3 handlers in server/api/ai are thin wrappers. Relative imports only, so the tests run without Nuxt.
import { ProviderError, createAnthropicRunner, createOllamaRunner, createOpenRouterRunner } from '@sfxcode/quillmancer-providers'
import type { ConversationRunner, FetchLike } from '@sfxcode/quillmancer-providers'
import { formatAiErrorMarker } from '../../shared/aiMarker'
import type { AiErrorKind } from '../../shared/aiMarker'

export const AI_PROVIDER_IDS = ['openrouter', 'anthropic', 'ollama'] as const
export type AiProviderId = typeof AI_PROVIDER_IDS[number]

/** The private `runtimeConfig.ai` block. Env values arrive as strings, so numbers are coerced on use. */
export interface AiConfig {
  defaultProvider?: string
  openrouterApiKey?: string
  anthropicApiKey?: string
  ollamaUrl?: string
  openrouterModels?: string
  anthropicModels?: string
  ollamaModels?: string
  openrouterBaseUrl?: string
  anthropicBaseUrl?: string
  openrouterServiceTier?: string
  maxPromptChars?: number | string
  rateLimitPerHour?: number | string
}

export const MAX_MESSAGES = 64
export const DEFAULT_MAX_PROMPT_CHARS = 400000

/** What a route answers: a status, headers and a text or a byte stream. */
export interface AiResult {
  status: number
  headers: Record<string, string>
  body: string | ReadableStream<Uint8Array>
}

export interface AiChatInput {
  method: string
  /** Header names in lower case */
  headers: Record<string, string | undefined>
  /** The `Host` the request was addressed to (forwarded host first) */
  host?: string
  ip: string
  /** The raw body; undefined when it exceeded the size cap while reading */
  body?: string
  signal?: AbortSignal
}

export interface RateLimiter {
  /** Counts one request; `retryAfter` is in seconds when the limit is reached */
  hit: (key: string, limit: number, now?: number) => { ok: boolean, retryAfter: number }
}

export interface AiDeps {
  fetch?: FetchLike
  limiter?: RateLimiter
  now?: () => number
}

const MESSAGES: Record<AiErrorKind, string> = {
  'auth': 'The AI provider refused the server credentials.',
  'credit': 'The AI provider reports that the credit is used up.',
  'rate': 'Too many requests. Try again later.',
  'server': 'The AI provider had an internal error.',
  'other': 'The AI provider could not answer the request.',
  'bad-request': 'The request is not valid.',
  'too-large': 'The request is too large.',
  'unconfigured': 'This AI provider is not available.',
  'unreachable': 'The AI provider could not be reached.'
}

const STATUS: Record<AiErrorKind, number> = {
  'auth': 502, 'credit': 502, 'rate': 429, 'server': 502, 'other': 502,
  'bad-request': 400, 'too-large': 413, 'unconfigured': 404, 'unreachable': 502
}

const NO_STORE = { 'cache-control': 'no-store' }

const json = (status: number, value: unknown, extra: Record<string, string> = {}): AiResult => ({
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', ...NO_STORE, ...extra },
  body: JSON.stringify(value)
})

/** A JSON error with a constant text; the status follows the kind unless `status` is given. */
export function aiError(kind: AiErrorKind, status = STATUS[kind], extra: Record<string, string> = {}): AiResult {
  return json(status, { kind, message: MESSAGES[kind] }, extra)
}

const list = (value: string | undefined) => [...new Set((value ?? '').split(',').map(s => s.trim()).filter(Boolean))]
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** The model allowlist of a provider when it is configured (key or URL, and models), else undefined. */
export function providerModels(config: AiConfig, id: AiProviderId): string[] | undefined {
  const credential = id === 'openrouter' ? config.openrouterApiKey : id === 'anthropic' ? config.anthropicApiKey : config.ollamaUrl
  const models = list(config[`${id}Models`])
  return text(credential) && models.length ? models : undefined
}

export function aiStatus(config: AiConfig): AiResult {
  const providers = AI_PROVIDER_IDS.flatMap((id) => {
    const models = providerModels(config, id)
    return models ? [{ id, models, defaultModel: models[0]! }] : []
  })
  const wanted = text(config.defaultProvider)
  const defaultProvider = providers.some(p => p.id === wanted) ? wanted : null
  return json(200, { providers, defaultProvider })
}

const positive = (value: unknown, fallback: number) => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
}

/** Requests per hour and client; an unset or empty value means 60, an explicit 0 turns the limit off. */
const rateLimit = (config: AiConfig) => {
  const raw = config.rateLimitPerHour
  if (raw === undefined || raw === '') return 60
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 60
}

/** Byte cap for the raw JSON body of a chat request (the text cap in characters, up to 4 bytes each, plus framing). */
export const maxBodyBytes = (config: AiConfig) => positive(config.maxPromptChars, DEFAULT_MAX_PROMPT_CHARS) * 4 + 16384

/** An in-memory sliding window per key. Per instance; the credit limit on the key is the hard cap. */
export function createRateLimiter(windowMs = 3600000, maxKeys = 10000): RateLimiter {
  const hits = new Map<string, number[]>()
  return {
    hit(key, limit, now = Date.now()) {
      if (!(limit > 0)) return { ok: true, retryAfter: 0 }
      const recent = (hits.get(key) ?? []).filter(t => now - t < windowMs)
      if (recent.length >= limit) {
        hits.set(key, recent)
        return { ok: false, retryAfter: Math.max(1, Math.ceil((recent[0]! + windowMs - now) / 1000)) }
      }
      recent.push(now)
      hits.delete(key)
      hits.set(key, recent)
      if (hits.size > maxKeys) {
        for (const [k, times] of hits) {
          if (!times.some(t => now - t < windowMs)) hits.delete(k)
        }
        // still too many live keys: drop the oldest ones
        for (const k of hits.keys()) {
          if (hits.size <= maxKeys) break
          hits.delete(k)
        }
      }
      return { ok: true, retryAfter: 0 }
    }
  }
}

/** A cross-site request is refused. No header at all (curl, server-to-server) passes; the limits still apply. */
export function isSameOrigin(headers: AiChatInput['headers'], host?: string): boolean {
  const site = headers['sec-fetch-site']
  if (site && site !== 'same-origin' && site !== 'none') return false
  const origin = headers.origin
  if (origin) {
    try {
      if (!host || new URL(origin).host !== host) return false
    } catch {
      return false
    }
  }
  return true
}

interface ChatRequest {
  provider: AiProviderId
  model: string
  messages: { role: 'user' | 'assistant', content: string }[]
  jsonMode: boolean
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function parseChat(config: AiConfig, raw: string): ChatRequest | AiResult {
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return aiError('bad-request')
  }
  if (!isRecord(body)) return aiError('bad-request')
  const { provider, model, messages, jsonMode } = body
  if (typeof provider !== 'string' || !(AI_PROVIDER_IDS as readonly string[]).includes(provider)) return aiError('bad-request')
  if (typeof model !== 'string' || !model || (jsonMode !== undefined && typeof jsonMode !== 'boolean')) return aiError('bad-request')
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) return aiError('bad-request')
  let chars = 0
  const clean: ChatRequest['messages'] = []
  for (const m of messages) {
    if (!isRecord(m) || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string' || !m.content) return aiError('bad-request')
    chars += m.content.length
    clean.push({ role: m.role, content: m.content })
  }
  if (clean[clean.length - 1]!.role !== 'user') return aiError('bad-request')
  if (chars > positive(config.maxPromptChars, DEFAULT_MAX_PROMPT_CHARS)) return aiError('too-large')
  const id = provider as AiProviderId
  const models = providerModels(config, id)
  if (!models) return aiError('unconfigured')
  if (!models.includes(model)) return aiError('bad-request')
  return { provider: id, model, messages: clean, jsonMode: jsonMode === true }
}

// The adapters keep their own history and append the prompt; the stateless route sends the client's whole history instead
const withHistory = (fetchImpl: FetchLike, history: ChatRequest['messages']): FetchLike => (url, init) => {
  const body = JSON.parse(String(init?.body)) as Record<string, unknown>
  return fetchImpl(url, { ...init, body: JSON.stringify({ ...body, messages: history }) })
}

export type ServiceTier = 'flex' | 'priority' | 'ultrafast'

/** The configured OpenRouter service tier (trimmed, case-insensitive); anything else means no tier. */
export function parseServiceTier(value: unknown): ServiceTier | undefined {
  const v = text(value).toLowerCase()
  return v === 'flex' || v === 'priority' || v === 'ultrafast' ? v : undefined
}

function createRunner(config: AiConfig, request: ChatRequest, fetchImpl: FetchLike, serviceTier?: ServiceTier): ConversationRunner {
  const fetch = withHistory(fetchImpl, request.messages)
  const { model } = request
  switch (request.provider) {
    case 'openrouter':
      return createOpenRouterRunner({ apiKey: text(config.openrouterApiKey), model, baseUrl: text(config.openrouterBaseUrl) || undefined, fetch, jsonMode: request.jsonMode, serviceTier })
    case 'anthropic':
      return createAnthropicRunner({ apiKey: text(config.anthropicApiKey), model, baseUrl: text(config.anthropicBaseUrl) || undefined, fetch })
    case 'ollama':
      return createOllamaRunner({ model, baseUrl: text(config.ollamaUrl), fetch })
  }
}

function failureKind(error: unknown): AiErrorKind {
  if (error instanceof ProviderError) return error.kind
  return 'unreachable'
}

const STREAM_HEADERS = { 'content-type': 'text/plain; charset=utf-8', ...NO_STORE, 'x-accel-buffering': 'no' }

export async function handleChat(config: AiConfig, input: AiChatInput, deps: AiDeps = {}): Promise<AiResult> {
  if (input.method.toUpperCase() !== 'POST') return aiError('bad-request', 405, { allow: 'POST' })
  if (!isSameOrigin(input.headers, input.host)) return aiError('bad-request', 403)
  const limit = rateLimit(config)
  if (limit && deps.limiter) {
    const hit = deps.limiter.hit(input.ip, limit, deps.now?.())
    if (!hit.ok) return aiError('rate', 429, { 'retry-after': String(hit.retryAfter) })
  }
  if (input.body === undefined || input.body.length > maxBodyBytes(config)) return aiError('too-large')
  const request = parseChat(config, input.body)
  if ('status' in request) return request

  const fetchImpl = deps.fetch ?? ((url, init) => globalThis.fetch(url, init))
  const tier = request.provider === 'openrouter' ? parseServiceTier(config.openrouterServiceTier) : undefined
  let runner: ConversationRunner
  try {
    runner = createRunner(config, request, fetchImpl, tier)
  } catch {
    // a base URL that breaks the https rule or is not a URL
    return aiError('unconfigured')
  }

  const abort = new AbortController()
  const onClientAbort = () => abort.abort()
  if (input.signal?.aborted) abort.abort()
  else input.signal?.addEventListener('abort', onClientAbort, { once: true })

  const encoder = new TextEncoder()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  let started = false
  let closed = false
  let sent = 0
  let onFirst!: () => void
  const first = new Promise<void>((resolve) => {
    onFirst = resolve
  })
  const body = new ReadableStream<Uint8Array>({
    start(c) { controller = c },
    cancel() {
      closed = true
      abort.abort()
    }
  })
  const write = (chunk: string) => {
    if (!closed) controller.enqueue(encoder.encode(chunk))
  }

  const prompt = request.messages[request.messages.length - 1]!.content
  const run = (r: ConversationRunner) => r(prompt, {
    signal: abort.signal,
    onPartial: (soFar) => {
      const delta = soFar.slice(sent)
      sent = soFar.length
      if (!delta) return
      started = true
      write(delta)
      onFirst()
    }
  }).then(() => undefined, (error: unknown) => ({ error }))

  // flex may be rejected under load: one retry without the tier, only while nothing reached the client
  const retryable = (failed: { error: unknown } | undefined) => {
    if (!failed) return true // the stream ended before any text
    const e = failed.error
    return e instanceof ProviderError && (e.kind === 'rate' || e.kind === 'server' || e.status === 0)
  }

  const settled = run(runner).then(async (failed) => {
    if (tier === 'flex' && !started && !abort.signal.aborted && retryable(failed)) {
      try {
        failed = await run(createRunner(config, request, fetchImpl))
      } catch {
        return { error: undefined }
      }
    }
    return failed
  }).then(failed => (failed ? failureKind(failed.error) : undefined)).then((failure) => {
    input.signal?.removeEventListener('abort', onClientAbort)
    if (!started) return failure
    if (failure) write(formatAiErrorMarker(failure))
    if (!closed) {
      closed = true
      controller.close()
    }
    return undefined
  })

  const outcome = await Promise.race([first.then(() => 'data' as const), settled.then(failure => ({ failure }))])
  if (outcome === 'data') return { status: 200, headers: STREAM_HEADERS, body }
  abort.abort()
  closed = true
  return aiError(outcome.failure ?? 'other')
}
