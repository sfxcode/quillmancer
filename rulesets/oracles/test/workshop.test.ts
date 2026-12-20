import { checkWorkshopIdea, workshopCompleteness, workshopPromptSections } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import { oraclesWorkshop } from '../src/index.ts'

const workshop = oraclesWorkshop()
const idea = (extra: Record<string, unknown> = {}) => checkWorkshopIdea({ id: 'idea-1', title: 'Cold Tide', premise: 'A ship in the ice.', ...extra }, [workshop]).idea!

describe('oraclesWorkshop', () => {
  it('uses the id of the oracle ruleset and defaults to the Ironlanders', () => {
    expect(workshop.id).toBe('ironsworn-oracles')
    expect(idea().extensions['ironsworn-oracles']).toEqual({ peoples: ['ironlander'] })
  })

  it('shows name examples per chosen people, the same ones for the same idea', () => {
    const chosen = idea({ extensions: { 'ironsworn-oracles': { peoples: ['elf', 'troll', 'dragon'] } } })
    const [section] = workshopPromptSections(chosen, [workshop])
    expect(section?.title).toBe('Name styles (Ironsworn oracles)')
    expect(section?.body).toMatch(/- Elves: (\S+, ){5}\S+\n- Trolls: (\S+, ){5}\S+$/)
    expect(workshopPromptSections(chosen, [workshop])).toEqual([section])
    expect(workshopPromptSections({ ...chosen, id: 'idea-2' }, [workshop])[0]?.body).not.toBe(section?.body)
  })

  it('adds nothing when no people is chosen', () => {
    expect(workshopPromptSections(idea({ extensions: { 'ironsworn-oracles': { peoples: [] } } }), [workshop])).toEqual([])
  })
})

describe('oraclesWorkshop completeness', () => {
  it('rates an empty idea none, a titled idea with a premise minimum, and an idea with the oracle questions optimum', () => {
    expect(workshopCompleteness(checkWorkshopIdea({}, [workshop]).idea!, [workshop]).level).toBe('none')
    const basic = workshopCompleteness(idea(), [workshop])
    expect(basic.level).toBe('minimum')
    expect(basic.next).toEqual({ level: 'optimum', missing: ['oracle-questions'] })
    const full = workshopCompleteness(idea({ blocks: [{ key: 'oracle-questions', title: 'Questions', text: 'Who is the stranger?' }] }), [workshop])
    expect(full.level).toBe('optimum')
    expect(full.next).toBeUndefined()
  })
})
