import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkDraft, findingText, readDraft } from '../src'
import type { CheckOptions, Loose } from '../src'

const small = () => JSON.parse(readFileSync(new URL('./fixtures/small-draft.json', import.meta.url), 'utf8')) as Loose
const options: CheckOptions = { externalPrefixes: ['creature'] }
const findings = (data: Record<string, unknown>, o: CheckOptions = options) => checkDraft(data, o).findings
const errors = (data: Record<string, unknown>, o: CheckOptions = options) =>
  findings(data, o).filter(f => f.level === 'error').map(f => `${f.path} ${f.code}`)

describe('checkDraft', () => {
  it.each([null, [], 'text', 42])('reports %j as notAnObject instead of throwing', (value) => {
    expect(checkDraft(value as unknown as Record<string, unknown>).findings).toEqual([{ level: 'error', path: '', code: 'notAnObject' }])
  })

  it('accepts the small sample without findings', () => {
    const result = checkDraft(readDraft(JSON.stringify(small())).data!, options)
    expect(result.findings).toEqual([])
    expect(result.draft?.entries).toHaveLength(6)
  })

  it('fills in missing lists', () => {
    const result = checkDraft({ campaign: { name: 'Only a name' } })
    expect(result.findings).toEqual([])
    expect(result.draft).toMatchObject({ entries: [], encounters: [], sessions: [] })
  })

  it('stops early when the campaign or a list is unusable', () => {
    expect(errors({})).toEqual(['campaign missingCampaign'])
    expect(errors({ campaign: { name: 'A' }, entries: {} })).toEqual(['entries notAList'])
    expect(checkDraft({ campaign: {} }).draft).toBeUndefined()
  })

  it('refuses a newer format version and hints at an unknown format', () => {
    expect(errors({ campaign: { name: 'A' }, version: 99 })).toEqual(['version newerVersion'])
    expect(findings({ campaign: { name: 'A' }, format: 'other' })).toMatchObject([{ level: 'hint', code: 'unknownFormat' }])
  })

  it('checks refs, types and duplicates', () => {
    const d = small()
    d.entries.push(
      { ref: 'npc:priest', type: 'npc', name: 'Twin' },
      { ref: 'place:Bad Key', type: 'place', name: 'Bad' },
      { ref: 'npc:x', type: 'place', name: 'Mixed' },
      { ref: 'dragon:y', type: 'dragon', name: 'Unknown' }
    )
    expect(errors(d)).toEqual([
      'entries[6].ref duplicateRef',
      'entries[7].ref invalidRef',
      'entries[8].ref refTypeMismatch',
      'entries[9].type unknownType'
    ])
    expect(errors(d, { ...options, types: ['dragon'] })).toHaveLength(3)
  })

  it('checks parents, links, field refs and mentions', () => {
    const d = small()
    d.entries[2].parent = 'npc:priest'
    d.entries[3].links.push({ target: 'npc:nobody' }, 'place:nowhere')
    d.entries[3].description = 'Knows @[npc:ghost] and @[enc:crypt].'
    d.entries[4].fields.holder = 'ref:faction:none'
    expect(errors(d)).toEqual([
      'entries[2].parent parentTypeMismatch',
      'entries[3].links[3].target unknownRef',
      'entries[3].links[4] unknownRef',
      'entries[3].description unknownMention',
      'entries[4].fields.holder unknownRef'
    ])
  })

  it('needs the external prefix to accept bestiary refs', () => {
    expect(errors(small(), {})).toEqual([
      'entries[3].links[1].target unknownRef',
      'encounters[0].participants[0].target unknownRef'
    ])
  })

  it('hints at unknown roles and too few clues', () => {
    const d = small()
    d.entries[3].links[0].role = 'sweetheart'
    d.entries[5].links[0].role = 'Clue'
    d.entries[3].links.pop()
    expect(findings(d).map(f => [f.level, f.path, f.code, f.params?.count])).toEqual([
      ['hint', 'entries[3].links[0].role', 'unknownRole', undefined],
      ['hint', 'entries[4]', 'fewClues', 2]
    ])
    expect(findings(d, { ...options, roles: ['sweetheart'], minClues: 2 })).toEqual([])
  })

  it('checks rumors', () => {
    const d = small()
    d.entries[1].rumors.push({ text: '', truth: 'maybe', source: 'secret:none' }, 'loose talk')
    expect(errors(d)).toEqual([
      'entries[1].rumors[1].text missingText',
      'entries[1].rumors[1].truth unknownTruth',
      'entries[1].rumors[1].source unknownRef',
      'entries[1].rumors[2] notAnObject'
    ])
  })

  it('checks encounters and sessions', () => {
    const d = small()
    d.encounters.push({ ref: 'place:wrong', name: 'Wrong prefix' }, { ref: 'enc:crypt', name: 'Twice', place: 'place:moon' })
    d.sessions.push({ number: 1, title: 'Again' }, { number: 0, title: '' })
    d.sessions[0].sections.scenes.links.push('enc:nowhere')
    expect(errors(d)).toEqual([
      'encounters[1].ref invalidEncounterRef',
      'encounters[2].ref duplicateRef',
      'encounters[2].place unknownRef',
      'sessions[0].sections.scenes.links[1] unknownRef',
      'sessions[1].number duplicateSessionNumber',
      'sessions[2].number invalidSessionNumber',
      'sessions[2].title missingName'
    ])
  })
})

