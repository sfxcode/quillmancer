// a campaign draft built only from free sources. Facts from the oracle ruleset, the story-only prompt (core spec and
// the story-only block), a stand-in for the AI's answer (built by code, NOT a model's answer), the story-only check with
// no ruleset loaded, and the credits added from the package's attribution.
import { createRng, npcGenerator, runGenerator } from '@sfxcode/quillmancer-generators'
import { joinBlocks, section, storyOnlySection } from '@sfxcode/quillmancer-prompt-kit'
import { attachCredits, checkStoryOnlyDraft, CREDITS_REF, describeStoryOnly, readDraft } from '@sfxcode/quillmancer-story-format'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createOraclesRuleset, ORACLES_ATTRIBUTION, ORACLES_CREDIT, placeOracleGenerator, settlementOracleGenerator, sparkGenerator } from '../src'

const ruleset = createOraclesRuleset()
const rng = createRng('story-only-ford')
const settlement = runGenerator(settlementOracleGenerator, { naming: 'quick' }, { ruleset, rng })
const place = runGenerator(placeOracleGenerator, {}, { ruleset, rng })
const people = Array.from({ length: 3 }, () => runGenerator(npcGenerator, { people: 'ironlander', traitCount: 2 }, { ruleset, rng }))
const spark = runGenerator(sparkGenerator, {}, { ruleset, rng })

const facts = [
  `Settlement: ${settlement.name}; trouble: ${settlement.troubles.join('; ')}`,
  `Nearby place: ${place.location}`,
  ...people.map(p => `Person (use this name): ${p.name}, ${p.role.text.toLowerCase()}`),
  `Turning point: ${spark.action} / ${spark.theme}`
]
const prompt = joinBlocks([
  section('Task', 'Write a short story-only campaign for one session.'),
  section('Use these facts', facts.map(f => `- ${f}`).join('\n')),
  storyOnlySection(),
  describeStoryOnly(),
  'Answer with the JSON object only.'
])

function standIn(extra: Record<string, unknown> = {}): string {
  const refs = people.map((_, i) => `npc:person-${i + 1}`)
  const clue = () => ({ target: 'secret:cause', role: 'clue' })
  return JSON.stringify({
    format: 'quillmancer/story',
    version: 1,
    campaign: { name: 'The Ford', description: 'A crossing where people go missing.' },
    entries: [
      { ref: 'adventure:ford', type: 'adventure', name: 'The Ford' },
      { ref: 'place:settlement', type: 'place', name: settlement.name, description: settlement.troubles[0], links: refs.map(target => ({ target, role: 'lives' })) },
      ...people.map((p, i) => ({ ref: refs[i], type: 'npc', name: p.name, description: p.role.text, links: [clue()] })),
      { ref: 'secret:cause', type: 'secret', name: 'What took them' }
    ],
    encounters: [{ ref: 'enc:night-crossing', name: 'The crossing at night', place: 'place:settlement', notes: `A band of smugglers waits. ${spark.action} ${spark.theme}.` }],
    sessions: [{ number: 1, title: 'Arrival', sections: { opening: { text: 'The party reaches @[place:settlement].', links: ['place:settlement', 'enc:night-crossing'] } } }],
    ...extra
  })
}

describe('the story-only loop on free sources ', () => {
  it('builds a prompt with the facts, the story-only block and no creature or rules ask', () => {
    for (const p of people) expect(prompt).toContain(p.name)
    expect(prompt).toContain('Story only')
    expect(prompt.toLowerCase()).not.toContain('creature:')
  })

  it('passes the check with no ruleset loaded and nothing outside the profile', () => {
    const read = readDraft(standIn())
    expect(read.findings).toEqual([])
    const result = checkStoryOnlyDraft(read.data!)
    expect(result.findings.filter(f => f.level === 'error')).toEqual([])
    expect(result.outside).toEqual([])
  })

  it('reports what lies outside the profile', () => {
    const data = readDraft(standIn({ extensions: ['srd'], encounters: [{ ref: 'enc:a', name: 'A', rules: { creatures: [] } }] })).data!
    const result = checkStoryOnlyDraft(data)
    expect(result.outside.map(o => o.what)).toEqual(['extensions', 'rules'])
  })

  it('attaches the credits of the source from the attribution file, once', () => {
    const draft = checkStoryOnlyDraft(readDraft(standIn()).data!).draft!
    const credited = attachCredits(draft, [ORACLES_CREDIT])
    const entry = credited.entries.find(e => e.ref === CREDITS_REF)!
    expect(entry.type).toBe('note')
    expect(entry.description).toContain(ORACLES_ATTRIBUTION)
    expect(readFileSync(new URL('../ATTRIBUTION.md', import.meta.url), 'utf8')).toContain(ORACLES_ATTRIBUTION)
    expect(attachCredits(credited, [ORACLES_CREDIT]).entries.filter(e => e.ref === CREDITS_REF)).toHaveLength(1)
    // The credited draft still passes the check
    expect(checkStoryOnlyDraft(credited as unknown as Record<string, unknown>).findings.filter(f => f.level === 'error')).toEqual([])
  })
})
