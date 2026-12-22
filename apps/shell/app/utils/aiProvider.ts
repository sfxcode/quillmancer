import { createAnthropicRunner, createOllamaRunner, createOpenRouterRunner } from '@sfxcode/quillmancer-providers'
import type { ConversationRunner, FetchLike } from '@sfxcode/quillmancer-providers'

// Settings of the optional AI provider -> a conversation runner. Pure: no storage, no environment, no network until the runner is called.
export const PROVIDER_IDS = ['none', 'ollama', 'openrouter', 'anthropic'] as const
export type ProviderId = (typeof PROVIDER_IDS)[number]

export interface ProviderSettings {
  provider: ProviderId
  model: string
  /** Optional: the default of the provider, or a proxy that holds the key */
  baseUrl: string
  /** Kept in memory only; Ollama needs none */
  apiKey: string
}

/** The part of the settings that is not secret, so it may be stored and given as a build-time default */
export type PublicSettings = Omit<ProviderSettings, 'apiKey'>

export const emptySettings = (): ProviderSettings => ({ provider: 'none', model: '', baseUrl: '', apiKey: '' })

export const isProviderId = (value: unknown): value is ProviderId => PROVIDER_IDS.includes(value as ProviderId)

/** Build-time defaults from VITE_QUILLMANCER_PROVIDER, _MODEL and _OLLAMA_URL. A key is never read from the environment (it would end up in the bundle). */
export function parseEnvDefaults(env: Record<string, unknown>): PublicSettings {
  const text = (name: string) => typeof env[name] === 'string' ? (env[name] as string).trim() : ''
  const provider = text('VITE_QUILLMANCER_PROVIDER').toLowerCase()
  const ollamaUrl = text('VITE_QUILLMANCER_OLLAMA_URL')
  const id: ProviderId = isProviderId(provider) ? provider : 'none'
  return { provider: id, model: text('VITE_QUILLMANCER_MODEL'), baseUrl: id === 'ollama' ? ollamaUrl : '' }
}

/** A stored value of the non-secret settings, tolerant of anything; a stored key is ignored */
export function readPublicSettings(raw: string | null | undefined, fallback: PublicSettings): PublicSettings {
  try {
    const value = JSON.parse(raw ?? '') as Record<string, unknown>
    return {
      provider: isProviderId(value.provider) ? value.provider : fallback.provider,
      model: typeof value.model === 'string' ? value.model : fallback.model,
      baseUrl: typeof value.baseUrl === 'string' ? value.baseUrl : fallback.baseUrl
    }
  } catch {
    return fallback
  }
}

export type RunnerResult
  = { runner?: undefined, problem?: undefined }
    | { runner: ConversationRunner, problem?: undefined }
    | { runner?: undefined, problem: 'model' | 'apiKey' | 'baseUrl' }

/** The runner for the settings: none for "none" (no result, no problem), a problem for a missing or invalid value */
export function createRunnerFromSettings(settings: ProviderSettings, options: { fetch?: FetchLike, system?: string } = {}): RunnerResult {
  if (settings.provider === 'none') return {}
  const model = settings.model.trim()
  const apiKey = settings.apiKey.trim()
  const baseUrl = settings.baseUrl.trim()
  if (!model) return { problem: 'model' }
  if (settings.provider !== 'ollama' && !apiKey) return { problem: 'apiKey' }
  if (baseUrl && !/^https?:\/\/\S+$/i.test(baseUrl)) return { problem: 'baseUrl' }
  const common = { model, ...(baseUrl && { baseUrl }), ...(options.fetch && { fetch: options.fetch }), ...(options.system && { system: options.system }) }
  if (settings.provider === 'ollama') return { runner: createOllamaRunner(common) }
  if (settings.provider === 'openrouter') return { runner: createOpenRouterRunner({ ...common, apiKey }) }
  // A browser may call the Anthropic API directly only with this header
  return { runner: createAnthropicRunner({ ...common, apiKey, headers: { 'anthropic-dangerous-direct-browser-access': 'true' } }) }
}