describe('parent cycles', () => {
  const place = (ref: string, parent?: string) => ({ ref: `place:${ref}`, type: 'place', name: ref, ...(parent ? { parent: `place:${parent}` } : {}) })
  const draft = (entries: unknown[]) => ({ campaign: { name: 'x' }, entries })

  it('reports a chain of parents that leads back to itself, once', () => {
    expect(errors(draft([place('a', 'b'), place('b', 'c'), place('c', 'a')]))).toEqual(['entries[0].parent parentCycle'])
  })

  it('reports a two-entry cycle and a tail that only leads into it', () => {
    expect(errors(draft([place('a', 'b'), place('b', 'a'), place('t', 'a')]))).toEqual(['entries[0].parent parentCycle'])
  })

  it('accepts a plain hierarchy and keeps the self-parent finding', () => {
    expect(errors(draft([place('a'), place('b', 'a'), place('c', 'b')]))).toEqual([])
    expect(errors(draft([place('a', 'a')]))).toEqual(['entries[0].parent parentSelf'])
  })
})

describe('clue counting', () => {
  const entry = (ref: string, type: string, extra: object = {}) => ({ ref: `${type}:${ref}`, type, name: ref, ...extra })
  const secretDraft = (links: unknown[][]) => ({
    campaign: { name: 'x' },
    entries: [entry('s', 'secret'), ...links.map((l, i) => entry(`n${i}`, 'npc', { links: l }))]
  })
  const clueTo = { target: 'secret:s', role: 'clue' }
  const hints = (d: Record<string, unknown>) => findings(d).filter(f => f.code === 'fewClues').map(f => f.params)

  it('counts each source once, however often it links', () => {
    expect(hints(secretDraft([[clueTo, clueTo, clueTo]]))).toEqual([{ count: 1, min: 3 }])
  })

  it('accepts clues from three different entries', () => {
    expect(hints(secretDraft([[clueTo], [clueTo], [clueTo]]))).toEqual([])
  })
})

describe('refs the spec promises', () => {
  const entry = (ref: string, type: string, extra: object = {}) => ({ ref: `${type}:${ref}`, type, name: ref, ...extra })
  const base = (extra: Record<string, unknown>) => ({
    campaign: { name: 'x' },
    entries: [entry('main', 'adventure'), entry('a', 'npc', { conversations: [{ title: 't', place: 'place:nowhere', quest: 'quest:nope' }] })],
    ...extra
  })

  it('reports a session adventure that does not exist', () => {
    expect(errors(base({ sessions: [{ number: 1, title: 's', adventure: 'adventure:missing' }] }))).toContain('sessions[0].adventure unknownRef')
    expect(errors(base({ sessions: [{ number: 1, title: 's', adventure: 'adventure:main' }] }))).not.toContain('sessions[0].adventure unknownRef')
  })

  it('reports a conversation place and quest that do not exist', () => {
    expect(errors(base({}))).toEqual(expect.arrayContaining(['entries[1].conversations[0].place unknownRef', 'entries[1].conversations[0].quest unknownRef']))
  })

  it('checks mentions in conversation texts and the shape of the list', () => {
    const talk = { title: 't', opening: 'See @[npc:ghost]', topics: [{ topic: 'x', answer: 'Ask @[place:void]' }] }
    expect(errors({ campaign: { name: 'x' }, entries: [entry('a', 'npc', { conversations: [talk] })] })).toEqual([
      'entries[0].conversations[0].opening unknownMention',
      'entries[0].conversations[0].topics[0].answer unknownMention'
    ])
    expect(errors({ campaign: { name: 'x' }, entries: [entry('a', 'npc', { conversations: 'no' })] })).toEqual(['entries[0].conversations notAList'])
  })
})

describe('nearest ref in findings', () => {
  const entry = (ref: string, type: string, extra: object = {}) => ({ ref: `${type}:${ref}`, type, name: ref, ...extra })
  const draft = {
    campaign: { name: 'x' },
    entries: [entry('old-mill', 'place'), entry('miller', 'npc', { links: [{ target: 'place:old-mil' }, { target: 'place:harbour-tower' }], description: 'Works at @[place:old-mill-x]' })]
  }
  const result = checkDraft(draft).findings

  it('names the closest ref of the draft for a typo, and none for a ref that is far from all', () => {
    const [typo, far] = result.filter(f => f.code === 'unknownRef')
    expect(typo?.params).toEqual({ ref: 'place:old-mil', nearest: 'place:old-mill' })
    expect(far?.params).toEqual({ ref: 'place:harbour-tower' })
    expect(result.find(f => f.code === 'unknownMention')?.params).toMatchObject({ nearest: 'place:old-mill' })
  })

  it('words it in the message, in both languages', () => {
    const typo = result.find(f => f.code === 'unknownRef')!
    expect(findingText(typo)).toBe('Unknown ref "place:old-mil". Did you mean "place:old-mill"?')
    expect(findingText(typo, 'de')).toMatch(/Meinst du .place:old-mill.\?/)
  })
})

describe('nearest ref for an unknown parent', () => {
  it('suggests the closest ref of the draft for a typo in parent', () => {
    const draft = {
      campaign: { name: 'x' },
      entries: [
        { ref: 'npc:zz1', type: 'npc', name: 'Zed' },
        { ref: 'npc:zz2', type: 'npc', name: 'Zee', parent: 'npc:zz11' }
      ]
    }
    const f = checkDraft(draft).findings.find(x => x.code === 'unknownRef' && x.path === 'entries[1].parent')
    expect(f?.params).toEqual({ ref: 'npc:zz11', nearest: 'npc:zz1' })
    expect(findingText(f!)).toContain('Did you mean "npc:zz1"?')
  })
})
