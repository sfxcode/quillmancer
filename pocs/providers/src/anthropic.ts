import type { ChatMessage, ConversationRunner, FetchLike } from './shared'
import { createConversation, buildUrl, collectSecrets, isRecord, requireSecureBaseUrl, requireText } from './shared'

export interface AnthropicOptions {
  apiKey: string
  /** Required, no default: the caller decides */
  model: string
  system?: string
  /** Default https://api.anthropic.com */
  baseUrl?: string
  /** Allow an http base URL that is not local although a key is sent (only for a trusted local proxy). Default false: https is required. */
  allowInsecureBaseUrl?: boolean
  fetch?: FetchLike
  /** Extra request headers, merged after the defaults (for example a proxy token). Never logged or put in an error. */
  headers?: Record<string, string>
  /** Additional header names (case-insensitive, exact) whose values are redacted from errors, on top of the default pattern (authorization, api key, token, secret, cookie, auth, session, password, credential). */
  secretHeaders?: string[]
  /** Default 8192 */
  maxTokens?: number
  /** The anthropic-version header, default 2023-06-01 */
  version?: string
}

/** A conversation over the Anthropic Messages API (POST {baseUrl}/v1/messages). */
export function createAnthropicRunner(options: AnthropicOptions): ConversationRunner {
  const apiKey = requireText('anthropic', 'apiKey', options.apiKey)
  const model = requireText('anthropic', 'model', options.model)
  const url = buildUrl('anthropic', options.baseUrl ?? 'https://api.anthropic.com', '/v1/messages')
  requireSecureBaseUrl('anthropic', url, options.allowInsecureBaseUrl)
  return createConversation({
    provider: 'anthropic',
    url,
    headers: { 'x-api-key': apiKey, 'anthropic-version': options.version ?? '2023-06-01', ...options.headers },
    fetch: options.fetch,
    secrets: collectSecrets(apiKey, options.headers, options.secretHeaders),
    body: (messages: ChatMessage[], stream) => ({
      model,
      ...(stream && { stream: true }),
      max_tokens: options.maxTokens ?? 8192,
      messages,
      ...(options.system && { system: options.system })
    }),
    stream: {
      format: 'sse',
      step: (event) => {
        if (!isRecord(event)) return {}
        if (event.type === 'error') return { error: isRecord(event.error) && typeof event.error.message === 'string' ? event.error.message : 'unknown error' }
        if (event.type === 'message_stop') return { done: true }
        if (event.type === 'content_block_delta' && isRecord(event.delta) && event.delta.type === 'text_delta' && typeof event.delta.text === 'string') return { delta: event.delta.text }
        return {}
      }
    },
    extract: (json) => {
      const content = isRecord(json) ? json.content : undefined
      if (!Array.isArray(content)) return undefined
      const parts = content.filter(c => isRecord(c) && c.type === 'text' && typeof c.text === 'string').map(c => (c as { text: string }).text)
      return parts.length ? parts.join('') : undefined
    }
  })
}
