import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { draftToVault, isSafeRelativePath, sanitizeName, toFrontmatter, yamlString } from '../src/index'
import type { VaultResult } from '../src/index'

const fixture = (path: string): StoryDraft =>
  ({ encounters: [], sessions: [], ...JSON.parse(readFileSync(fileURLToPath(new URL(`../../../packages/story-format/test/fixtures/${path}`, import.meta.url)), 'utf8')) })

const draft: StoryDraft = {
  campaign: { name: 'The Silent Bells', description: 'See @[place:village].', playerDescription: 'A quiet village.' },
  entries: [
    { ref: 'place:village', type: 'place', name: 'Greyford', tags: ['mud', 'big town'], description: 'Home of @[npc:priest] and @[npc:ghost].', rumors: [{ text: 'Lights in @[place:chapel].', truth: 'half', source: 'secret:crypt', carrier: 'npc:priest' }] },
    { ref: 'place:chapel', type: 'place', name: 'The Chapel: Old', parent: 'place:village', rooms: [{ key: 'nave', name: 'Nave', readAloud: 'Dust.\nMore dust near @[npc:priest].', notes: 'See @[enc:crypt].' }] },
    { ref: 'npc:priest', type: 'npc', name: 'Anselm', links: [{ target: 'place:chapel', role: 'works' }, 'secret:crypt', { target: 'place:nowhere', role: 'at' }], conversations: [{ title: 'At the door', session: 1, place: 'place:chapel', goal: 'Hide @[secret:crypt]', topics: [{ topic: 'Bells', answer: 'Broken, see @[place:village].' }] }] },
    { ref: 'secret:crypt', type: 'secret', name: 'The crypt', fields: { holder: 'ref:npc:priest' } },
    { ref: 'clock:rite', type: 'clock', name: 'CON', fields: { segments: 6, filled: 2 } },
    { ref: 'table:omens', type: 'table', name: 'Omens', fields: { die: 'd6' }, rows: [{ roll: '1-3', text: 'A bell.' }] },
    { ref: 'caravanStop:inn', type: 'caravanStop', name: 'Inn' },
    { ref: 'npc:twin-a', type: 'npc', name: 'Twin' },
    { ref: 'npc:twin-b', type: 'npc', name: 'twin' }
  ],
  encounters: [{ ref: 'enc:crypt', name: 'Ghouls', place: 'place:chapel', difficulty: 'hard', notes: 'Cold.', participants: [{ target: 'creature:Wolf', count: 3 }, { target: 'npc:priest' }] }],
  sessions: [{ number: 1, title: 'Arrival', sections: { scenes: { text: 'Meet @[npc:priest].', links: ['place:village', 'enc:crypt'] }, opening: { text: 'Bells.' } } }]
}

const LINK = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g
const base = (path: string): string => path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/, '')

