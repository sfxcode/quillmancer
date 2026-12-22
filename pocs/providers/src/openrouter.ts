import type { ChatMessage, ConversationRunner, FetchLike } from './shared'
import { createConversation, buildUrl, collectSecrets, isRecord, requireText } from './shared'

export interface OpenRouterOptions {
  apiKey: string
  model: string
  system?: string
  /** Default https://openrouter.ai/api/v1 */
  baseUrl?: string
  fetch?: FetchLike
  /** Extra request headers, merged after the defaults (for example a proxy token). Never logged or put in an error. */
  headers?: Record<string, string>
  /** Names of the extra headers whose values are redacted from errors. Default: names matching authorization, api key, token or secret. */
  secretHeaders?: string[]
  temperature?: number
  maxTokens?: number
}

/** A conversation over the OpenAI chat format of OpenRouter (POST {baseUrl}/chat/completions). */
export function createOpenRouterRunner(options: OpenRouterOptions): ConversationRunner {
  const apiKey = requireText('openrouter', 'apiKey', options.apiKey)
  const model = requireText('openrouter', 'model', options.model)
  return createConversation({
    provider: 'openrouter',
    url: buildUrl('openrouter', options.baseUrl ?? 'https://openrouter.ai/api/v1', '/chat/completions'),
    headers: { authorization: `Bearer ${apiKey}`, ...options.headers },
    fetch: options.fetch,
    secrets: collectSecrets(apiKey, options.headers, options.secretHeaders),
    body: (messages: ChatMessage[]) => ({
      model,
      messages: options.system ? [{ role: 'system', content: options.system }, ...messages] : messages,
      ...(options.temperature !== undefined && { temperature: options.temperature }),
      ...(options.maxTokens !== undefined && { max_tokens: options.maxTokens })
    }),
    extract: (json) => {
      const choices = isRecord(json) ? json.choices : undefined
      const message = Array.isArray(choices) && isRecord(choices[0]) ? choices[0].message : undefined
      return isRecord(message) && typeof message.content === 'string' ? message.content : undefined
    }
  })
}
