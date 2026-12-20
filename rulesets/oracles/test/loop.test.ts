// the whole loop on a ruleset that is shaped differently from the SRD ruleset: no creatures, no stat blocks, no
// rules values, a settlement and people from oracles. Facts from the generators, the prompt, a stand-in for the AI's
// answer (built by code from the rolled facts, with one slip put in by hand: it is NOT a model's answer), the check, the
// correction prompt, the corrected answer. The imports of the story format and the prompt kit come from the workspace's
// root, as in the SRD package's walkthrough.
import { createRng, npcGenerator, runGenerator } from '@sfxcode/quillmancer-generators'
import { correctionPrompt, joinBlocks, section } from '@sfxcode/quillmancer-prompt-kit'
import { checkDraft, checkIdea, describeFormat, readDraft, storySchema } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import { createOraclesRuleset, ORACLES_ATTRIBUTION, settlementOracleGenerator, sparkGenerator } from '../src'

const ruleset = createOraclesRuleset()
const rng = createRng('ashen-road')

const { idea, findings: ideaFindings } = checkIdea({
  title: 'The Ashen Road',
  premise: 'A road settlement is losing its travellers; someone there knows why.',
  tone: ['bleak', 'tense'],
  levelFrom: 1,
  levelTo: 1,
  sessions: 1
})
const settlement = runGenerator(settlementOracleGenerator, { naming: 'quick' }, { ruleset, rng })
const people = Array.from({ length: 3 }, () => runGenerator(npcGenerator, { people: 'ironlander', traitCount: 2 }, { ruleset, rng }))
const spark = runGenerator(sparkGenerator, {}, { ruleset, rng })

const facts = [
  `Settlement: ${settlement.name}; trouble: ${settlement.troubles.join('; ')}`,
  ...people.map(p => `Person (use this name): ${p.name}, ${p.role.text.toLowerCase()}; ${p.traits.map(t => t.text.toLowerCase()).join(', ')}; wants to ${p.want.text.toLowerCase()}`),
  `Spark: ${spark.action} / ${spark.theme}`
]

// The core spec only: no extension, no external prefix, no creature list
const prompt = joinBlocks([
  section('Task', `Write the campaign "${idea!.title}" for a short first session: ${idea!.premise}`),
  section('Use these facts', facts.map(f => `- ${f}`).join('\n')),
  describeFormat(),
  'Answer with the JSON object only.'
])

// A stand-in for what an AI might write from these facts: the rolled people become npc entries under their names
function standIn(slip: boolean): string {
  const refs = people.map((_, i) => `npc:person-${i + 1}`)
  return JSON.stringify({
    format: 'quillmancer/story',
    version: 1,
    campaign: { name: idea!.title, description: idea!.premise },
    entries: [
      { ref: 'adventure:ashen-road', type: 'adventure', name: idea!.title },
      { ref: 'place:settlement', type: 'place', name: settlement.name, description: `Trouble here: ${settlement.troubles[0]}`, links: refs.map(target => ({ target, role: 'lives' })) },
      ...people.map((p, i) => ({
        ref: refs[i], type: 'npc', name: p.name, description: `${p.role.text}. ${p.traits.map(t => t.text).join(', ')}. Wants to ${p.want.text.toLowerCase()}.`,
        links: [{ target: slip && i === 0 ? settlement.name : 'place:settlement', role: 'works' }]
      })),
      { ref: 'secret:cause', type: 'secret', name: 'Why the travellers vanish', links: [] }
    ],
    encounters: [{ ref: 'enc:road-ambush', name: 'The road at dusk', place: 'place:settlement', difficulty: 'medium', participants: [{ target: refs[1] }], notes: `A sign of the trouble: ${spark.action} ${spark.theme}.` }],
    sessions: [{ number: 1, title: 'Arrival', sections: { opening: { text: `The party reaches @[place:settlement].`, links: ['place:settlement', 'enc:road-ambush'] } } }]
  })
}

describe('the loop on the oracle ruleset ', () => {
  it('turns an idea into facts and a prompt without any creature or rules value', () => {
    expect(idea).toBeDefined()
    expect(ideaFindings.filter(f => f.level === 'error')).toEqual([])
    expect(facts).toHaveLength(5)
    expect(prompt).toContain(settlement.name)
    for (const p of people) expect(prompt).toContain(p.name)
    // The format description holds no external prefix: nothing in the prompt asks for a creature or a stat block
    expect(prompt.toLowerCase()).not.toContain('creature')
    expect(prompt.toLowerCase()).not.toContain('statblock')
  })

  it('checks a clean answer without findings except the few clues of the one secret', () => {
    const read = readDraft(standIn(false))
    expect(read.findings).toEqual([])
    const result = checkDraft(read.data!)
    expect(result.findings.filter(f => f.level === 'error')).toEqual([])
    expect(result.findings.map(f => f.code)).toEqual(['fewClues'])
  })

  it('finds a link by name, gives the path to the correction prompt and passes after the fix', () => {
    const slipped = checkDraft(readDraft(standIn(true)).data!)
    const errors = slipped.findings.filter(f => f.level === 'error')
    expect(errors.map(f => `${f.code} ${f.path}`)).toEqual(['unknownRef entries[2].links[0].target'])
    const correction = correctionPrompt({ errors: errors.map(f => ({ path: f.path, text: `Unknown ref "${settlement.name}".` })) })
    expect(correction).toContain('entries[2].links[0].target')
    expect(checkDraft(readDraft(standIn(false)).data!).findings.filter(f => f.level === 'error')).toEqual([])
  })

  it('keeps every rolled name in the draft and fits the schema of the core', () => {
    const draft = readDraft(standIn(false)).data!
    const names = (draft.entries as { type: string, name: string }[]).filter(e => e.type === 'npc').map(e => e.name)
    expect(names.sort()).toEqual(people.map(p => p.name).sort())
    expect(storySchema().$id).toContain('story')
  })

  it('carries the attribution of the data it used', () => {
    expect(ORACLES_ATTRIBUTION).toContain('Ironsworn')
  })

  it('gives the same facts for the same seed', () => {
    const again = createRng('ashen-road')
    expect(runGenerator(settlementOracleGenerator, { naming: 'quick' }, { ruleset, rng: again }).name).toBe(settlement.name)
  })
})
