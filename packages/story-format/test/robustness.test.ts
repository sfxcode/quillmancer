import { describe, expect, it } from 'vitest'
import { createMatcher, normalizeName, readDraft } from '../src'

describe('braces in the prose around the JSON', () => {
  it('finds the draft after a sentence with braces', () => {
    const result = readDraft('Here is {your} story: {"campaign":{"name":"x"},"entries":[]} Enjoy {it}!')
    expect(result.data).toMatchObject({ campaign: { name: 'x' } })
  })

  it('still reads a plain object that has no draft key', () => {
    expect(readDraft('{"a": 1}').data).toEqual({ a: 1 })
  })
})

describe('long answers', () => {
  it('reads many closing brackets in linear time', () => {
    const entries = Array.from({ length: 20000 }, (_, i) => `{"ref":"npc:n${i}","type":"npc","name":"N${i}",},`).join('\n')
    const started = Date.now()
    const result = readDraft(`{"campaign":{"name":"x"},"entries":[${entries}]}`)
    expect(result.data?.entries).toHaveLength(20000)
    expect(Date.now() - started).toBeLessThan(2000)
  })
})

describe('names', () => {
  it('keeps the voicing marks of kana apart', () => {
    expect(normalizeName('\u304B\u304C')).not.toBe(normalizeName('\u304B\u304B'))
    expect(normalizeName('\u304C\u304F')).toBe('\u304C\u304F')
  })

  it('still drops accents of Latin, Greek and Cyrillic letters', () => {
    expect(normalizeName('\u00C9lan \u00C7edric M\u00FCller')).toBe('elan cedric muller')
    expect(normalizeName('\u1F48\u03B4\u03C5\u03C3\u03C3\u03B5\u03CD\u03C2')).toBe(normalizeName('\u03BF\u03B4\u03C5\u03C3\u03C3\u03B5\u03C5\u03C2'))
    expect(normalizeName('\u0419\u043E\u0440\u0438\u043A')).toBe(normalizeName('\u0418\u043E\u0440\u0438\u043A'))
  })

  it('matches an enormous input without taking long', () => {
    const matcher = createMatcher(['Aldo', 'Bram'])
    const started = Date.now()
    expect(matcher.match('x'.repeat(200000)).kind).toBe('none')
    expect(Date.now() - started).toBeLessThan(1000)
  })
})
