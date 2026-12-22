import { createAnthropicRunner, createOllamaRunner, createOpenRouterRunner } from '@sfxcode/quillmancer-providers'
import type { ConversationRunner, FetchLike } from '@sfxcode/quillmancer-providers'

// Settings of the optional AI provider -> a conversation runner. Pure: no storage, no environment, no network until the runner is called.
export const PROVIDER_IDS = ['none', 'ollama', 'openrouter', 'anthropic'] as const
export type ProviderId = (typeof PROVIDER_IDS)[number]

export type EndpointProviderId = Exclude<ProviderId, 'none'>

export interface ProviderSettings {
  provider: ProviderId
  model: string
  /** Optional per provider: the default of the provider, or a proxy that holds the key. Never shared between providers. */
  baseUrls: Partial<Record<EndpointProviderId, string>>
  /** Kept in memory only; Ollama needs none */
  apiKey: string
}

/** The part of the settings that is not secret, so it may be stored and given as a build-time default */
export type PublicSettings = Omit<ProviderSettings, 'apiKey'>

export const emptySettings = (): ProviderSettings => ({ provider: 'none', model: '', baseUrls: {}, apiKey: '' })

export const isProviderId = (value: unknown): value is ProviderId => PROVIDER_IDS.includes(value as ProviderId)

/** Build-time defaults from VITE_QUILLMANCER_PROVIDER, _MODEL and _OLLAMA_URL (applies to Ollama only). A key is never read from the environment (it would end up in the bundle). */
export function parseEnvDefaults(env: Record<string, unknown>): PublicSettings {
  const text = (name: string) => typeof env[name] === 'string' ? (env[name] as string).trim() : ''
  const provider = text('VITE_QUILLMANCER_PROVIDER').toLowerCase()
  const ollamaUrl = text('VITE_QUILLMANCER_OLLAMA_URL')
  const id: ProviderId = isProviderId(provider) ? provider : 'none'
  return { provider: id, model: text('VITE_QUILLMANCER_MODEL'), baseUrls: ollamaUrl ? { ollama: ollamaUrl } : {} }
}

/** A stored value of the non-secret settings, tolerant of anything; a stored key is ignored. The old single `baseUrl` is only kept for Ollama (it could belong to any provider otherwise). */
export function readPublicSettings(raw: string | null | undefined, fallback: PublicSettings): PublicSettings {
  try {
    const value = JSON.parse(raw ?? '') as Record<string, unknown>
    const provider = isProviderId(value.provider) ? value.provider : fallback.provider
    const baseUrls: PublicSettings['baseUrls'] = { ...fallback.baseUrls }
    if (typeof value.baseUrl === 'string' && provider === 'ollama') baseUrls.ollama = value.baseUrl
    if (value.baseUrls && typeof value.baseUrls === 'object' && !Array.isArray(value.baseUrls)) {
      for (const id of PROVIDER_IDS) {
        const url = (value.baseUrls as Record<string, unknown>)[id]
        if (id !== 'none' && typeof url === 'string') baseUrls[id] = url
      }
    }
    return { provider, model: typeof value.model === 'string' ? value.model : fallback.model, baseUrls }
  } catch {
    return fallback
  }
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/** The URL when it is a usable base URL: http(s) only, a host, no credentials, query or fragment */
export function parseBaseUrl(value: string): URL | undefined {
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    if (!url.hostname || url.username || url.password || url.search || url.hash) return undefined
    return url
  } catch {
    return undefined
  }
}

export type RunnerResult
  = { runner?: undefined, problem?: undefined }
    | { runner: ConversationRunner, problem?: undefined }
    | { runner?: undefined, problem: 'model' | 'apiKey' | 'baseUrl' | 'baseUrlInsecure' }

/** The runner for the settings: none for "none" (no result, no problem), a problem for a missing or invalid value */
export function createRunnerFromSettings(settings: ProviderSettings, options: { fetch?: FetchLike, system?: string } = {}): RunnerResult {
  if (settings.provider === 'none') return {}
  const provider = settings.provider
  const model = settings.model.trim()
  const apiKey = settings.apiKey.trim()
  const baseUrl = (settings.baseUrls[provider] ?? '').trim()
  if (!model) return { problem: 'model' }
  if (settings.provider !== 'ollama' && !apiKey) return { problem: 'apiKey' }
  if (baseUrl) {
    const url = parseBaseUrl(baseUrl)
    if (!url) return { problem: 'baseUrl' }
    // A key goes only over https, or to a local proxy
    if (settings.provider !== 'ollama' && url.protocol !== 'https:' && !LOCAL_HOSTS.has(url.hostname)) return { problem: 'baseUrlInsecure' }
  }
  const common = { model, ...(baseUrl && { baseUrl }), ...(options.fetch && { fetch: options.fetch }), ...(options.system && { system: options.system }) }
  if (settings.provider === 'ollama') return { runner: createOllamaRunner(common) }
  if (settings.provider === 'openrouter') return { runner: createOpenRouterRunner({ ...common, apiKey }) }
  // A browser may call the Anthropic API directly only with this header
  return { runner: createAnthropicRunner({ ...common, apiKey, headers: { 'anthropic-dangerous-direct-browser-access': 'true' } }) }
}
