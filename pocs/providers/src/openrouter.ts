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
  maxTokens?: number
}

/** A conversation over the OpenAI chat format of OpenRouter (POST {baseUrl}/chat/completions). */
export function createOpenRouterRunner(options: OpenRouterOptions): ConversationRunner {
  const apiKey = requireText('openrouter', 'apiKey', options.apiKey)
  const model = requireText('openrouter', 'model', options.model)
  const url = buildUrl('openrouter', options.baseUrl ?? 'https://openrouter.ai/api/v1', '/chat/completions')
  requireSecureBaseUrl('openrouter', url, options.allowInsecureBaseUrl)
  return createConversation({
    provider: 'openrouter',
    url,
    headers: { authorization: `Bearer ${apiKey}`, ...options.headers },
    fetch: options.fetch,
    secrets: collectSecrets(apiKey, options.headers, options.secretHeaders),
    body: (messages: ChatMessage[], stream) => ({
      model,
      ...(stream && { stream: true }),
      messages: options.system ? [{ role: 'system', content: options.system }, ...messages] : messages,
      ...(options.temperature !== undefined && { temperature: options.temperature }),
      ...(options.maxTokens !== undefined && { max_tokens: options.maxTokens })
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
