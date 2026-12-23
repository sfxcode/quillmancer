import { AI_ERROR_KINDS, parseAiErrorMarker } from '../../shared/aiMarker'
import type { AiErrorKind } from '../../shared/aiMarker'

export { AI_ERROR_KINDS }
export type { AiErrorKind }

// The browser side of the AI: it talks to the server routes of the app and never holds a key or calls a provider.
export const AI_PROVIDER_IDS = ['openrouter', 'anthropic', 'ollama'] as const
export type AiProviderId = (typeof AI_PROVIDER_IDS)[number]

export interface AiProviderStatus { id: AiProviderId, models: string[], defaultModel: string }
export interface AiStatus { providers: AiProviderStatus[], defaultProvider: AiProviderId | null }
export interface AiSelection { provider: AiProviderId, model: string }
export interface ChatMessage { role: 'user' | 'assistant', content: string }
export type FetchLike = (url: string, init: { method: string, headers: Record<string, string>, body: string, signal?: AbortSignal }) => Promise<Response>
export type AiRunner = ((prompt: string, ctx?: { round?: number, signal?: AbortSignal, onPartial?: (textSoFar: string) => void }) => Promise<string>) & {
  reset: () => void
  history: () => ChatMessage[]
}

/** An AI request that failed: `kind` says why (the page words it), `message` is what the server said. */
export class AiError extends Error {
  readonly kind: AiErrorKind
  constructor(kind: AiErrorKind, message: string) {
    super(message)
    this.name = 'AiError'
    this.kind = kind
  }
}

const isProviderId = (value: unknown): value is AiProviderId => (AI_PROVIDER_IDS as readonly unknown[]).includes(value)
export const toErrorKind = (value: unknown): AiErrorKind => (AI_ERROR_KINDS as readonly unknown[]).includes(value) ? value as AiErrorKind : 'other'

/** The status answer when it has the expected shape, else null (a static build answers with HTML or a 404: no AI server). */
export function parseAiStatus(value: unknown): AiStatus | null {
  if (!value || typeof value !== 'object') return null
  const { providers, defaultProvider } = value as Record<string, unknown>
  if (!Array.isArray(providers)) return null
  const known: AiProviderStatus[] = []
  for (const p of providers) {
    if (!p || typeof p !== 'object') return null
    const { id, models, defaultModel } = p as Record<string, unknown>
    if (!isProviderId(id) || !Array.isArray(models) || !models.every(m => typeof m === 'string') || typeof defaultModel !== 'string') return null
    known.push({ id, models: [...models] as string[], defaultModel })
  }
  return { providers: known, defaultProvider: known.some(p => p.id === defaultProvider) ? defaultProvider as AiProviderId : null }
}

function defaultSelection(status: AiStatus): AiSelection | null {
  const provider = status.providers.find(p => p.id === status.defaultProvider)
  return provider ? { provider: provider.id, model: provider.defaultModel } : null
}

/** A selection that the status allows: an unknown provider or model falls back to the server's default; null means off. */
export function validateSelection(selection: { provider?: unknown, model?: unknown } | null | undefined, status: AiStatus | null): AiSelection | null {
  if (!status) return null
  const provider = status.providers.find(p => p.id === selection?.provider)
  if (!provider) return defaultSelection(status)
  const model = typeof selection?.model === 'string' && provider.models.includes(selection.model) ? selection.model : provider.defaultModel
  return { provider: provider.id, model }
}

/** What goes to localStorage: provider id and model only; "off" is kept as its own choice. */
export function serializeSelection(selection: AiSelection | null): string {
  return JSON.stringify(selection ? { provider: selection.provider, model: selection.model } : { provider: 'off' })
}

/** The stored choice checked against the status; nothing stored (or unreadable) follows the server's default. */
export function readSelection(raw: string | null, status: AiStatus | null): AiSelection | null {
  if (!status) return null
  let stored: unknown
  try {
    stored = raw ? JSON.parse(raw) : undefined
  } catch {
    stored = undefined
  }
  if (stored && typeof stored === 'object' && (stored as { provider?: unknown }).provider === 'off') return null
  return validateSelection(stored && typeof stored === 'object' ? stored : null, status)
}

/** Reads a text body chunk by chunk; multi-byte characters split across chunks stay whole. */
export async function readTextStream(body: ReadableStream<Uint8Array>, onText: (textSoFar: string) => void): Promise<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
    onText(text)
  }
  text += decoder.decode()
  return text
}

async function errorOf(response: Response): Promise<AiError> {
  let kind: AiErrorKind = 'other'
  let message = `The AI request failed (${response.status}).`
  try {
    const body = await response.json() as { kind?: unknown, message?: unknown }
    kind = toErrorKind(body.kind)
    if (typeof body.message === 'string' && body.message) message = body.message
  } catch {
    // not JSON: keep the generic message
  }
  return new AiError(kind, message)
}

export interface ChatRunnerOptions {
  /** The current choice, read at every call; null means the AI is off */
  selection: () => AiSelection | null
  endpoint?: string
  jsonMode?: boolean
  fetch?: FetchLike
}

/** One conversation against /api/ai/chat. The history grows only after a successful answer; the request carries nothing but provider, model, messages and jsonMode. */
export function createChatRunner(options: ChatRunnerOptions): AiRunner {
  let messages: ChatMessage[] = []
  const endpoint = options.endpoint ?? '/api/ai/chat'
  const run: AiRunner = async (prompt, ctx) => {
    const selection = options.selection()
    if (!selection) throw new AiError('unconfigured', 'No AI is selected.')
    const sent: ChatMessage[] = [...messages, { role: 'user', content: prompt }]
    const body: Record<string, unknown> = { provider: selection.provider, model: selection.model, messages: sent }
    if (options.jsonMode) body.jsonMode = true
    const doFetch = options.fetch ?? ((url, init) => fetch(url, init))
    let response: Response
    try {
      response = await doFetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), ...(ctx?.signal ? { signal: ctx.signal } : {}) })
    } catch (error) {
      if (ctx?.signal?.aborted) throw error
      throw new AiError('unreachable', 'The AI server could not be reached.')
    }
    if (!response.ok) throw await errorOf(response)
    let raw: string
    if (response.body) {
      raw = await readTextStream(response.body, (text) => {
        if (ctx?.onPartial) ctx.onPartial(parseAiErrorMarker(text)?.text ?? text)
      })
    } else {
      raw = await response.text()
      ctx?.onPartial?.(parseAiErrorMarker(raw)?.text ?? raw)
    }
    const marker = parseAiErrorMarker(raw)
    if (marker) throw new AiError(toErrorKind(marker.kind), `The AI answer broke off (${marker.kind}).`)
    messages = [...sent, { role: 'assistant', content: raw }]
    return raw
  }
  run.reset = () => {
    messages = []
  }
  run.history = () => messages.map(m => ({ ...m }))
  return run
}
