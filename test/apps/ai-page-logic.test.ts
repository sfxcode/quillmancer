import { describe, expect, it } from 'vitest'
import { de } from '../../apps/shell/app/locales/de'
import { en } from '../../apps/shell/app/locales/en'
import { AI_ENV_NAMES, chipText, errorText, hasHistory, modelChoices, providerChoices } from '../../apps/shell/app/utils/aiPage'
import { AI_ERROR_KINDS, AiError } from '../../apps/shell/app/utils/aiProvider'
import type { AiStatus } from '../../apps/shell/app/utils/aiProvider'

const status: AiStatus = { providers: [{ id: 'anthropic', models: ['m1', 'm2'], defaultModel: 'm1' }], defaultProvider: 'anthropic' }

describe('ai page logic', () => {
  it('offers Off and every provider, disabling the unconfigured ones', () => {
    expect(providerChoices(status, en).map(c => [c.value, c.disabled])).toEqual([['off', false], ['openrouter', true], ['anthropic', false], ['ollama', true]])
    expect(providerChoices(null, en).filter(c => c.value !== 'off').every(c => c.disabled)).toBe(true)
  })

  it('lists the allowed models of the selected provider', () => {
    expect(modelChoices(status, 'anthropic')).toEqual(['m1', 'm2'])
    expect(modelChoices(status, 'ollama')).toEqual([])
    expect(modelChoices(null, undefined)).toEqual([])
  })

  it('words every error kind in both languages', () => {
    for (const t of [en, de]) {
      for (const kind of AI_ERROR_KINDS) expect(errorText(new AiError(kind, 'raw'), t)).toBe(t.error[kind])
    }
    expect(en.error.auth).toBe('The server\'s key was rejected.')
    expect(errorText(new Error('boom'), en)).toBe('boom')
    expect(errorText('x', en)).toBe(en.error.other)
  })

  it('words the status chip', () => {
    expect(chipText({ provider: 'ollama', model: 'llama3' }, en)).toBe('AI: Ollama · llama3')
    expect(chipText(null, en)).toBe('AI off')
    expect(chipText(null, de)).toBe(de.chipOff)
  })

  it('has the same locale keys in both languages and names env vars only', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort())
    expect(Object.keys(de.error).sort()).toEqual(Object.keys(en.error).sort())
    expect(AI_ENV_NAMES.every(n => /^NUXT_AI_[A-Z_]+$/.test(n))).toBe(true)
  })

  it('knows whether any conversation holds history', () => {
    expect(hasHistory([], [])).toBe(false)
    expect(hasHistory()).toBe(false)
    expect(hasHistory([], [{ role: 'user' }])).toBe(true)
  })
})
