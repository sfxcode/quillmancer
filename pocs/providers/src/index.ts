// Public surface of the provider adapters. Plain TypeScript source, no build step, fetch only.
export * from './anthropic'
export * from './ollama'
export * from './openrouter'
export { ProviderError, isLocalHost, parseBaseUrl, requireSecureBaseUrl } from './shared'
export type { ProviderErrorKind, ChatMessage, ConversationRunner, FetchLike, PromptContext, PromptRunner } from './shared'
