import { describe, expect, it } from 'vitest'
import { findingLine, LOCALES, message } from '../src'

describe('locales', () => {
  it('every locale has a text for every message code', () => {
    const codes = Object.keys(LOCALES.en).sort()
    for (const texts of Object.values(LOCALES)) expect(Object.keys(texts).sort()).toEqual(codes)
  })

  it('fills in parameters', () => {
    expect(message('duplicateRef', { ref: 'npc:a' })).toBe('Ref "npc:a" is used twice.')
    expect(message('duplicateRef', { ref: 'npc:a' }, 'de')).toContain('npc:a')
  })

  it('prefixes a finding with its path', () => {
    expect(findingLine({ level: 'error', path: 'entries[0].ref', code: 'duplicateRef', params: { ref: 'npc:a' } }))
      .toBe('entries[0].ref: Ref "npc:a" is used twice.')
  })
})