function checkInvariants(result: VaultResult) {
  const names = new Set(result.files.map(f => base(f.path)))
  const lower = result.files.map(f => f.path.toLowerCase())
  expect(new Set(lower).size).toBe(lower.length)
  expect(new Set(result.files.map(f => base(f.path).toLowerCase())).size).toBe(result.files.length)
  for (const file of result.files) {
    expect(file.path.startsWith('/')).toBe(false)
    expect(file.path).not.toMatch(/^[a-z]:|\\|\0/i)
    expect(file.path.split('/').every(part => part && part !== '.' && part !== '..' && !/[:*?"<>|#^[\]]/.test(part))).toBe(true)
    for (const m of file.content.matchAll(LINK)) {
      expect(names.has(m[1]!)).toBe(true)
    }
  }
}

describe('frontmatter', () => {
  it('quotes what YAML could misread', () => {
    expect(yamlString('Plain name')).toBe('Plain name')
    expect(yamlString('a: b')).toBe('"a: b"')
    expect(yamlString('a #b')).toBe('"a #b"')
    expect(yamlString('# top')).toBe('"# top"')
    expect(yamlString('[[Link]]')).toBe('"[[Link]]"')
    expect(yamlString('say "hi"')).toBe('"say \\"hi\\""')
    expect(yamlString('line\nbreak')).toBe('"line\\nbreak"')
    expect(yamlString('')).toBe('""')
    expect(yamlString('true')).toBe('"true"')
    expect(yamlString('null')).toBe('"null"')
    expect(yamlString('12')).toBe('"12"')
    expect(yamlString('2024-01-02')).toBe('"2024-01-02"')
    expect(yamlString('- item')).toBe('"- item"')
    expect(yamlString('trailing ')).toBe('"trailing "')
    expect(yamlString('\u00C4rger \u00FCber \u00D1and\u00FA')).toBe('\u00C4rger \u00FCber \u00D1and\u00FA')
    expect(yamlString('a\u2028b')).toBe('"a\\u2028b"')
  })

  it('writes scalars, lists and empty lists', () => {
    expect(toFrontmatter({ ref: 'npc:a', n: 2, ok: true, none: null, tags: ['x', 'y z: w'], aliases: [] }))
      .toBe('---\nref: "npc:a"\nn: 2\nok: true\nnone: null\ntags:\n  - x\n  - "y z: w"\naliases: []\n---\n')
    expect(toFrontmatter({ 'a:b': 'v' })).toBe('---\n"a:b": v\n---\n')
  })
})

describe('sanitizeName', () => {
  it.each([
    ['a/b\\c:d*e?f"g<h>i|j', 'a b c d e f g h i j'],
    ['Note #1 [x] ^y', 'Note 1 x y'],
    ['  ..hidden.. ', 'hidden'],
    ['../x', 'x'],
    ['a..b', 'a.b'],
    ['CON', 'CON_'],
    ['nul.txt', 'nul_.txt'],
    ['Com1', 'Com1_'],
    ['', 'Untitled'],
    ['...', 'Untitled'],
    ['a   b\t\nc', 'a b c'],
    ['\u00DCn\u00EF', '\u00DCn\u00EF'],
    ['con .txt', 'con_.txt'],
    ['con.', 'con_'],
    ['con. .', 'con_'],
    ['CoN.tar.gz', 'CoN_.tar.gz'],
    ['\uFF23\uFF4F\uFF4E', '\uFF23\uFF4F\uFF4E_'],
    ['COM\u00B9', 'COM\u00B9_'],
    ['com\u00B2.txt', 'com\u00B2_.txt'],
    ['LPT\u00B3', 'LPT\u00B3_'],
    ['lpt9', 'lpt9_'],
    ['COM0', 'COM0'],
    ['console', 'console'],
    ['a\u202Eb\u200Bc\uFEFFd', 'abcd'],
    ['\u202Etxt.exe', 'txt.exe'],
    ['a\u0000b\u0007c', 'a b c'],
    ['\u202ECON', 'CON_'],
    ['e\u0301', '\u00E9']
  ])('%j -> %j', (input, expected) => {
    expect(sanitizeName(input)).toBe(expected)
  })

  it('caps the length', () => {
    expect([...sanitizeName('x'.repeat(500))]).toHaveLength(80)
    expect(sanitizeName(`${'x'.repeat(79)} .y`)).toBe('x'.repeat(79))
  })
})

describe('folders', () => {
  it('unifies folders that differ only in case', () => {
    const result = draftToVault({ entries: [{ ref: 'npc:a', type: 'npc', name: 'A' }, { ref: 'x:b', type: 'x', name: 'B' }], encounters: [], sessions: [] } as never, { folders: { x: 'Npcs' } })
    expect(result.files.map(f => f.path)).toEqual(expect.arrayContaining(['NPCs/A.md', 'NPCs/B.md']))
  })
})

describe('draftToVault', () => {
  const vault = draftToVault(draft)
  const file = (name: string) => vault.files.find(f => f.path === name)?.content ?? ''

  it('lays out folders and names', () => {
    expect(vault.files.map(f => f.path).sort()).toEqual([
      'Caravan stops/Inn.md', 'Clocks/CON_.md', 'Encounters/Ghouls.md', 'NPCs/Anselm.md', 'NPCs/Twin.md', 'NPCs/twin (twin-b).md',
      'Places/Greyford.md', 'Places/The Chapel Old.md', 'Secrets/The crypt.md', 'Sessions/Session 01.md', 'Tables/Omens.md', 'The Silent Bells.md'
    ])
  })

  it('writes frontmatter', () => {
    const note = file('Places/The Chapel Old.md')
    expect(note).toContain('---\nref: "place:chapel"\ntype: place\nname: "The Chapel: Old"\ntags:\n  - place\nparent: "[[Greyford]]"\n---')
    expect(file('Places/Greyford.md')).toContain('  - big-town')
    expect(file('Clocks/CON_.md')).toContain('segments: 6')
    expect(file('Secrets/The crypt.md')).toContain('holder: "[[Anselm]]"')
  })

  it('turns mentions into links, also in rumors, rooms and conversations', () => {
    expect(file('Places/Greyford.md')).toContain('Home of [[Anselm]] and @[npc:ghost].')
    expect(file('Places/Greyford.md')).toContain('- #rumor/half Lights in [[The Chapel Old]]. (told by [[Anselm]]; about [[The crypt]])')
    expect(file('Places/The Chapel Old.md')).toContain('> More dust near [[Anselm]].')
    expect(file('Places/The Chapel Old.md')).toContain('See [[Ghouls]].')
    expect(file('NPCs/Anselm.md')).toContain('- **Goal:** Hide [[The crypt]]')
    expect(file('NPCs/Anselm.md')).toContain('- **Session:** [[Session 01]]')
    expect(file('NPCs/Anselm.md')).toContain('- *at:* place:nowhere')
    expect(file('NPCs/Anselm.md')).toContain('- *works:* [[The Chapel Old]]')
  })

  it('reports refs that point to nothing', () => {
    const codes = vault.findings.map(f => `${f.code} ${f.path}`)
    expect(codes).toContain('unknownMention place:village.description')
    expect(codes).toContain('unknownLink npc:priest.links')
    expect(vault.findings.some(f => f.code === 'renamedNote' && f.path === 'npc:twin-b')).toBe(true)
    // external refs are not findings
    expect(vault.findings.some(f => f.path.startsWith('enc:crypt'))).toBe(false)
    expect(file('Encounters/Ghouls.md')).toContain('- 3 × Wolf\n- [[Anselm]]')
  })

  it('renders sessions and the index', () => {
    expect(file('Sessions/Session 01.md')).toContain('## Scenes\n\nMeet [[Anselm]].\n\n- [[Greyford]]\n- [[Ghouls]]')
    const index = file('The Silent Bells.md')
    for (const f of vault.files.filter(f => f.path !== 'The Silent Bells.md')) {
      expect(index).toContain(`- [[${base(f.path)}]]`)
    }
  })

  it('honours the options', () => {
    const plain = draftToVault(draft, { includeIndex: false, frontmatter: false, folders: { npc: 'People/Cast' } })
    expect(plain.files.some(f => f.path === 'The Silent Bells.md')).toBe(false)
    const anselm = plain.files.find(f => f.path === 'People/Cast/Anselm.md')!.content
    expect(anselm.startsWith('- **Ref:** npc:priest\n- **Type:** npc')).toBe(true)
    checkInvariants(plain)
  })

  it('is deterministic and consistent', () => {
    expect(JSON.stringify(draftToVault(draft))).toBe(JSON.stringify(vault))
    checkInvariants(vault)
  })

  it.each(['small-draft.json', 'drafts/valid/full-campaign.json'])('keeps every link of %s resolvable', (name) => {
    const result = draftToVault(fixture(name))
    expect(result.files.length).toBeGreaterThan(1)
    checkInvariants(result)
    expect(JSON.stringify(draftToVault(fixture(name)))).toBe(JSON.stringify(result))
  })

  it('holds for random names', () => {
    const nasty = fc.string({ unit: fc.constantFrom('a', 'B', ' ', '.', '..', '/', '\\', ':', '#', '^', '[', ']', '|', '*', '?', '"', '<', '>', '\u00E9', '\n', 'CON', '-', '\u202E', '\u200B', '\uFEFF', '\uFF23', '\u00B9', 'con ', 'com\u00B2', '\u0000', '\u0301'), maxLength: 30 })
    fc.assert(fc.property(fc.array(nasty, { minLength: 1, maxLength: 8 }), nasty, (entryNames, campaignName) => {
      const entries = entryNames.map((name, i) => ({ ref: `npc:n${i}`, type: 'npc', name, description: `@[npc:n${(i + 1) % entryNames.length}] and @[npc:zzz]`, parent: 'npc:n0', links: [{ target: `npc:n${i}` }] }))
      const result = draftToVault({ campaign: { name: campaignName }, entries, encounters: [{ ref: 'enc:e', name: entryNames[0] }], sessions: [{ number: 1, title: 'x', sections: { opening: { text: '@[enc:e]', links: ['npc:n0'] } } }] })
      checkInvariants(result)
      expect(result.files.length).toBe(entries.length + 3)
    }), { seed: 42, numRuns: 120 })
  })
})

describe('isSafeRelativePath', () => {
  it('keeps paths inside the root', () => {
    expect(isSafeRelativePath('Places/A.md')).toBe(true)
    for (const bad of ['', '/etc/passwd', '../x.md', 'a/../../x.md', 'a/./b.md', 'a//b.md', 'a\\b.md', 'C:/x.md', 'c:x', 'a\0b']) {
      expect(isSafeRelativePath(bad), bad).toBe(false)
    }
  })
})
