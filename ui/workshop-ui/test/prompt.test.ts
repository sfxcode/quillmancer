import type { WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import { blankIdea, setBlockText } from '../src/editor'
import { buildPrompt, openPoints, promptFileName } from '../src/prompt'

// A tiny invented system with settings, blocks, a prompt section and story fields
const glass: WorkshopRuleset = {
  id: 'glass',
  label: 'Glass Coast',
  levels: [1, 10],
  settings: [{ key: 'region', label: 'Region', kind: 'choice', options: [{ value: 'marsh', label: 'Marsh' }, { value: 'coast', label: 'Coast' }], default: 'marsh' }],
  blocks: [{ key: 'tides', title: 'Tides' }],
  promptSections: ({ settings, locale }) => [{ title: locale === 'de' ? 'Region (de)' : 'Region', body: `- ${settings.region}` }],
  story: { spec: { fields: { place: [{ key: 'tide', description: 'one of: low, high' }] }, externalPrefixes: { creature: 'a creature of the catalogue, exact name' } }, check: { externalPrefixes: ['creature'] } }
}

function filled(rulesets: readonly WorkshopRuleset[]) {
  const idea = blankIdea(rulesets)
  Object.assign(idea, {
    id: 'idea-1', title: 'The Reed Wraith', premise: 'Something old walks the reeds at night.', setting: 'A marsh village', tone: ['eerie', 'grounded'],
    levelFrom: 1, levelTo: 3, groupSize: 4, sessions: 3, hoursFrom: 4, hoursTo: 6, detail: 'detailed', lethality: 'hard', reward: 'generous',
    fixedNames: ['Saltmere'], wantedCreatures: [{ name: 'Reed Wraith', role: 'main opponent', count: 1 }]
  })
  setBlockText(idea, 'plot', 'The group follows the lights to the old causeway.', 'Plot')
  setBlockText(idea, 'background', 'The wraith is the village founder.', 'Background', true)
  return idea
}

describe('buildPrompt (golden)', () => {
  it('neutral, English', async () => {
    await expect(buildPrompt(filled([NEUTRAL_WORKSHOP]), [NEUTRAL_WORKSHOP])).toMatchFileSnapshot('golden/neutral.en.md')
  })
  it('neutral, German', async () => {
    await expect(buildPrompt(filled([NEUTRAL_WORKSHOP]), [NEUTRAL_WORKSHOP], { locale: 'de' })).toMatchFileSnapshot('golden/neutral.de.md')
  })
  it('a system with settings and story fields, English', async () => {
    await expect(buildPrompt(filled([NEUTRAL_WORKSHOP, glass]), [NEUTRAL_WORKSHOP, glass])).toMatchFileSnapshot('golden/glass.en.md')
  })
  it('a system with settings and story fields, German', async () => {
    await expect(buildPrompt(filled([NEUTRAL_WORKSHOP, glass]), [NEUTRAL_WORKSHOP, glass], { locale: 'de' })).toMatchFileSnapshot('golden/glass.de.md')
  })
})

describe('buildPrompt', () => {
  it('leaves out what is empty and lists the open points', () => {
    const prompt = buildPrompt(blankIdea([NEUTRAL_WORKSHOP]), [NEUTRAL_WORKSHOP])
    expect(prompt).not.toContain('## Building blocks')
    expect(prompt).not.toContain('## Wanted creatures')
    expect(prompt).toContain('## Open points')
    expect(prompt).toContain('- a title')
  })

  it('has no open points for a complete idea and keeps GM background apart', () => {
    const idea = filled([NEUTRAL_WORKSHOP])
    expect(openPoints(idea)).toEqual([])
    const prompt = buildPrompt(idea, [NEUTRAL_WORKSHOP])
    expect(prompt).not.toContain('## Open points')
    expect(prompt.indexOf('### Plot')).toBeLessThan(prompt.indexOf('Background for the game master'))
    expect(prompt.indexOf('Background for the game master')).toBeLessThan(prompt.indexOf('### Background'))
  })

  it('names the idea in the skeleton and the extension in the envelope', () => {
    const prompt = buildPrompt(filled([glass]), [glass])
    expect(prompt).toContain('"idea": "idea-1"')
    expect(prompt).toContain('"extensions": [\n  "glass"\n ]')
  })
})

describe('promptFileName', () => {
  it('makes a safe file name', () => {
    expect(promptFileName(filled([NEUTRAL_WORKSHOP]))).toBe('the-reed-wraith.md')
    expect(promptFileName(blankIdea([NEUTRAL_WORKSHOP]), 'json')).toBe('campaign-idea.json')
    expect(promptFileName({ ...blankIdea([NEUTRAL_WORKSHOP]), title: '\u00C4u\u00DFere  M\u00E4chte!' })).toBe('aeussere-maechte.md')
  })

  it('uses the prompt title of a block when it has one', () => {
    const titled: WorkshopRuleset = { id: 'titled', label: 'T', blocks: [{ key: 'pitch', title: 'Pitch', promptTitle: { en: 'Pitch (players may read it)', de: 'Pitch (players, de)' } }] }
    const idea = blankIdea([titled])
    setBlockText(idea, 'pitch', 'Bells ring.', 'Pitch')
    expect(buildPrompt(idea, [titled])).toContain('### Pitch (players may read it)')
    expect(buildPrompt(idea, [titled], { locale: 'de' })).toContain('### Pitch (players, de)')
  })

  it('builds the prompt from the levels and size a system derives from its settings', () => {
    const crew: WorkshopRuleset = {
      id: 'crew',
      label: 'Crew',
      levels: [1, 10],
      settings: [{ key: 'members', label: 'Members', kind: 'list', fields: [{ key: 'level', label: 'Level', kind: 'number' }] }],
      deriveIdea: (_idea, settings) => {
        const levels = (settings.members as Array<{ level?: number }>).flatMap(m => m.level === undefined ? [] : [m.level])
        return levels.length ? { levelFrom: Math.min(...levels), levelTo: Math.max(...levels), groupSize: levels.length } : {}
      }
    }
    const idea = blankIdea([crew])
    idea.extensions.crew = { members: [{ level: 4 }, { level: 7 }, { level: 5 }] }
    const prompt = buildPrompt(idea, [crew])
    expect(prompt).toContain('4 to 7')
    expect(prompt).toContain('3 players')
    expect(idea.levelFrom).toBe(1)
  })
})
