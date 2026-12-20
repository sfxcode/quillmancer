import { readFileSync } from 'node:fs'
import type { Finding } from '@sfxcode/quillmancer-story-format'
import { describeFormat, findingLine, LOCALES, storySchema } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import { checkSrdDraft, SRD_EXTENSION, SRD_LOCALES, srdCorrectionInput, srdCreatureMatcher, srdCreatureNames, srdStorySpec, storyFindingLine, storyFindingText } from '../src/index.ts'
import { GERMAN_CREATURES, GERMAN_DRAFT, GERMAN_MATCHED } from './locales/de.ts'

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8')) as Record<string, unknown>

describe('story-format extension', () => {
  it('reads and checks the example campaign without findings', () => {
    const { draft, findings, creatures } = checkSrdDraft(fixture('example-campaign'))
    expect(draft).toBeDefined()
    expect(findings.map(f => storyFindingLine(f))).toEqual([])
    expect(creatures).toEqual({
      'Commoner': 'commoner',
      'Priest': 'priest',
      'Cultist Fanatic': 'cultist-fanatic',
      'Will-o’-Wisp': 'will-o-wisp',
      'Swarm of Rats': 'swarm-of-rats',
      'Cultist': 'cultist',
      'Zombie': 'zombie'
    })
  })

  it('reports the expected findings for a deliberately wrong campaign', () => {
    const { findings, creatures } = checkSrdDraft(fixture('wrong-campaign'))
    const lines = findings.map(f => `${f.level} ${storyFindingLine(f)}`)
    expect(lines).toEqual([
      'error encounters[0].participants[2].target: Unknown ref "npc:nobody".',
      'hint entries[2].fields.statBlock: "Bandit Captian" read as the SRD creature "Bandit Captain".',
      expect.stringMatching(/^error encounters\[0\]\.participants\[1\]\.target: "Bridge Gremlin" is not an SRD creature \(closest: [^,]+(, [^,]+){4}\)\.$/),
      'error entries[0].fields.size: Unknown value "metropolis" (allowed: hamlet, village, town, city).',
      'error entries[1].fields.statBlock: "Troll" is not a creature ref; write creature:Name.',
      'error entries[3].fields.rarity: Unknown value "epic" (allowed: common, uncommon, rare, very-rare, legendary, artifact).'
    ])
    expect(creatures).toEqual({ 'Bandit Captian': 'bandit-captain', 'Troll': 'troll' })
  })

  it('reads the link-target form of a stat block as the canonical ref, with a hint', () => {
    const draft = fixture('example-campaign') as { entries: Array<{ type: string, fields?: Record<string, string> }> }
    const npc = draft.entries.find(e => e.type === 'npc' && e.fields?.statBlock)!
    const original = npc.fields!.statBlock!
    npc.fields!.statBlock = original.replace(/^ref:/, '')
    const { draft: read, findings } = checkSrdDraft(draft as Record<string, unknown>)
    expect(findings.map(f => `${f.level} ${storyFindingLine(f)}`)).toEqual([
      `hint ${findings[0]!.path}: "${npc.fields!.statBlock}" read as "${original}".`
    ])
    expect((read!.entries.find(e => e.ref === (npc as { ref?: string }).ref)!.fields as Record<string, string>).statBlock).toBe(original)
  })

  it('hands the errors and the unknown creatures to a correction prompt', () => {
    const result = checkSrdDraft(fixture('wrong-campaign'))
    expect(result.unresolved).toEqual([{ path: 'encounters[0].participants[1].target', name: 'Bridge Gremlin', candidates: expect.any(Array) }])
    expect(result.unresolved[0]!.candidates).toHaveLength(5)
    const input = srdCorrectionInput(result)
    expect(input.errors).toHaveLength(4)
    expect(input.errors[0]).toEqual({ path: 'encounters[0].participants[2].target', text: 'Unknown ref "npc:nobody".' })
    expect(input.names).toEqual([{ path: 'encounters[0].participants[1].target', input: 'Bridge Gremlin', label: 'creature', candidates: result.unresolved[0]!.candidates }])
    expect(srdCorrectionInput(checkSrdDraft(fixture('example-campaign')))).toEqual({ errors: [], names: [] })
    expect(srdCorrectionInput(result, 'de').names[0]!.label).toBe(SRD_LOCALES.de.creatureLabel)
    expect(storyFindingText(result.findings[0]!)).toBe('Unknown ref "npc:nobody".')
  })

  it('resolves German names and plurals and words findings in German', () => {
    const { findings, creatures } = checkSrdDraft(GERMAN_DRAFT, 'de')
    expect(creatures).toEqual(GERMAN_CREATURES)
    expect(findings.map(f => storyFindingLine(f, 'de'))).toEqual([`encounters[0].participants[2].target: ${GERMAN_MATCHED}`])
  })

  it('uses a remembered choice and the creature type as a clue', () => {
    const matcher = srdCreatureMatcher({ remembered: { 'Bog Lights': 'will-o-wisp' } })
    expect(matcher.match('Bog Lights')).toMatchObject({ kind: 'exact', match: 'will-o-wisp' })
    expect(matcher.match('Goblin Warriors')).toMatchObject({ kind: 'exact', match: 'goblin-warrior' })
  })

  it('stops after the core check when the draft cannot be read', () => {
    const { draft, findings } = checkSrdDraft({ entries: [] })
    expect(draft).toBeUndefined()
    expect(findings.map(f => storyFindingLine(f))).toEqual([findingLine(findings[0] as Finding)])
  })

  it('describes the extension for the prompt and the schema', () => {
    const spec = srdStorySpec()
    const text = describeFormat(spec)
    expect(text).toContain(`"extensions": ["${SRD_EXTENSION}"]`)
    expect(text).toContain('`creature:Name` (a creature of the SRD 5.2.1')
    expect(text).toContain('`size`: one of: hamlet, village, town, city')
    expect(JSON.stringify(storySchema(spec))).toContain('statBlock')
    expect(srdCreatureNames('en')).toContain('Goblin Warrior')
    expect(srdCreatureNames('en')).toHaveLength(331)
  })

  it('has its own message codes, distinct from the core\'s, in both languages', () => {
    const own = Object.keys(SRD_LOCALES.en.story)
    expect(own.filter(code => code in LOCALES.en)).toEqual([])
    expect(Object.keys(SRD_LOCALES.de.story)).toEqual(own)
  })
})
