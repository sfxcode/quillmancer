import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readDraft } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { convertToFoundry, foundryId, FOUNDRY_ID_PATTERN, toHtml } from '../src/index'

const answersDir = fileURLToPath(new URL('../../../fixtures/model-answers', import.meta.url))

const draft: StoryDraft = {
  campaign: { name: 'The Silent Bells' },
  entries: [
    { ref: 'place:village', type: 'place', name: 'Greyford', description: 'A **muddy** village.\n\n- ford\n- bells', rumors: [{ text: 'Lights in @[place:chapel].', truth: 'true', carrier: 'npc:priest' }] },
    { ref: 'place:chapel', type: 'place', name: 'The Chapel', parent: 'place:village' },
    { ref: 'npc:priest', type: 'npc', name: 'Brother Anselm', description: 'Keeps the keys of @[place:chapel]; fears @[creature:Ghoul].', links: [{ target: 'place:chapel', role: 'works' }, 'creature:Ghoul'], conversations: [{ title: 'At the door', goal: 'Hide it', topics: [{ topic: 'Bells', answer: 'Broken.', withholds: 'the crypt' }] }] },
    { ref: 'clock:rite', type: 'clock', name: 'The rite', tags: ['cult', 'urgent'], fields: { segments: 6, filled: 2 } },
    { ref: 'secret:crypt', type: 'secret', name: 'The crypt', fields: { holder: 'ref:npc:priest', kind: 'burial' } },
    { ref: 'table:omens', type: 'table', name: 'Omens', fields: { die: 'd6' }, rows: [{ roll: '1-2', text: 'A bell tolls.' }, { roll: 3, text: 'Silence at @[npc:priest].' }, { roll: '4-6', text: 'Nothing.' }] },
    { ref: 'table:loose', type: 'table', name: 'Loose', rows: [{ text: 'one' }, { text: 'two' }] }
  ],
  encounters: [{ ref: 'enc:crypt', name: 'Ghouls', place: 'place:chapel', participants: [{ target: 'creature:Ghoul', role: 'enemy' }] }],
  sessions: [{ number: 1, title: 'Arrival', sections: { scenes: { text: 'Meet @[npc:priest].', links: ['npc:priest', 'enc:crypt'] } } }]
}

// Every id is a Foundry id, folders and links point to documents that exist
function expectConsistent(result: ReturnType<typeof convertToFoundry>) {
  const all = [
    ...result.journals.folders, ...result.journals.documents,
    ...result.tables.folders, ...result.tables.documents
  ]
  const ids = all.map(d => d._id)
  expect(ids.every(id => FOUNDRY_ID_PATTERN.test(id))).toBe(true)
  expect(new Set(ids).size).toBe(ids.length)

  const journalIds = new Set(result.journals.documents.map(d => d._id))
  const tableIds = new Set(result.tables.documents.map(d => d._id))
  for (const [pack, folders] of [[result.journals, new Set(result.journals.folders.map(f => f._id))], [result.tables, new Set(result.tables.folders.map(f => f._id))]] as const) {
    for (const folder of pack.folders) {
      expect(folder.folder === null || folders.has(folder.folder)).toBe(true)
    }
    for (const doc of pack.documents) {
      expect(folders.has(doc.folder)).toBe(true)
    }
  }
  const html = [
    ...result.journals.documents.flatMap(d => d.pages.map(p => p.text.content)),
    ...result.tables.documents.flatMap(t => [t.description, ...t.results.map(r => r.text)])
  ].join('\n')
  for (const [, kind, id] of html.matchAll(/@UUID\[(JournalEntry|RollTable)\.([A-Za-z0-9]+)\]/g)) {
    expect((kind === 'JournalEntry' ? journalIds : tableIds).has(id!)).toBe(true)
  }
  expect(html).not.toContain('@[')
}

describe('foundryId', () => {
  it('is a 16 character id and stable', () => {
    expect(foundryId('place:village')).toMatch(FOUNDRY_ID_PATTERN)
    expect(foundryId('place:village')).toBe(foundryId('place:village'))
    expect(foundryId('place:village')).not.toBe(foundryId('place:chapel'))
  })
})

describe('toHtml', () => {
  it('escapes, formats and links mentions', () => {
    const html = toHtml('a < b **bold** @[npc:x] @[creature:Ghoul]', ref => (ref === 'npc:x' ? '@UUID[JournalEntry.abc]{X}' : undefined))
    expect(html).toBe('<p>a &lt; b <strong>bold</strong> @UUID[JournalEntry.abc]{X} creature:Ghoul</p>')
  })
})

