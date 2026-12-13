import { describe, expect, it } from 'vitest'
import type { StoryIdea, WorkshopRuleset } from '../src'
import {
  checkWorkshopIdea, localized, NEUTRAL_WORKSHOP, normalizeIdea, normalizeWorkshopSettings, workshopBlocks,
  workshopBlockGroups, workshopBlockOffered, workshopConditionHolds, workshopIdeaOptions, workshopPromptSections, workshopStoryOptions,
  ideaFromExample, workshopDerivedIdea, workshopExamples, workshopOptionPrompt, workshopTemplates
} from '../src'

// A tiny invented system with levels 1-10, so the contract is proven neutral
const glass: WorkshopRuleset = {
  id: 'glass',
  label: 'Glass Coast',
  levels: [1, 10],
  creatures: ['Reed Wraith', 'Salt Crab'],
  settings: [
    { key: 'region', label: 'Region', kind: 'choice', options: [{ value: 'marsh', label: 'Marsh' }, { value: 'coast', label: 'Coast' }], default: 'marsh' },
    { key: 'omens', label: 'Omens', kind: 'multi', options: [{ value: 'tide', label: 'Tide' }, { value: 'fog', label: 'Fog' }] },
    { key: 'danger', label: 'Danger', kind: 'number', min: 1, max: 5, default: 3 },
    { key: 'ghosts', label: 'Ghosts', kind: 'flag' },
    { key: 'note', label: 'Note', kind: 'text' }
  ],
  blocks: [{ key: 'plot', title: 'Glass plot' }, { key: 'tides', title: { en: 'Tides', de: 'Gezeiten' } }],
  promptSections: ({ settings, locale }) => [{ title: locale === 'de' ? 'Gegend' : 'Region', body: String(settings.region) }],
  story: {
    spec: { fields: { place: [{ key: 'tide', description: 'one of: low, high' }] }, externalPrefixes: { creature: 'a creature of the catalogue' }, roles: ['omen'] },
    check: { externalPrefixes: ['creature'], roles: ['omen'], minClues: 4 }
  }
}

describe('localized', () => {
  it('takes the locale, then English, then any text', () => {
    expect(localized({ en: 'Plot', de: 'Handlung' }, 'de')).toBe('Handlung')
    expect(localized({ en: 'Plot' }, 'de')).toBe('Plot')
    expect(localized({ de: 'Handlung' }, 'en')).toBe('Handlung')
    expect(localized('Plain', 'de')).toBe('Plain')
    expect(localized(undefined)).toBe('')
  })
})

describe('normalizeWorkshopSettings', () => {
  it('fills defaults, coerces values and drops unknown keys', () => {
    expect(normalizeWorkshopSettings({ ...glass, settings: [{ key: 'omens', label: 'Omens', kind: 'multi', options: [{ value: 'tide', label: 'Tide' }, { value: 'fog', label: 'Fog' }], default: ['fog'] }] }, {})).toEqual({ omens: ['fog'] })
    expect(normalizeWorkshopSettings({ ...glass, settings: [{ key: 'omens', label: 'Omens', kind: 'multi', options: [{ value: 'tide', label: 'Tide' }], default: ['tide'] }] }, { omens: [] })).toEqual({ omens: [] })
    expect(normalizeWorkshopSettings(glass, undefined)).toEqual({ region: 'marsh', omens: [], danger: 3, ghosts: false, note: '' })
    expect(normalizeWorkshopSettings(glass, { region: 'moon', omens: ['fog', 'fog', 'x', 4], danger: '9', ghosts: true, note: ' hi ', extra: 1 }))
      .toEqual({ region: 'marsh', omens: ['fog'], danger: 5, ghosts: true, note: 'hi' })
  })
})

describe('workshopIdeaOptions', () => {
  it('joins levels, creatures and the extensions that have settings', () => {
    expect(workshopIdeaOptions([NEUTRAL_WORKSHOP, glass])).toEqual({ levels: [1, 10], extensions: ['glass'], creatures: ['Reed Wraith', 'Salt Crab'] })
    expect(workshopIdeaOptions([NEUTRAL_WORKSHOP])).toEqual({ extensions: [] })
  })
})

describe('checkWorkshopIdea', () => {
  it('normalizes the settings of every system and gives hints for unknown creatures', () => {
    const { idea, findings } = checkWorkshopIdea({
      title: 'Reeds', premise: 'A wraith.', levelTo: 40, wantedCreatures: ['Reed Wraith', 'Moon Cat'],
      extensions: { glass: { region: 'coast', danger: 0 } }
    }, [glass])
    expect(idea?.levelTo).toBe(10)
    expect(idea?.extensions.glass).toEqual({ region: 'coast', omens: [], danger: 1, ghosts: false, note: '' })
    expect(findings.map(f => f.code)).toContain('ideaUnknownCreature')
  })

  it('leaves no extension for a system without settings and adds defaults for a missing one', () => {
    expect(checkWorkshopIdea({ title: 'T', premise: 'P' }, [NEUTRAL_WORKSHOP]).idea?.extensions).toEqual({})
    expect(checkWorkshopIdea({ title: 'T', premise: 'P' }, [glass]).idea?.extensions.glass).toMatchObject({ region: 'marsh' })
  })

  it('reports a non-object', () => {
    expect(checkWorkshopIdea('x', [glass]).findings[0]?.code).toBe('ideaNotAnObject')
  })
})

