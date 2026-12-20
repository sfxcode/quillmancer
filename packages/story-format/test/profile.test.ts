import { describe, expect, it } from 'vitest'
import { attachCredits, checkStoryOnlyDraft, CREDITS_REF, describeStoryOnly } from '../src'

const base = { format: 'quillmancer/story', version: 1, campaign: { name: 'A' }, entries: [{ ref: 'place:a', type: 'place', name: 'A' }], encounters: [], sessions: [] }

describe('the story-only profile', () => {
  it('describes the core format with no extension and no external prefix', () => {
    const text = describeStoryOnly()
    expect(text).not.toContain('extensions')
    expect(text).toContain('quillmancer/story')
  })

  it('flags extensions, fields, rules and outside ref prefixes', () => {
    const data = { ...base, extensions: ['x'], entries: [{ ref: 'creature:wolf', type: 'creature', name: 'Wolf' }, { ref: 'npc:b', type: 'npc', name: 'B', fields: { a: 1 } }], encounters: [{ ref: 'enc:e', name: 'E', rules: {} }] }
    expect(checkStoryOnlyDraft(data).outside.map(o => o.what)).toEqual(['extensions', 'externalRef', 'fields', 'rules'])
  })

  it('finds nothing outside the profile in a plain draft', () => {
    expect(checkStoryOnlyDraft(base).outside).toEqual([])
  })

  it('adds one credits note per call, replaces an old one, and adds none without sources', () => {
    const draft = { campaign: {}, entries: [], encounters: [], sessions: [] }
    const once = attachCredits(draft, [{ name: 'S', text: 'T' }])
    expect(once.entries).toHaveLength(1)
    expect(once.entries[0]).toMatchObject({ ref: CREDITS_REF, type: 'note' })
    expect(attachCredits(once, [{ name: 'S', text: 'U' }]).entries[0]!.description).toContain('U')
    expect(attachCredits(once, []).entries).toEqual([])
    expect(draft.entries).toEqual([])
  })
})
