// The strict structured-output profile of the schema, and the reader that takes its answers (null = missing key).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkDraft, CORE_SECTIONS, CORE_TYPES, DIFFICULTIES, readDraft, RUMOR_TRUTHS, storySchema, stripNulls } from '../src'
import type { Loose, SpecOptions } from '../src'
import { GENERATED } from '../scripts/llms'

const options: SpecOptions = {
  extraTypes: ['creature'],
  fields: { place: [{ key: 'size', description: 'hamlet or town', values: ['hamlet', 'town'], required: true }] },
  extensions: ['test']
}
const full = JSON.parse(readFileSync(new URL('./fixtures/drafts/valid/full-campaign.json', import.meta.url), 'utf8')) as Loose
const small = JSON.parse(readFileSync(new URL('./fixtures/small-draft.json', import.meta.url), 'utf8')) as Loose

type Node = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

// Every object node of a schema, with its path
function objects(node: Node, path = '', out: Array<[string, Node]> = []): Array<[string, Node]> {
  if (node.type === 'object') out.push([path, node])
  for (const [k, c] of Object.entries((node.properties ?? {}) as Record<string, Node>)) objects(c, `${path}.${k}`, out)
  if (node.items) objects(node.items, `${path}[]`, out)
  for (const o of (node.anyOf ?? []) as Node[]) objects(o, path, out)
  return out
}

// The keywords used anywhere in the schema
function keywords(node: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(node)) node.forEach(n => keywords(n, out))
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      out.add(k)
      if (k === 'properties') for (const c of Object.values(v as object)) keywords(c, out)
      else if (k !== 'enum') keywords(v, out)
    }
  }
  return out
}

// A tiny structural validator for the keywords of the strict profile
function conforms(schema: Node, value: unknown, path = ''): string[] {
  if (schema.anyOf) {
    const results = (schema.anyOf as Node[]).map(s => conforms(s, value, path))
    return results.some(r => !r.length) ? [] : [`${path} anyOf`, ...results.flat()]
  }
  const out: string[] = []
  if (schema.enum && !schema.enum.includes(value)) out.push(`${path} enum`)
  if (schema.pattern && (typeof value !== 'string' || !new RegExp(schema.pattern).test(value))) out.push(`${path} pattern`)
  if (schema.minimum !== undefined && !(typeof value === 'number' && value >= schema.minimum)) out.push(`${path} minimum`)
  switch (schema.type) {
    case 'null':
      if (value !== null) out.push(`${path} null`)
      break
    case 'string':
      if (typeof value !== 'string') out.push(`${path} string`)
      break
    case 'integer':
      if (!Number.isInteger(value)) out.push(`${path} integer`)
      break
    case 'array':
      if (!Array.isArray(value)) return [...out, `${path} array`]
      value.forEach((v, i) => out.push(...conforms(schema.items, v, `${path}[${i}]`)))
      break
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return [...out, `${path} object`]
      const o = value as Record<string, unknown>
      for (const k of schema.required ?? []) if (!(k in o)) out.push(`${path}.${k} required`)
      for (const k of Object.keys(o)) if (!(k in schema.properties)) out.push(`${path}.${k} additional`)
      for (const [k, s] of Object.entries(schema.properties as Record<string, Node>)) if (k in o) out.push(...conforms(s, o[k], `${path}.${k}`))
    }
  }
  return out
}

// The strict form of a draft: every optional key that is missing is written as null (the keys of `fields` too)
function fill(schema: Node, value: unknown): unknown {
  const options = (schema.anyOf ?? [schema]) as Node[]
  if (Array.isArray(value)) return value.map(v => fill(options.find(o => o.type === 'array')?.items ?? {}, v))
  if (value && typeof value === 'object') {
    const target = options.find(o => o.type === 'object')
    if (!target) return value
    const o = value as Record<string, unknown>
    return Object.fromEntries(Object.entries(target.properties as Record<string, Node>).map(([k, s]) => [k, k in o ? fill(s, o[k]) : null]))
  }
  return value
}

