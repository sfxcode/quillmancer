import { describe, expect, it } from 'vitest'
import { CORE_SECTIONS, CORE_TYPES, describeFormat } from '../src'

describe('describeFormat', () => {
  it('describes the envelope, every core type, the sections and the rules', () => {
    const text = describeFormat()
    expect(text).toContain('"format": "quillmancer/story", "version": 1')
    for (const type of CORE_TYPES) expect(text).toContain(`\`${type}\``)
    for (const section of CORE_SECTIONS) expect(text).toContain(`\`${section}\``)
    expect(text).toContain('at least 3 clues')
    expect(text).not.toContain('Targets may also be')
  })

  it('adds the fields, external prefixes and extensions of an extension', () => {
    const text = describeFormat({
      types: [{ type: 'place', description: 'somewhere' }],
      fields: { place: [{ key: 'climate', description: 'one of: cold, warm', required: true }] },
      externalPrefixes: { monster: 'a monster of the rulebook' },
      extensions: ['fantasy'],
      minClues: 2
    })
    expect(text).toContain('- `place` – somewhere. Fields: `climate` (required): one of: cold, warm')
    expect(text).toContain('`monster:Name` (a monster of the rulebook)')
    expect(text).toContain('"extensions": ["fantasy"]')
    expect(text).toContain('{ "target": "monster:Name", "count": 3')
    expect(text).toContain('at least 2 clues')
  })
})

describe('describeFormat in another locale', () => {
  const options = { externalPrefixes: { monster: 'a monster' }, extensions: ['fantasy'], minClues: 2 }
  const de = describeFormat(options, 'de')
  const en = describeFormat(options)

  it('translates the explanations and keeps keys, values and shapes', () => {
    expect(de).not.toBe(en)
    expect(de).not.toContain('Only the JSON')
    expect(de).not.toContain('Leave out')
    expect(de).toContain('2 ')
    for (const kept of ['"format": "quillmancer/story", "version": 1', '"extensions": ["fantasy"]', '{ "target": "monster:Name", "count": 3', '`@[type:key]`', '[{ "text", "truth", "source", "carrier" }]']) {
      expect(de).toContain(kept)
    }
  })

  it('has the same structure as the English text', () => {
    const shape = (text: string) => text.split('\n').map(line => (/^(?:#+ |- )/.exec(line) ?? [''])[0])
    expect(shape(de)).toEqual(shape(en))
    expect(describeFormat(options, 'en')).toBe(en)
  })
})
