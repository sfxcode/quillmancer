// E4: a rolled encounter goes into a draft as a story-format entry and passes the SRD extension's check
import { readFileSync } from 'node:fs'
import { encounterGenerator, runGenerator } from '@sfxcode/quillmancer-generators'
import type { EncounterDanger } from '@sfxcode/quillmancer-generators'
import { describe, expect, it } from 'vitest'
import { GERMAN_FACT } from './locales/de.ts'
import { checkSrdDraft, createSrdRuleset, encounterFact, encounterToStory, SRD_LOCALES } from '../src/index.ts'

const campaign = JSON.parse(readFileSync(new URL('./fixtures/example-campaign.json', import.meta.url), 'utf8')) as { encounters: unknown[] }
const DANGERS: EncounterDanger[] = ['low', 'moderate', 'high']

const rolled = (language: 'en' | 'de', level: number, danger: EncounterDanger, seed: number, tags?: string[]) =>
  runGenerator(encounterGenerator, { level, danger, partySize: 4, tags }, { ruleset: createSrdRuleset(language), seed })

describe('a rolled encounter as a story entry', () => {
  it('has creature participants with counts, a difficulty and the hook as notes', () => {
    const e = rolled('en', 4, 'moderate', 3, ['undead'])
    const entry = encounterToStory(e, { ref: 'enc:crypt', name: 'The crypt', place: 'place:mill', danger: 'moderate' })
    expect(entry).toMatchObject({ ref: 'enc:crypt', name: 'The crypt', place: 'place:mill', difficulty: 'medium', notes: e.hook })
    expect(entry.participants).toHaveLength(e.creatures.length)
    e.creatures.forEach((c, i) => {
      expect(entry.participants[i]!.target).toBe(`creature:${c.name}`)
      expect(entry.participants[i]!.count).toBe(c.count > 1 ? c.count : undefined)
    })
    expect(encounterToStory(e, { name: 'x' }).ref).toBe(`enc:${e.id}`)
    expect(encounterToStory(e, { name: 'x', notes: 'own' }).notes).toBe('own')
    expect(encounterToStory(e, { name: 'x' }).difficulty).toBeUndefined()
  })

  it.each(['en', 'de'] as const)('passes the check in a draft, in %s, for every level and danger', (language) => {
    for (let level = 1; level <= 20; level += 3) {
      for (const danger of DANGERS) {
        const e = rolled(language, level, danger, level)
        const entry = encounterToStory(e, { ref: 'enc:rolled', name: 'Rolled', place: 'place:mill', danger })
        const result = checkSrdDraft({ ...campaign, encounters: [...campaign.encounters, entry] } as Record<string, unknown>, language)
        expect(result.findings.filter(f => f.level === 'error'), `${language} ${level} ${danger}`).toEqual([])
        expect(result.unresolved).toEqual([])
        // every creature resolves to the id the encounter rolled
        for (const c of e.creatures) expect(result.creatures[c.name], c.name).toBe(c.id)
      }
    }
  })

  it('words the facts for a prompt in the language', () => {
    const e = rolled('en', 5, 'moderate', 7)
    const line = encounterFact(e, 'moderate')
    expect(line).toMatch(/^Encounter \(moderate, \d+ XP\): /)
    for (const c of e.creatures) expect(line).toContain(`${c.count} × ${c.name}`)
    if (e.hook) expect(line).toContain(e.hook)
    const de = rolled('de', 5, 'moderate', 7)
    expect(encounterFact(de, 'moderate', 'de')).toMatch(GERMAN_FACT)
    expect(SRD_LOCALES.en.encounterFact({ danger: 'low', creatures: '2 × Wolf' })).toBe('Encounter (low): 2 × Wolf')
  })

  it('has the creatures of an empty encounter as no participants', () => {
    const e = rolled('en', 5, 'low', 1, ['undead', 'tiny', 'dragon'])
    expect(encounterToStory(e, { name: 'None' }).participants).toEqual([])
  })
})