describe('workshopBlocks', () => {
  it('lists the blocks of all systems, the first definition of a key wins', () => {
    const blocks = workshopBlocks([glass, NEUTRAL_WORKSHOP])
    expect(blocks.find(b => b.key === 'plot')?.title).toBe('Glass plot')
    expect(blocks.map(b => b.key).filter(k => k === 'plot')).toHaveLength(1)
    expect(blocks.some(b => b.key === 'tides')).toBe(true)
  })
})

describe('workshopPromptSections', () => {
  it('asks each system for its sections with normalized settings and the locale', () => {
    const idea = normalizeIdea({ extensions: { glass: { region: 'coast' } } }, { levels: [1, 10] })
    expect(workshopPromptSections(idea, [NEUTRAL_WORKSHOP, glass], 'de')).toEqual([{ title: 'Gegend', body: 'coast' }])
    expect(workshopPromptSections(normalizeIdea({}), [glass])).toEqual([{ title: 'Region', body: 'marsh' }])
  })
})

describe('workshopStoryOptions', () => {
  it('merges fields, roles, prefixes and the highest clue minimum', () => {
    const other: WorkshopRuleset = { id: 'other', label: 'Other', story: { spec: { fields: { place: [{ key: 'tide', description: 'dup' }, { key: 'salt', description: 'number' }] }, roles: ['omen', 'sign'] } } }
    const { spec, check } = workshopStoryOptions([glass, other])
    expect(spec.fields?.place?.map(f => f.key)).toEqual(['tide', 'salt'])
    expect(spec.fields?.place?.[0]?.description).toBe('one of: low, high')
    expect(spec.roles).toEqual(['omen', 'sign'])
    expect(spec.externalPrefixes).toEqual({ creature: 'a creature of the catalogue' })
    expect(spec.extensions).toEqual(['glass', 'other'])
    expect(spec.minClues).toBe(4)
    expect(check).toEqual({ roles: ['omen'], externalPrefixes: ['creature'], minClues: 4 })
  })

  it('is empty for the neutral system', () => {
    expect(workshopStoryOptions([NEUTRAL_WORKSHOP])).toEqual({ spec: { extensions: [] }, check: {} })
  })
})

describe('block groups, templates and conditions', () => {
  const system: WorkshopRuleset = {
    id: 'sys',
    label: 'Sys',
    settings: [{ key: 'sea', label: 'Sea', kind: 'flag', default: false }, { key: 'mode', label: 'Mode', kind: 'choice', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], default: 'a' }],
    blockGroups: [{ key: 'g1', title: 'One' }],
    blocks: [
      { key: 'plain', title: 'Plain', group: 'g1', template: { en: 'Start here', de: 'Hier anfangen' } },
      { key: 'ships', title: 'Ships', when: { setting: 'sea' } },
      { key: 'modeB', title: 'Mode B', when: { setting: 'mode', is: ['b'] } }
    ]
  }
  const idea = (extensions: Record<string, unknown> = {}, blocks: Array<{ key: string, title: string, text: string }> = []) =>
    ({ ...checkWorkshopIdea({}, [system]).idea!, extensions: { sys: extensions }, blocks }) as StoryIdea

  it('evaluates a condition on a setting', () => {
    expect(workshopConditionHolds(undefined, {})).toBe(true)
    expect(workshopConditionHolds({ setting: 'sea' }, { sea: true })).toBe(true)
    expect(workshopConditionHolds({ setting: 'sea' }, { sea: false })).toBe(false)
    expect(workshopConditionHolds({ setting: 'mode', is: ['b'] }, { mode: 'a' })).toBe(false)
    expect(workshopConditionHolds({ setting: 'peoples' }, { peoples: [] })).toBe(false)
  })

  it('offers a conditional block when its setting holds or it has text', () => {
    const [plain, ships, modeB] = system.blocks!
    expect([plain, ships, modeB].map(b => workshopBlockOffered(b!, idea(), [system]))).toEqual([true, false, false])
    expect([plain, ships, modeB].map(b => workshopBlockOffered(b!, idea({ sea: true, mode: 'b' }), [system]))).toEqual([true, true, true])
    expect(workshopBlockOffered(ships!, idea({}, [{ key: 'ships', title: 'Ships', text: 'A fleet' }]), [system])).toBe(true)
  })

  it('lists groups and the templates by language', () => {
    expect(workshopBlockGroups([system, system]).map(g => g.key)).toEqual(['g1'])
    expect(workshopTemplates([system], 'de')).toEqual({ plain: 'Hier anfangen' })
    expect(workshopTemplates([system], 'en')).toEqual({ plain: 'Start here' })
  })
})

