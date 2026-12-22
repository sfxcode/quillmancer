import type { ChatMessage, ConversationRunner, FetchLike } from './shared'
import { createConversation, isRecord, requireText, trimSlash } from './shared'

export interface OllamaOptions {
  model: string
  system?: string
  /** Default http://localhost:11434 */
  baseUrl?: string
  fetch?: FetchLike
  /** Model options such as `{ temperature: 0.7, num_ctx: 16384 }` */
  options?: Record<string, unknown>
}

/** A conversation with a local Ollama server (POST {baseUrl}/api/chat, stream false). */
export function createOllamaRunner(options: OllamaOptions): ConversationRunner {
  const model = requireText('ollama', 'model', options.model)
  return createConversation({
    provider: 'ollama',
    url: `${trimSlash(options.baseUrl ?? 'http://localhost:11434')}/api/chat`,
    headers: {},
    fetch: options.fetch,
    secrets: [],
    body: (messages: ChatMessage[]) => ({
      model,
      stream: false,
      messages: options.system ? [{ role: 'system', content: options.system }, ...messages] : messages,
      ...(options.options && { options: options.options })
    }),
    extract: (json) => {
      const message = isRecord(json) ? json.message : undefined
      return isRecord(message) && typeof message.content === 'string' ? message.content : undefined
    }
  })
}
