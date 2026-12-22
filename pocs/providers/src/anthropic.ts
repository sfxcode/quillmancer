import type { ChatMessage, ConversationRunner, FetchLike } from './shared'
import { createConversation, buildUrl, collectSecrets, isRecord, requireText } from './shared'

export interface AnthropicOptions {
  apiKey: string
  /** Required, no default: the caller decides */
  model: string
  system?: string
  /** Default https://api.anthropic.com */
  baseUrl?: string
  fetch?: FetchLike
  /** Extra request headers, merged after the defaults (for example a proxy token). Never logged or put in an error. */
  headers?: Record<string, string>
  /** Names of the extra headers whose values are redacted from errors. Default: names matching authorization, api key, token or secret. */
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
  return createConversation({
    provider: 'anthropic',
    url: buildUrl('anthropic', options.baseUrl ?? 'https://api.anthropic.com', '/v1/messages'),
    headers: { 'x-api-key': apiKey, 'anthropic-version': options.version ?? '2023-06-01', ...options.headers },
    fetch: options.fetch,
    secrets: collectSecrets(apiKey, options.headers, options.secretHeaders),
    body: (messages: ChatMessage[]) => ({
      model,
      max_tokens: options.maxTokens ?? 8192,
      messages,
      ...(options.system && { system: options.system })
    }),
    extract: (json) => {
      const content = isRecord(json) ? json.content : undefined
      if (!Array.isArray(content)) return undefined
      const parts = content.filter(c => isRecord(c) && c.type === 'text' && typeof c.text === 'string').map(c => (c as { text: string }).text)
      return parts.length ? parts.join('') : undefined
    }
  })
}
