import type { ChatMessage, ConversationRunner, FetchLike } from './shared'
import { createConversation, buildUrl, collectSecrets, isRecord, requireSecureBaseUrl, requireText } from './shared'

export interface OpenRouterOptions {
  apiKey: string
  model: string
  system?: string
  /** Default https://openrouter.ai/api/v1 */
  baseUrl?: string
  /** Allow an http base URL that is not local although a key is sent (only for a trusted local proxy). Default false: https is required. */
  allowInsecureBaseUrl?: boolean
  fetch?: FetchLike
  /** Extra request headers, merged after the defaults (for example a proxy token). Never logged or put in an error. */
  headers?: Record<string, string>
  /** Additional header names (case-insensitive, exact) whose values are redacted from errors, on top of the default pattern (authorization, api key, token, secret, cookie, auth, session, password, credential). */
  secretHeaders?: string[]
  temperature?: number
  /** Default 8192; a given value is clamped to 256..16384 */
  maxTokens?: number
  /** Ask for a JSON object answer (`response_format: { type: 'json_object' }`) */
  jsonMode?: boolean
  /** Sent as `service_tier`; other values are ignored */
  serviceTier?: 'flex' | 'priority' | 'ultrafast'
  /** Merged last into the request body (for `models`, `provider`, `reasoning`, `plugins`). Cannot override `model`, `messages` or `stream`. */
  extraBody?: Record<string, unknown>
}

/** Sent unless `headers` overrides them (names compared case-insensitively). They never hold a key. */
export const OPENROUTER_DEFAULT_HEADERS: Readonly<Record<string, string>> = {
  'X-Title': 'Quillmancer',
  'HTTP-Referer': 'https://github.com/sfxcode/quillmancer'
}

const PROTECTED = ['model', 'messages', 'stream']
const TIERS = ['flex', 'priority', 'ultrafast']
const clampTokens = (n: number) => Math.min(16384, Math.max(256, Math.round(n)))

function mergeHeaders(apiKey: string, user?: Record<string, string>): Record<string, string> {
  const own = new Set(Object.keys(user ?? {}).map(n => n.toLowerCase()))
  const defaults = Object.entries(OPENROUTER_DEFAULT_HEADERS).filter(([n]) => !own.has(n.toLowerCase()))
  return { ...Object.fromEntries(defaults), authorization: `Bearer ${apiKey}`, ...user }
}

/** A conversation over the OpenAI chat format of OpenRouter (POST {baseUrl}/chat/completions). */
export function createOpenRouterRunner(options: OpenRouterOptions): ConversationRunner {
  const apiKey = requireText('openrouter', 'apiKey', options.apiKey)
  const model = requireText('openrouter', 'model', options.model)
  const url = buildUrl('openrouter', options.baseUrl ?? 'https://openrouter.ai/api/v1', '/chat/completions')
  requireSecureBaseUrl('openrouter', url, options.allowInsecureBaseUrl)
  const extra = isRecord(options.extraBody) ? Object.fromEntries(Object.entries(options.extraBody).filter(([k]) => !PROTECTED.includes(k))) : {}
  return createConversation({
    provider: 'openrouter',
    url,
    headers: mergeHeaders(apiKey, options.headers),
    fetch: options.fetch,
    secrets: collectSecrets(apiKey, options.headers, options.secretHeaders),
    body: (messages: ChatMessage[], stream) => ({
      ...extra,
      model,
      ...(stream && { stream: true }),
      messages: options.system ? [{ role: 'system', content: options.system }, ...messages] : messages,
      ...(options.temperature !== undefined && { temperature: options.temperature }),
      max_tokens: options.maxTokens === undefined ? 8192 : clampTokens(options.maxTokens),
      ...(options.jsonMode && { response_format: { type: 'json_object' } }),
      ...(options.serviceTier && TIERS.includes(options.serviceTier) && { service_tier: options.serviceTier })
    }),
    stream: {
      format: 'sse',
      step: (event) => {
        if (event === '[DONE]') return { done: true }
        if (!isRecord(event)) return {}
        if (event.error !== undefined) return { error: isRecord(event.error) && typeof event.error.message === 'string' ? event.error.message : 'unknown error' }
        const choice = Array.isArray(event.choices) && isRecord(event.choices[0]) ? event.choices[0] : undefined
        const delta = choice && isRecord(choice.delta) && typeof choice.delta.content === 'string' ? choice.delta.content : undefined
        return { ...(delta && { delta }), ...(choice && typeof choice.finish_reason === 'string' && { done: true }) }
      }
    },
    extract: (json) => {
      const choices = isRecord(json) ? json.choices : undefined
      const message = Array.isArray(choices) && isRecord(choices[0]) ? choices[0].message : undefined
      return isRecord(message) && typeof message.content === 'string' ? message.content : undefined
    }
  })
}
