import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { storySchema } from '../src'
import type { Loose, SpecOptions } from '../src'
import { validate } from './validate'
import type { SchemaNode } from './validate'

const small = JSON.parse(readFileSync(new URL('./fixtures/small-draft.json', import.meta.url), 'utf8')) as Loose
const options: SpecOptions = {
  fields: { place: [{ key: 'size', description: 'one of: hamlet, town', values: ['hamlet', 'town'] }] },
  extensions: ['test']
}

describe('storySchema', () => {
  const schema = storySchema(options)

  it('is a 2020-12 schema of the envelope', () => {
    expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema')
    expect(schema.required).toEqual(['campaign', 'entries'])
    expect((schema.properties as Record<string, SchemaNode>).extensions!.items.enum).toEqual(['test'])
  })

  it('accepts the sample draft', () => {
    expect(validate(storySchema(), small)).toEqual([])
  })

  it('finds missing keys, wrong refs and values outside a choice', () => {
    const broken = structuredClone(small)
    delete broken.entries[0].name
    broken.entries[1].links = [{ role: 'clue' }]
    broken.sessions[0].number = 'one'
    const place = broken.entries.find((e: Loose) => e.type === 'place')
    place.fields = { size: 'metropolis' }
    expect(validate(schema, broken)).toEqual(expect.arrayContaining([
      '.entries[0].name required',
      '.entries[1].links[0] oneOf',
      '.sessions[0].number integer',
      expect.stringMatching(/fields\.size enum$/)
    ]))
  })
})

describe('entry ref pattern', () => {
  it('is as strict as the checker: a ref with spaces or capitals in the key is not valid', () => {
    const props = storySchema().properties as Record<string, { items: { properties: { ref: { pattern: string } } } }>
    const re = new RegExp(props.entries!.items.properties.ref.pattern)
    expect(re.test('npc:old-man')).toBe(true)
    expect(re.test('npc:Old Man')).toBe(false)
  })
})
