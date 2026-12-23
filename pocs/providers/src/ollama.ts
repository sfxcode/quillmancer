import type { ChatMessage, ConversationRunner, FetchLike } from './shared'
import { createConversation, buildUrl, collectSecrets, isRecord, requireText } from './shared'

export interface OllamaOptions {
  model: string
  system?: string
  /** Default http://localhost:11434 */
  baseUrl?: string
  fetch?: FetchLike
  /** Extra request headers, merged after the defaults (for example a proxy token). Never logged or put in an error. */
  headers?: Record<string, string>
  /** Additional header names (case-insensitive, exact) whose values are redacted from errors, on top of the default pattern (authorization, api key, token, secret, cookie, auth, session, password, credential). */
  secretHeaders?: string[]
  /** Model options such as `{ temperature: 0.7, num_ctx: 16384 }` */
  options?: Record<string, unknown>
}

/** A conversation with a local Ollama server (POST {baseUrl}/api/chat, NDJSON stream with `onPartial`, else stream false). */
export function createOllamaRunner(options: OllamaOptions): ConversationRunner {
  const model = requireText('ollama', 'model', options.model)
  return createConversation({
    provider: 'ollama',
    url: buildUrl('ollama', options.baseUrl ?? 'http://localhost:11434', '/api/chat'),
    headers: { ...options.headers },
    fetch: options.fetch,
    secrets: collectSecrets(undefined, options.headers, options.secretHeaders),
    body: (messages: ChatMessage[], stream) => ({
      model,
      stream,
      messages: options.system ? [{ role: 'system', content: options.system }, ...messages] : messages,
      ...(options.options && { options: options.options })
    }),
    stream: {
      format: 'ndjson',
      step: (event) => {
        if (!isRecord(event)) return {}
        if (typeof event.error === 'string') return { error: event.error }
        const delta = isRecord(event.message) && typeof event.message.content === 'string' ? event.message.content : undefined
        return { ...(delta && { delta }), ...(event.done === true && { done: true }) }
      }
    },
    extract: (json) => {
      const message = isRecord(json) ? json.message : undefined
      return isRecord(message) && typeof message.content === 'string' ? message.content : undefined
    }
  })
}
