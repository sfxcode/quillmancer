// The format is described three times: the checker (checkDraft), the JSON schema and the spec text for the AI. These
// tests keep them in step with the tables in src/format.ts, so a key that one of them forgets fails here.
import { describe, expect, it } from 'vitest'
import { checkDraft, CORE_SECTIONS, DIFFICULTIES, describeFormat, MENTION_KEYS, REF_KEYS, RUMOR_TRUTHS, storySchema } from '../src'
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
    case 'room':
      base.entries = [{ ...place, rooms: [{ name: 'r', [key]: value }] }]
      return { draft: base, path: `entries[0].rooms[0].${key}` }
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
    'encounters[].participants[]',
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

// The keys that the schema requires, as `entries[].rooms[].name`
function requiredPaths(node: unknown, path = '', out = new Set<string>()): Set<string> {
  if (!node || typeof node !== 'object') return out
  const schema = node as Record<string, unknown>
  for (const key of (schema.required ?? []) as string[]) out.add(path ? `${path}.${key}` : key)
  for (const [key, child] of Object.entries((schema.properties ?? {}) as Record<string, unknown>)) requiredPaths(child, path ? `${path}.${key}` : key, out)
  if (schema.items) requiredPaths(schema.items, `${path}[]`, out)
  for (const option of (schema.oneOf ?? []) as unknown[]) requiredPaths(option, path, out)
  return out
}

describe('required keys and enums: schema and checker agree', () => {
  const room = (o: Loose) => ({ ...place, rooms: [o] })
  const talk = (o: Loose) => npc({ conversations: [o] })
  const draft = (extra: Loose): Loose => ({ campaign: { name: 'x' }, entries: [], encounters: [], sessions: [], ...extra })
  // Per required path of the schema: a draft without it and the finding the checker must give
  const cases: Record<string, [Loose, string]> = {
    'campaign': [{ entries: [] }, 'campaign missingCampaign'],
    'campaign.name': [draft({ campaign: {} }), 'campaign.name missingName'],
    'entries[].ref': [draft({ entries: [{ type: 'place', name: 'P' }] }), 'entries[0].ref invalidRef'],
    'entries[].type': [draft({ entries: [{ ref: 'place:p', name: 'P' }] }), 'entries[0].type unknownType'],
    'entries[].name': [draft({ entries: [{ ref: 'place:p', type: 'place' }] }), 'entries[0].name missingName'],
    'entries[].links[].target': [draft({ entries: [{ ...place, links: [{ role: 'at' }] }] }), 'entries[0].links[0].target unknownRef'],
    'entries[].rows[].text': [draft({ entries: [{ ref: 'table:t', type: 'table', name: 'T', rows: [{}] }] }), 'entries[0].rows[0].text missingText'],
    'entries[].rumors[].text': [draft({ entries: [{ ...place, rumors: [{}] }] }), 'entries[0].rumors[0].text missingText'],
    'entries[].rooms[].name': [draft({ entries: [room({})] }), 'entries[0].rooms[0].name missingKey'],
    'entries[].conversations[].title': [draft({ entries: [talk({})] }), 'entries[0].conversations[0].title missingKey'],
    'entries[].conversations[].topics[].topic': [draft({ entries: [talk({ title: 't', topics: [{}] })] }), 'entries[0].conversations[0].topics[0].topic missingKey'],
    'encounters[].ref': [draft({ encounters: [{ name: 'E' }] }), 'encounters[0].ref invalidEncounterRef'],
    'encounters[].name': [draft({ encounters: [{ ref: 'enc:e' }] }), 'encounters[0].name missingName'],
    'encounters[].participants[].target': [draft({ encounters: [{ ref: 'enc:e', name: 'E', participants: [{}] }] }), 'encounters[0].participants[0].target unknownRef'],
    'sessions[].number': [draft({ sessions: [{ title: 's' }] }), 'sessions[0].number invalidSessionNumber'],
    'sessions[].title': [draft({ sessions: [{ number: 1 }] }), 'sessions[0].title missingName']
  }

  it('the checker reports every key that the schema requires', () => {
    // `entries` is required by the schema, but the checker reads a draft without it as an empty list
    expect([...requiredPaths(storySchema())].filter(path => path !== 'entries').sort()).toEqual(Object.keys(cases).sort())
    for (const [path, [d, finding]] of Object.entries(cases)) expect(found(d), path).toContain(finding)
  })

  it('the enums and bounds of the schema are those of the checker', () => {
    const schema = storySchema() as Loose
    const enc = schema.properties.encounters.items.properties
    const entry = schema.properties.entries.items.properties
    expect(enc.difficulty.enum).toEqual([...DIFFICULTIES])
    expect(entry.rumors.items.properties.truth.enum).toEqual([...RUMOR_TRUTHS])
    const encounter = (o: Loose) => draft({ encounters: [{ ref: 'enc:e', name: 'E', ...o }] })
    for (const difficulty of DIFFICULTIES) expect(found(encounter({ difficulty }))).toEqual([])
    expect(found(encounter({ difficulty: 'epic' }))).toEqual(['encounters[0].difficulty unknownDifficulty'])
    // participants: a string ref and an object are both allowed; the count is an integer from 1
    expect(enc.participants.items.oneOf).toHaveLength(2)
    expect(found(draft({ entries: [npc()], encounters: [{ ref: 'enc:e', name: 'E', participants: ['npc:a', { target: 'npc:a', count: 2 }] }] }))).toEqual([])
    const count = enc.participants.items.oneOf[1].properties.count
    expect(count).toEqual({ type: 'integer', minimum: 1 })
    for (const bad of [0, 1.5, '2']) {
      expect(found(draft({ entries: [npc()], encounters: [{ ref: 'enc:e', name: 'E', participants: [{ target: 'npc:a', count: bad }] }] }))).toEqual(['encounters[0].participants[0].count invalidParticipantCount'])
    }
    // conversation session: an integer from 1
    expect(entry.conversations.items.properties.session).toEqual({ type: 'integer', minimum: 1 })
    expect(found(draft({ entries: [talk({ title: 't', session: 0 })] }))).toEqual(['entries[0].conversations[0].session invalidConversationSession'])
    expect(found(draft({ entries: [talk({ title: 't', session: 2 })] }))).toEqual([])
  })
})