describe('storySchema strict', () => {
  const strict = storySchema({ ...options, strict: true }) as Node

  it('leaves the default schema unchanged', () => {
    expect(storySchema({ strict: false })).toEqual(storySchema())
    expect(`${JSON.stringify(storySchema(), null, 2)}\n`).toBe(readFileSync(new URL('../story.schema.json', import.meta.url), 'utf8'))
  })

  it('closes every object and requires every key', () => {
    const all = objects(strict)
    expect(all.length).toBeGreaterThan(10)
    for (const [path, node] of all) {
      expect(node.additionalProperties, path).toBe(false)
      expect(node.required, path).toEqual(Object.keys(node.properties))
    }
  })

  it('uses only the keywords documented for the profile', () => {
    const allowed = ['type', 'properties', 'required', 'additionalProperties', 'items', 'anyOf', 'enum', 'pattern', 'minimum', 'description', 'title']
    expect([...keywords(strict)].filter(k => !allowed.includes(k))).toEqual([])
  })

  it('has the enums and bounds of the spec and of the checker', () => {
    const props = strict.properties
    const entry = props.entries.items.properties
    const enc = props.encounters.anyOf[0].items.properties
    // optional keys are anyOf [T, null]
    expect(enc.difficulty.anyOf[0].enum).toEqual([...DIFFICULTIES])
    expect(enc.difficulty.anyOf[1]).toEqual({ type: 'null' })
    expect(entry.rumors.anyOf[0].items.properties.truth.anyOf[0].enum).toEqual([...RUMOR_TRUTHS])
    expect(entry.type.enum).toEqual([...CORE_TYPES, 'creature'])
    expect(Object.keys(props.sessions.anyOf[0].items.properties.sections.anyOf[0].properties)).toEqual([...CORE_SECTIONS])
    expect(props.format.anyOf[0].enum).toEqual(['quillmancer/story'])
    expect(props.extensions.anyOf[0].items.enum).toEqual(['test'])
    // participants: a ref or an object, as anyOf
    const participant = enc.participants.anyOf[0].items
    expect(participant.anyOf).toHaveLength(2)
    expect(participant.anyOf[1].properties.count.anyOf[0]).toEqual({ type: 'integer', minimum: 1 })
  })

  it('closes `fields` over the declared keys with their enums', () => {
    const fields = strict.properties.entries.items.properties.fields.anyOf[0]
    expect(Object.keys(fields.properties).sort()).toEqual(['die', 'filled', 'segments', 'size', 'when'])
    expect(fields.properties.size.anyOf[0].enum).toEqual(['hamlet', 'town'])
    expect(fields.properties.segments.anyOf[0]).toMatchObject({ type: 'integer', minimum: 1 })
  })

  it('accepts a valid draft in strict form (optional keys as null) and rejects broken ones', () => {
    for (const draft of [small, full]) {
      const filled = fill(strict, draft)
      expect(conforms(strict, filled)).toEqual([])
      expect(conforms(strict, JSON.parse(JSON.stringify(filled).replace('"campaign"', '"campaign2"')))).not.toEqual([])
    }
    const filled = fill(strict, small) as Loose
    filled.entries[0].name = null
    expect(conforms(strict, filled)).toContain('.entries[0].name string')
  })
})

describe('strict answers are read like the same draft without the null keys', () => {
  const strict = storySchema({ strict: true }) as Node
  const filled = fill(strict, full) as Loose
  const check = (d: Loose) => checkDraft(d, { externalPrefixes: ['creature'] })

  it('strips null object values at any depth, and only those', () => {
    expect(stripNulls({ a: null, b: [null, { c: null, d: 1 }], e: { f: null } })).toEqual({ b: [null, { d: 1 }], e: {} })
  })

  it('round trip: readDraft and checkDraft give the same result', () => {
    expect(JSON.stringify(filled)).toContain('null')
    expect(readDraft(JSON.stringify(filled)).data).toEqual(readDraft(JSON.stringify(full)).data)
    expect(check(filled)).toEqual(check(full))
  })

  it('a null on a required key is still an error', () => {
    const broken = structuredClone(filled)
    broken.entries[0].name = null
    expect(check(broken).findings.map(f => `${f.path} ${f.code}`)).toContain('entries[0].name missingName')
    broken.campaign.name = null
    expect(check(broken).findings.map(f => `${f.path} ${f.code}`)).toEqual(['campaign.name missingName'])
  })

  it('wrong types on optional keys are still reported, and a null in a list is not removed', () => {
    const d = { campaign: { name: 'x' }, entries: [null, { ref: 'place:p', type: 'place', name: 'P', links: 'x', parent: null }] }
    expect(check(d).findings.map(f => `${f.path} ${f.code}`)).toEqual(['entries[0] notAnObject', 'entries[1].links notAList'])
  })
})

describe('story.strict.schema.json', () => {
  it('is generated', () => {
    expect(Object.keys(GENERATED)).toContain('story.strict.schema.json')
    expect(readFileSync(new URL('../story.strict.schema.json', import.meta.url), 'utf8')).toBe(GENERATED['story.strict.schema.json']())
  })
})
