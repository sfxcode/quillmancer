import { describe, expect, it } from 'vitest'
import { WORKSHOP_TEXTS, workshopText } from '../src/locales'

describe('workshop texts', () => {
  it('every locale has a text for every key and the same placeholders', () => {
    const keys = Object.keys(WORKSHOP_TEXTS.en).sort()
    const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort()
    for (const texts of Object.values(WORKSHOP_TEXTS)) expect(Object.keys(texts).sort()).toEqual(keys)
    for (const key of keys as Array<keyof typeof WORKSHOP_TEXTS.en>) {
      expect(placeholders(WORKSHOP_TEXTS.de[key]), key).toEqual(placeholders(WORKSHOP_TEXTS.en[key]))
    }
  })

  it('fills in placeholders and falls back to English', () => {
    expect(workshopText('list.summary', 'en', { sessions: 3, from: 1, to: 4 })).toBe('3 sessions, levels 1–4')
    const german = workshopText('list.summary', 'de', { sessions: 3, from: 1, to: 4 })
    expect(german).not.toBe(workshopText('list.summary', 'en', { sessions: 3, from: 1, to: 4 }))
    expect(german).toContain('3')
    expect(workshopText('list.new')).toBe('New idea')
  })
})
