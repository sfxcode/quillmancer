import { describe, expect, it } from 'vitest'
import { checkDraft, describeFormat, readDraft, storySchema, CORE_TYPES } from '../src'

const part = (n: number, extra: object = {}) => JSON.stringify({ format: 'quillmancer-story', version: 1, part: n, parts: 2, campaign: { name: 'C' }, entries: [], ...extra })

describe('extraTypes', () => {
  const typeEnum = (options: Parameters<typeof storySchema>[0]) => {
    const props = (JSON.stringify(storySchema(options)).match(/"type":\{"enum":\[[^\]]*\]/) ?? [''])[0]
    return props
  }
  it('adds to the core types in the schema and the spec', () => {
    const text = typeEnum({ extraTypes: ['shop'] })
    for (const t of CORE_TYPES) expect(text).toContain(`"${t}"`)
    expect(text).toContain('"shop"')
    const spec = describeFormat({ extraTypes: [{ type: 'shop', description: 'a shop' }] })
    expect(spec).toContain('shop')
    expect(spec).toContain('npc')
  })
  it('keeps types replacing the core types', () => {
    const text = typeEnum({ types: [{ type: 'only', description: '' }], extraTypes: ['shop', 'only'] })
    expect(text).toContain('"only","shop"')
    expect(text).not.toContain('"npc"')
  })
})

describe('readDraft with prose braces before part 1', () => {
  it('merges the parts', () => {
    const r = readDraft(`Here is {your} story:\n${part(1)}\n${part(2)}`)
    expect(r.findings.some(f => f.code === 'partsMerged')).toBe(true)
  })
  it('does not merge fewer than two parts', () => {
    const r = readDraft(`Here is {your} story:\n${part(1, { parts: 1 })}`)
    expect(r.findings.some(f => f.code === 'partsMerged')).toBe(false)
  })
})

describe('checkDraft topics', () => {
  it('reports topics that are not a list', () => {
    const draft = { format: 'quillmancer-story', version: 1, campaign: { name: 'C' }, entries: [{ ref: 'npc:a', type: 'npc', name: 'A', conversations: [{ title: 'T', topics: 'x' }] }], encounters: [], sessions: [] }
    const { findings } = checkDraft(draft)
    expect(findings).toContainEqual(expect.objectContaining({ level: 'error', path: 'entries[0].conversations[0].topics', code: 'notAList' }))
  })
})
