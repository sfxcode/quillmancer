import { oraclesWorkshop } from '@sfxcode/quillmancer-ruleset-oracles'
import { srdCreatureNames, srdWorkshop } from '@sfxcode/quillmancer-ruleset-srd'
import { ideaSkeleton, NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import type { StoryIdea, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import { readWorkshopAnswer } from '../src/answer'
import { blankIdea, setBlockText, setSetting } from '../src/editor'
import { buildPrompt } from '../src/prompt'

const srd = srdWorkshop()
const oracles = oraclesWorkshop()
const creature = srdCreatureNames('en')[0]!

function filled(rulesets: readonly WorkshopRuleset[]): StoryIdea {
  const idea = blankIdea(rulesets)
  Object.assign(idea, {
    id: 'idea-1', title: 'The Silent Mill', premise: 'The mill of a marsh village has stopped; a cult hides in its cellar.', setting: 'A marsh village',
    tone: ['eerie', 'hopeful'], levelFrom: 2, levelTo: 3, groupSize: 4, sessions: 2, hoursFrom: 4, hoursTo: 4,
    wantedCreatures: [{ name: creature, role: 'guardian' }], fixedNames: ['Saltmere']
  })
  setBlockText(idea, 'plot', 'The group follows the missing miller.', 'Plot')
  return idea
}

describe('workshop prompts of the free rulesets (golden)', () => {
  it('SRD 5.2.1, English', async () => {
    const idea = filled([NEUTRAL_WORKSHOP, srd])
    setSetting(idea, srd, 'danger', 'high')
    await expect(buildPrompt(idea, [NEUTRAL_WORKSHOP, srd])).toMatchFileSnapshot('golden/srd.en.md')
  })
  it('SRD 5.2.1, German', async () => {
    await expect(buildPrompt(filled([NEUTRAL_WORKSHOP, srd]), [NEUTRAL_WORKSHOP, srd], { locale: 'de' })).toMatchFileSnapshot('golden/srd.de.md')
  })
  it('Ironsworn oracles', async () => {
    const idea = filled([NEUTRAL_WORKSHOP, oracles])
    setSetting(idea, oracles, 'peoples', ['ironlander', 'elf'])
    await expect(buildPrompt(idea, [NEUTRAL_WORKSHOP, oracles])).toMatchFileSnapshot('golden/oracles.en.md')
  })
  it('both rulesets in one prompt keep one format description', () => {
    const prompt = buildPrompt(filled([srd, oracles]), [srd, oracles])
    expect(prompt.match(/^## Format$/gm)).toHaveLength(1)
    expect(prompt).toContain('Rules facts (SRD 5.2.1)')
    expect(prompt).toContain('Name styles (Ironsworn oracles)')
    expect(prompt).toContain('"extensions": [\n  "srd-5.2.1",\n  "ironsworn-oracles"\n ]')
  })
})

describe('reading an answer with the SRD check', () => {
  const idea = filled([srd])
  const answer = (target: string) => JSON.stringify({
    ...ideaSkeleton(idea),
    entries: [
      { ref: 'adventure:main', type: 'adventure', name: 'The Silent Mill', fields: {}, description: 'x' },
      { ref: 'npc:warden', type: 'npc', name: 'Warden', fields: {}, description: 'x', links: [{ target, role: 'enemy' }] }
    ],
    sessions: [{ number: 1, title: 'One', adventure: 'adventure:main', sections: {} }, { number: 2, title: 'Two', adventure: 'adventure:main', sections: {} }]
  })

  it('takes a known creature', () => {
    expect(readWorkshopAnswer(answer(`creature:${creature}`), [srd]).draft).toBeDefined()
  })

  it('asks the AI to choose among candidates for an unknown creature', () => {
    const result = readWorkshopAnswer(answer('creature:Zzyzx Qwertyuiop'), [srd])
    expect(result.draft).toBeUndefined()
    expect(result.names).toHaveLength(1)
    expect(result.correction).toContain('Zzyzx Qwertyuiop')
  })
})