describe('list settings, derived values and examples', () => {
  const crew: WorkshopRuleset = {
    id: 'crew',
    label: 'Crew',
    levels: [1, 10],
    settings: [{
      key: 'members',
      label: 'Members',
      kind: 'list',
      maxRows: 3,
      fields: [
        { key: 'name', label: 'Name', kind: 'text' },
        { key: 'role', label: 'Role', kind: 'choice', options: [{ value: 'fighter', label: 'Fighter' }, { value: 'mage', label: 'Mage' }] },
        { key: 'level', label: 'Level', kind: 'number', min: 1, max: 10 }
      ]
    }],
    deriveIdea: (_idea, settings) => {
      const levels = ((settings.members as Array<{ level?: number }>) ?? []).flatMap(m => m.level === undefined ? [] : [m.level])
      return levels.length ? { levelFrom: Math.min(...levels), levelTo: Math.max(...levels), groupSize: (settings.members as unknown[]).length } : {}
    },
    examples: [{ id: 'ex', title: { en: 'Example', de: 'Beispiel' }, idea: { id: 'drop-me', title: 'Sample', extensions: { crew: { members: [{ name: 'Ann', level: 4 }] } } } }]
  }

  it('normalizes the rows: unknown keys dropped, values coerced, empty rows and surplus rows removed', () => {
    const rows = normalizeWorkshopSettings(crew, { members: [{ name: ' Ann ', role: 'mage', level: 99, extra: 1 }, {}, { role: 'pirate' }, { name: 'Bo' }, { name: 'Cy' }, { name: 'Di' }, 'x'] }).members
    expect(rows).toEqual([{ name: 'Ann', role: 'mage', level: 10 }, { name: 'Bo' }, { name: 'Cy' }])
    expect(normalizeWorkshopSettings(crew, {}).members).toEqual([])
  })

  it('derives levels and size from the rows, and changes nothing without rows', () => {
    const base = checkWorkshopIdea({ title: 'T', levelFrom: 1, levelTo: 2, groupSize: 5, extensions: { crew: { members: [{ level: 3 }, { level: 6 }] } } }, [crew]).idea!
    expect(workshopDerivedIdea(base, [crew])).toMatchObject({ levelFrom: 3, levelTo: 6, groupSize: 2 })
    expect(base).toMatchObject({ levelFrom: 1, levelTo: 2, groupSize: 5 })
    const none = checkWorkshopIdea({ title: 'T', levelFrom: 1, levelTo: 2 }, [crew]).idea!
    expect(workshopDerivedIdea(none, [crew])).toEqual(none)
  })

  it('lists examples by language and makes a new idea from one, without its id', () => {
    expect(workshopExamples([crew], 'de').map(e => e.title)).toEqual(['Beispiel'])
    const idea = ideaFromExample(workshopExamples([crew])[0]!, [crew])!
    expect(idea.title).toBe('Sample')
    expect(idea.id).toBeUndefined()
    expect(idea.extensions.crew).toEqual({ members: [{ name: 'Ann', level: 4 }] })
  })
})

describe('workshopOptionPrompt and optionsSectionTitle', () => {
  const settings = [{ key: 'tone', label: 'Tone', kind: 'choice' as const, default: 'grim', options: [{ value: 'grim', label: 'Grim', prompt: 'Keep it grim.' }, { value: 'light', label: 'Light' }] }]

  it('gives the sentence of the chosen option and nothing for an option without one or an unknown key', () => {
    expect(workshopOptionPrompt(settings, 'tone', 'grim')).toBe('Keep it grim.')
    expect(workshopOptionPrompt(settings, 'tone', 'light')).toBe('')
    expect(workshopOptionPrompt(settings, 'other', 'grim')).toBe('')
  })

  it('adds the chosen sentences as one section when the ruleset names its title', () => {
    const ruleset: WorkshopRuleset = { id: 'tone', label: 'Tone', settings, optionsSectionTitle: { en: 'Style', de: 'Stil' } }
    const idea = normalizeIdea({ title: 'T', premise: 'P', extensions: { tone: { tone: 'grim' } } })
    expect(workshopPromptSections(idea, [ruleset])).toEqual([{ title: 'Style', body: '- Keep it grim.' }])
    expect(workshopPromptSections(idea, [ruleset], 'de')[0]!.title).toBe('Stil')
    expect(workshopPromptSections(normalizeIdea({ title: 'T', premise: 'P', extensions: { tone: { tone: 'light' } } }), [ruleset])).toEqual([])
    expect(workshopPromptSections(idea, [{ ...ruleset, optionsSectionTitle: undefined }])).toEqual([])
  })
})

describe('conditions on multi-choice settings and empty translations', () => {
  it('holds when any chosen value is wanted', () => {
    expect(workshopConditionHolds({ setting: 'peoples', is: ['elf'] }, { peoples: ['human', 'elf'] })).toBe(true)
    expect(workshopConditionHolds({ setting: 'peoples', is: ['elf'] }, { peoples: ['human'] })).toBe(false)
    expect(workshopConditionHolds({ setting: 'mode', is: ['a'] }, { mode: 'a' })).toBe(true)
  })

  it('falls back to English for an empty translation', () => {
    expect(localized({ en: 'Plot', de: '' }, 'de')).toBe('Plot')
  })
})
