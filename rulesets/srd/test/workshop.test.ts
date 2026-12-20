import { checkWorkshopIdea, normalizeIdea, workshopCompleteness, workshopPromptSections, workshopStoryOptions } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import { SRD_LOCALES, srdCreatureNames, srdWorkshop } from '../src/index.ts'

const workshop = srdWorkshop()
const idea = (extra: Record<string, unknown> = {}) => checkWorkshopIdea({ title: 'The Silent Mill', premise: 'A mill stopped.', levelFrom: 2, levelTo: 3, groupSize: 4, ...extra }, [workshop]).idea!
const draft = (entries: Array<Record<string, unknown>>) => ({ format: 'quillmancer/story', version: 1, extensions: [], campaign: { name: 'x' }, entries, encounters: [], sessions: [] }) as unknown as StoryDraft

describe('srdWorkshop', () => {
  it('declares the extension, the levels and the creature names of both languages', () => {
    expect(workshop.id).toBe('srd-5.2.1')
    expect(workshop.levels).toEqual([1, 20])
    expect(workshop.creatures).toEqual(expect.arrayContaining([...srdCreatureNames('en').slice(0, 3), ...srdCreatureNames('de').slice(0, 3)]))
  })

  it('normalizes its settings with defaults', () => {
    expect(idea().extensions['srd-5.2.1']).toEqual({ settlement: 'village', danger: 'moderate', magicItems: true })
    expect(idea({ extensions: { 'srd-5.2.1': { settlement: 'moon', danger: 'high', magicItems: false } } }).extensions['srd-5.2.1']).toEqual({ settlement: 'village', danger: 'high', magicItems: false })
  })

  it('names the XP budget at the group\'s levels, in both languages', () => {
    const rich = idea({ extensions: { 'srd-5.2.1': { settlement: 'town', danger: 'high' } } })
    const en = workshopPromptSections(rich, [workshop], 'en')[0]!
    expect(en.title).toBe('Rules facts (SRD 5.2.1)')
    expect(en.body).toContain('level 2 to 3')
    expect(en.body).toContain('a town')
    expect(en.body).toContain('level 2: 200 XP per character, 800 XP for 4 characters')
    expect(en.body).toContain('level 3: 400 XP per character, 1600 XP for 4 characters')
    const de = workshopPromptSections(rich, [workshop], 'de')[0]!
    const words = SRD_LOCALES.de
    expect(de.title).toBe(words.workshop.section)
    expect(de.body).toContain(words.workshop.rules({ from: 2, to: 3 }))
    expect(de.body).toContain(words.workshop.budget({ danger: words.dangers.high, level: 3, perCharacter: 400, total: 1600, size: 4 }))
    expect(de.body).not.toBe(en.body)
  })

  it('names one level once and leaves magic items out when they are off', () => {
    const one = normalizeIdea({ levelFrom: 5, levelTo: 5, extensions: { 'srd-5.2.1': { magicItems: false } } }, { levels: [1, 20] })
    const body = workshopPromptSections(one, [workshop], 'en')[0]!.body
    expect(body.match(/level 5:/g)).toHaveLength(1)
    expect(body).toContain('Do not give magic items')
  })

  it('brings the story extension to the format options', () => {
    const { spec, check } = workshopStoryOptions([workshop])
    expect(spec.extensions).toEqual(['srd-5.2.1'])
    expect(spec.externalPrefixes).toHaveProperty('creature')
    expect(check.externalPrefixes).toEqual(['creature'])
  })
})

describe('srdWorkshop checkStory', () => {
  const real = srdCreatureNames('en')[0]!
  const npc = (extra: Record<string, unknown>) => ({ ref: 'npc:a', type: 'npc', name: 'A', fields: {}, ...extra })

  it('accepts known creatures', () => {
    const result = workshop.checkStory!(draft([npc({ links: [{ target: `creature:${real}`, role: 'enemy' }] })]), 'en')
    expect(result.names).toEqual([])
    expect(result.lines.filter(l => l.level === 'error')).toEqual([])
  })

  it('collects an unknown creature as a name with candidates, in the language of the check', () => {
    const wrong = workshop.checkStory!(draft([npc({ links: [{ target: 'creature:Zzyzx Qwertyuiop', role: 'enemy' }] })]), 'de')
    expect(wrong.names).toHaveLength(1)
    expect(wrong.names[0]).toMatchObject({ input: 'Zzyzx Qwertyuiop', label: SRD_LOCALES.de.creatureLabel })
    expect(wrong.names[0]!.candidates.length).toBeGreaterThan(0)
  })

  it('reports a value outside the allowed ones as an error line', () => {
    const result = workshop.checkStory!(draft([{ ref: 'place:p', type: 'place', name: 'P', fields: { size: 'galaxy' } }]), 'en')
    expect(result.lines).toEqual([{ level: 'error', path: 'entries[0].fields.size', text: expect.stringContaining('galaxy') }])
  })
})

describe('srdWorkshop completeness', () => {
  const block = (key: string) => ({ key, title: key, text: 'text' })

  it('rates an empty idea none, a titled idea with a premise minimum, and an idea with one block optimum', () => {
    expect(workshopCompleteness(checkWorkshopIdea({}, [workshop]).idea!, [workshop]).level).toBe('none')
    const basic = workshopCompleteness(idea(), [workshop])
    expect(basic.level).toBe('minimum')
    expect(basic.next?.level).toBe('optimum')
    expect(basic.next?.missing).toEqual(['srd-encounters', 'srd-rewards'])
    expect(workshopCompleteness(idea({ blocks: [block('srd-encounters')] }), [workshop]).level).toBe('optimum')
  })

  it('has no medium step to name, since none of its blocks is tiered', () => {
    expect(workshopCompleteness(idea(), [workshop]).tiers.medium.keys).toEqual([])
  })
})
