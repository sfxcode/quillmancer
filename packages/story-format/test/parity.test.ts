// The format is described three times: the checker (checkDraft), the JSON schema and the spec text for the AI. These
// tests keep them in step with the tables in src/format.ts, so a key that one of them forgets fails here.
import { describe, expect, it } from 'vitest'
import { checkDraft, CORE_SECTIONS, describeFormat, MENTION_KEYS, REF_KEYS, storySchema } from '../src'
import type { Loose, MentionOwner, RefOwner } from '../src'

const npc = (extra: Loose = {}) => ({ ref: 'npc:a', type: 'npc', name: 'A', ...extra })
const place = { ref: 'place:p', type: 'place', name: 'P' }

// A draft that holds `value` at the slot of the owner, and the path the finding must name
function draftWith(owner: MentionOwner | RefOwner, key: string, value: unknown): { draft: Loose, path: string } {
  const base = { campaign: { name: 'x' }, entries: [place] as Loose[], encounters: [] as Loose[], sessions: [] as Loose[] }
  switch (owner) {
    case 'rumor':
      base.entries = [{ ...place, rumors: [{ text: 't', [key]: value }] }]
      return { draft: base, path: `entries[0].rumors[0].${key}` }
    case 'conversation':
      base.entries = [npc({ conversations: [{ title: 't', [key]: value }] })]
      return { draft: base, path: `entries[0].conversations[0].${key}` }
    case 'topic':
      base.entries = [npc({ conversations: [{ title: 't', topics: [{ topic: 'x', [key]: value }] }] })]
      return { draft: base, path: `entries[0].conversations[0].topics[0].${key}` }
    case 'encounter':
      base.encounters = [{ ref: 'enc:e', name: 'E', [key]: value }]
      return { draft: base, path: `encounters[0].${key}` }
    case 'session':
      base.sessions = [{ number: 1, title: 's', [key]: value }]
      return { draft: base, path: `sessions[0].${key}` }
    case 'entry':
      base.entries = [{ ...place, [key]: value }]
      return { draft: base, path: `entries[0].${key}` }
    case 'row':
      base.entries = [{ ref: 'table:t', type: 'table', name: 'T', rows: [{ [key]: value }] }]
      return { draft: base, path: `entries[0].rows[0].${key}` }
    case 'section':
      base.sessions = [{ number: 1, title: 's', sections: { opening: { [key]: value } } }]
      return { draft: base, path: `sessions[0].sections.opening.${key}` }
  }
}

const found = (draft: Loose) => checkDraft(draft, { externalPrefixes: [] }).findings.map(f => `${f.path} ${f.code}`)

describe('REF_KEYS', () => {
  for (const [owner, keys] of Object.entries(REF_KEYS)) {
    for (const key of keys) {
      it(`${owner}.${key}: a ref that does not exist is reported`, () => {
        const { draft, path } = draftWith(owner as RefOwner, key, 'place:nowhere')
        expect(found(draft)).toContain(`${path} unknownRef`)
      })
    }
  }

  it('every ref key is described in the spec text', () => {
    const spec = describeFormat()
    for (const keys of Object.values(REF_KEYS)) for (const key of keys) expect(spec, key).toContain(`"${key}"`)
  })
})

describe('MENTION_KEYS', () => {
  for (const [owner, keys] of Object.entries(MENTION_KEYS)) {
    for (const key of keys) {
      it(`${owner}.${key}: a mention that does not exist is reported`, () => {
        const { draft, path } = draftWith(owner as MentionOwner, key, 'See @[npc:ghost]')
        expect(found(draft)).toContain(`${path} unknownMention`)
      })
    }
  }
})

// The paths in the JSON schema whose value is a ref, as `entries[].rumors[].source`
function refPaths(node: unknown, path = '', out = new Set<string>()): Set<string> {
  if (!node || typeof node !== 'object') return out
  const schema = node as Record<string, unknown>
  if (schema.type === 'string' && schema.pattern === '^[a-z][a-zA-Z0-9]*:.+$') out.add(path)
  for (const [key, child] of Object.entries((schema.properties ?? {}) as Record<string, unknown>)) refPaths(child, path ? `${path}.${key}` : key, out)
  if (schema.items) refPaths(schema.items, `${path}[]`, out)
  for (const option of (schema.oneOf ?? []) as unknown[]) refPaths(option, path, out)
  return out
}

describe('the JSON schema', () => {
  // Refs with rules of their own (the checker reads them by name)
  const own = [
    'entries[].parent',
    'entries[].links[]',
    'entries[].links[].target',
    'encounters[].participants[].target',
    ...CORE_SECTIONS.map(section => `sessions[].sections.${section}.links[]`)
  ]
  const owners: Record<RefOwner, string> = {
    rumor: 'entries[].rumors[]',
    conversation: 'entries[].conversations[]',
    encounter: 'encounters[]',
    session: 'sessions[]'
  }
  const fromTable = Object.entries(REF_KEYS).flatMap(([owner, keys]) => keys.map(key => `${owners[owner as RefOwner]}.${key}`))

  it('types exactly the ref keys of the table and the refs with their own rules', () => {
    const typed = [...refPaths(storySchema())].filter(path => path !== '')
    expect(typed.sort()).toEqual([...fromTable, ...own].sort())
  })
})
