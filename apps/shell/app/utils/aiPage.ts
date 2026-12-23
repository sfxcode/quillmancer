import type { AiStrings } from '../locales/en'
import { AiError, toErrorKind } from './aiProvider'
import type { AiProviderId, AiSelection, AiStatus } from './aiProvider'

export const PROVIDER_LABELS: Record<AiProviderId, string> = { openrouter: 'OpenRouter', anthropic: 'Anthropic', ollama: 'Ollama' }
// Only the names: the values are never shown or read by the browser
export const AI_ENV_NAMES = ['NUXT_AI_DEFAULT_PROVIDER', 'NUXT_AI_OPENROUTER_API_KEY', 'NUXT_AI_ANTHROPIC_API_KEY', 'NUXT_AI_OLLAMA_URL', 'NUXT_AI_OPENROUTER_MODELS', 'NUXT_AI_ANTHROPIC_MODELS', 'NUXT_AI_OLLAMA_MODELS']

export const TEST_PROMPT = 'Reply with the word ok.'

/** The provider choices: Off first, then every known provider; the ones the server has not configured are disabled. */
export function providerChoices(status: AiStatus | null, t: Pick<AiStrings, 'off'>) {
  const configured = new Set(status?.providers.map(p => p.id))
  return [
    { value: 'off', label: t.off, disabled: false },
    ...(Object.keys(PROVIDER_LABELS) as AiProviderId[]).map(id => ({ value: id, label: PROVIDER_LABELS[id], disabled: !configured.has(id) }))
  ]
}

export const modelChoices = (status: AiStatus | null, provider: AiProviderId | undefined): string[] => status?.providers.find(p => p.id === provider)?.models ?? []

/** The wording of an error for the user: by kind for the server's typed errors, else the plain message. */
export function errorText(error: unknown, t: Pick<AiStrings, 'error'>): string {
  if (error instanceof AiError) return t.error[error.kind]
  return error instanceof Error && error.message ? error.message : t.error[toErrorKind(undefined)]
}

export function chipText(selection: AiSelection | null, t: Pick<AiStrings, 'chipOn' | 'chipOff'>): string {
  return selection ? t.chipOn.replace('{provider}', PROVIDER_LABELS[selection.provider]).replace('{model}', selection.model) : t.chipOff
}

/** True when at least one of the conversations holds a message, so "New conversation" has something to clear. */
export const hasHistory = (...histories: ReadonlyArray<ReadonlyArray<unknown>>): boolean => histories.some(h => h.length > 0)

/** How long the "conversation cleared" confirmation stays visible */
export const CLEARED_NOTICE_MS = 3000
