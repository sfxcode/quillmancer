// docs/format.md is the specification of the format. These tests read it and fail when it and the code disagree: the
// entry types, link roles, truths, sections and difficulties, the keys, the finding codes with their levels (checked
// against the fixture manifest) and the worked example, which must pass the check.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkDraft, CORE_ROLES, CORE_SECTIONS, CORE_TYPES, readDraft, REF_PATTERN, RUMOR_TRUTHS, storySchema } from '../src'
import { en } from '../src/locales/en'

const md = readFileSync(new URL('../docs/format.md', import.meta.url), 'utf8')
const manifest = JSON.parse(readFileSync(new URL('./fixtures/drafts/manifest.json', import.meta.url), 'utf8')) as { cases: { file: string, expect: { level: string, code: string }[] }[] }
type Node = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const schema = storySchema() as Node
const entry = schema.properties.entries.items as Node

// The text of a numbered section, from its heading to the next one
function section(prefix: string): string {
  const start = md.indexOf(`\n## ${prefix}`)
  if (start === -1) throw new Error(`no section "${prefix}"`)
  const next = md.indexOf('\n## ', start + 4)
  return md.slice(start, next === -1 ? undefined : next)
}

// The rows of the first table after `marker` (or from the start of the text): first column with its backticks off
function table(text: string, marker = ''): { key: string, cells: string[] }[] {
  const from = marker ? text.indexOf(marker) : 0
  if (from === -1) throw new Error(`no marker "${marker}"`)
  const lines = text.slice(from).split('\n')
  const first = lines.findIndex(l => l.startsWith('|'))
  const rows: { key: string, cells: string[] }[] = []
  for (const line of lines.slice(first + 2)) {
    if (!line.startsWith('|')) break
    const cells = line.split('|').slice(1, -1).map(c => c.trim())
    rows.push({ key: cells[0]!.replace(/`/g, ''), cells })
  }
  return rows
}

// A row may name several keys in its first cell (`entries`, `encounters`, `sessions`)
const keys = (rows: { key: string }[]): string[] => rows.flatMap(r => r.key.split(/,\s*/)).sort()

describe('the specification (docs/format.md)', () => {
  it('lists the envelope keys of the schema, and the idea key besides', () => {
    const spec = keys(table(section('2. Envelope')))
    const schemaKeys = Object.keys(schema.properties)
    for (const k of schemaKeys) expect(spec, k).toContain(k)
    expect(spec.filter(k => !schemaKeys.includes(k))).toEqual(['idea'])
  })

  it('lists the entry types of the core and of the schema', () => {
    const spec = keys(table(section('5. Entries'), 'Entry types of the core:'))
    expect(spec).toEqual([...CORE_TYPES].sort())
    expect(spec).toEqual([...entry.properties.type.enum].sort())
  })

  it('lists the entry keys of the schema (the extra keys of types in the text below the table)', () => {
    const text = section('5. Entries')
    const spec = keys(table(text))
    const extra = ['rumors', 'rooms', 'conversations', 'rows']
    expect([...spec, ...extra].sort()).toEqual(Object.keys(entry.properties).sort())
    for (const k of extra) expect(text).toContain(`\`${k}\``)
  })

  it('lists the core link roles', () => {
    expect(keys(table(section('6. Links')))).toEqual([...CORE_ROLES].sort())
  })

  it('names the truths of a rumor and the keys of rumors and conversations', () => {
    const text = section('7. Rumors')
    expect(entry.properties.rumors.items.properties.truth.enum).toEqual([...RUMOR_TRUTHS])
    for (const t of RUMOR_TRUTHS) expect(text).toContain(`\`${t}\``)
    for (const k of Object.keys(entry.properties.rumors.items.properties)) expect(text, k).toContain(`"${k}"`)
    for (const k of Object.keys(entry.properties.conversations.items.properties)) expect(text, k).toContain(`"${k}"`)
  })

  it('lists the encounter keys and difficulties of the schema', () => {
    const text = section('8. Encounters')
    const props = schema.properties.encounters.items.properties as Node
    expect(keys(table(text))).toEqual(Object.keys(props).sort())
    for (const d of props.difficulty.enum as string[]) expect(text).toContain(`\`${d}\``)
  })

  it('lists the session sections and keys of the schema', () => {
    const text = section('9. Sessions')
    const props = schema.properties.sessions.items.properties as Node
    expect(keys(table(text))).toEqual([...CORE_SECTIONS].sort())
    expect(Object.keys(props.sections.properties).sort()).toEqual([...CORE_SECTIONS].sort())
    for (const k of Object.keys(props)) expect(text, k).toContain(`"${k}"`)
  })

  it('gives the ref pattern of the code', () => {
    expect(section('4. Refs')).toContain(REF_PATTERN.source)
    expect(entry.properties.ref.pattern).toMatch(/^\^\[a-z\]\[a-zA-Z0-9\]\*/)
  })

  it('documents every finding code of a draft, once, and no other', () => {
    const rows = table(section('11. Findings'))
    const documented = rows.map(r => r.key)
    expect(new Set(documented).size).toBe(documented.length)
    const around = Object.keys(en).filter(c => c.startsWith('idea') || c === 'nameFixed')
    expect(documented.sort()).toEqual(Object.keys(en).filter(c => !around.includes(c)).sort())
    // The codes of the tools around the format are named in the text below the table
    for (const c of around) expect(section('11. Findings'), c).toContain(c)
    for (const r of rows) expect(['error', 'hint'], r.key).toContain(r.cells[1])
  })

  it('gives every finding the level the fixtures show', () => {
    const level = new Map(table(section('11. Findings')).map(r => [r.key, r.cells[1]!]))
    for (const c of manifest.cases) for (const f of c.expect) expect(level.get(f.code), `${c.file}: ${f.code}`).toBe(f.level)
  })

  it('has json examples that are JSON, and a worked draft that passes the check', () => {
    const blocks = [...md.matchAll(/```json\n([\s\S]*?)```/g)].map(m => m[1]!)
    expect(blocks.length).toBeGreaterThanOrEqual(4)
    for (const b of blocks) expect(() => JSON.parse(b)).not.toThrow()
    const worked = blocks[blocks.length - 1]!
    const read = readDraft(worked)
    expect(read.findings).toEqual([])
    expect(checkDraft(read.data!, { externalPrefixes: ['creature'] }).findings).toEqual([])
    // Without the external prefix the only finding is the creature
    expect(checkDraft(read.data!).findings.map(f => `${f.code} ${f.path}`)).toEqual(['unknownRef encounters[0].participants[1].target'])
  })
})

describe('core fields of clock, event and table', () => {
  it('are named in the spec text and in the schema with the same limits', () => {
    const text = section('5. Entries')
    for (const key of ['segments', 'filled', 'when', 'die']) expect(text).toContain(`\`${key}\``)
    const schema = storySchema() as { properties: { entries: { items: { allOf: Array<{ if: { properties: { type: { const: string } } }, then: { properties: { fields: { properties: Record<string, { minimum?: number }> } } } }> } } } }
    const fieldsOf = (type: string) => schema.properties.entries.items.allOf.find(b => b.if.properties.type.const === type)!.then.properties.fields.properties
    expect(fieldsOf('clock').segments!.minimum).toBe(1)
    expect(fieldsOf('clock').filled!.minimum).toBe(0)
    expect(Object.keys(fieldsOf('event'))).toEqual(['when'])
    expect(Object.keys(fieldsOf('table'))).toEqual(['die'])
  })
})