describe('convertToFoundry', () => {
  const result = convertToFoundry(draft)

  it('is consistent and repeatable', () => {
    expectConsistent(result)
    expect(convertToFoundry(draft)).toEqual(result)
  })

  it('sorts journals into folders under the campaign', () => {
    const names = result.journals.folders.map(f => f.name)
    expect(names).toEqual(expect.arrayContaining(['The Silent Bells', 'Places', 'NPCs', 'Clocks', 'Encounters', 'Sessions']))
    expect(result.tables.folders.map(f => f.name)).toEqual(['The Silent Bells'])
  })

  it('links mentions to exported documents and keeps other refs as text', () => {
    const priest = result.journals.documents.find(d => d.name === 'Brother Anselm')!
    const text = priest.pages.map(p => p.text.content).join('')
    expect(text).toContain('@UUID[JournalEntry.')
    expect(text).toContain('Ghoul')
    expect(priest.pages.map(p => p.name)).toEqual(['Overview', 'Conversations', 'Links'])
    expect(priest.pages[1]!.text.content).toContain('<strong>Bells:</strong> Broken. <em>(withholds: the crypt)</em>')
  })

  it('writes clock fields and rumors', () => {
    const clock = result.journals.documents.find(d => d.name === 'The rite')!
    expect(clock.pages[0]!.text.content).toContain('2 / 6')
    expect(clock.pages[0]!.text.content).toContain('cult, urgent')
    const secret = result.journals.documents.find(d => d.name === 'The crypt')!.pages[0]!.text.content
    expect(secret).toMatch(/Holder:<\/strong> @UUID\[JournalEntry\./)
    expect(secret).toContain('Kind:</strong> burial')
    const village = result.journals.documents.find(d => d.name === 'Greyford')!
    expect(village.pages.map(p => p.name)).toEqual(['Overview', 'Rumors'])
  })

  it('turns a table with a die into ranges and a formula', () => {
    const table = result.tables.documents.find(t => t.name === 'Omens')!
    expect(table.formula).toBe('1d6')
    expect(table.results.map(r => r.range)).toEqual([[1, 2], [3, 3], [4, 6]])
    expect(table.results.map(r => r.weight)).toEqual([2, 1, 3])
    expect(table.results[1]!.text).toContain('@UUID[JournalEntry.')
  })

  it('reads a table without a die in order', () => {
    const table = result.tables.documents.find(t => t.name === 'Loose')!
    expect(table.formula).toBe('1d2')
    expect(table.results.map(r => r.range)).toEqual([[1, 1], [2, 2]])
  })

  it('uses the result type of the core version', () => {
    const v13 = convertToFoundry(draft, { coreVersion: '13.341' })
    expect(v13.tables.documents[0]!.results[0]!.type).toBe('text')
    expect(result.tables.documents[0]!.results[0]!.type).toBe(0)
  })

  it('warns about a die it cannot use and about entries without a ref', () => {
    const odd = convertToFoundry({ ...draft, entries: [{ type: 'note', name: 'x' }, { ref: 'table:t', type: 'table', name: 'T', fields: { die: '2d6+1' }, rows: [{ roll: 2, text: 'a' }] }] })
    expect(odd.warnings).toHaveLength(2)
    expect(odd.tables.documents[0]!.formula).toBe('1d1')
  })
})

// The saved model answers (fixtures/model-answers): real AI output, with all its slips
describe.skipIf(!existsSync(answersDir))('saved model answers', () => {
  const files = existsSync(answersDir)
    ? readdirSync(answersDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).flatMap(model => readdirSync(join(answersDir, model)).filter(f => f.endsWith('.txt')).map(f => join(answersDir, model, f)))
    : []

  it('converts every readable answer to a consistent result', () => {
    let converted = 0
    let tables = 0
    for (const file of files) {
      const read = readDraft(readFileSync(file, 'utf8'))
      if (!read.data || !Array.isArray(read.data.entries)) {
        continue
      }
      const result = convertToFoundry({ encounters: [], sessions: [], ...read.data } as unknown as StoryDraft)
      try {
        expectConsistent(result)
      } catch (error) {
        throw new Error(`${file}: ${(error as Error).message}`, { cause: error })
      }
      converted++
      tables += result.tables.documents.length
    }
    expect(converted).toBeGreaterThan(20)
    expect(tables).toBeGreaterThan(0)
  })
})

describe('repeated refs', () => {
  const base = { campaign: { name: 'Repeat' }, sessions: [] }
  const encounter = { ref: 'enc:ambush', name: 'The ambush', participants: [{ target: 'creature:Ghoul', count: 2 }] }

  it('writes one journal for an encounter that is also listed as an entry', () => {
    const result = convertToFoundry({ ...base, entries: [{ ref: 'enc:ambush', type: 'encounter', name: 'The ambush' }], encounters: [encounter] } as unknown as StoryDraft)
    const ambush = result.journals.documents.filter(d => d.name === 'The ambush')
    expect(ambush).toHaveLength(1)
    expect(ambush[0]!.pages[0]!.text.content).toContain('Ghoul')
    expect(result.warnings.join('\n')).toContain('repeats the ref enc:ambush')
    expectConsistent(result)
  })

  it('writes one journal for two entries or two encounters with the same ref', () => {
    const entry = { ref: 'place:mill', type: 'place', name: 'The mill' }
    const twoEntries = convertToFoundry({ ...base, entries: [entry, { ...entry, name: 'The mill again' }], encounters: [] } as unknown as StoryDraft)
    expect(twoEntries.journals.documents.filter(d => d.name.startsWith('The mill'))).toHaveLength(1)
    const twoEncounters = convertToFoundry({ ...base, entries: [], encounters: [encounter, encounter] } as unknown as StoryDraft)
    expect(twoEncounters.journals.documents.filter(d => d.name === 'The ambush')).toHaveLength(1)
    expectConsistent(twoEntries)
    expectConsistent(twoEncounters)
  })
})
