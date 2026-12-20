import type { WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { ideaSkeleton, NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import { readWorkshopAnswer } from '../src/answer'
import { blankIdea } from '../src/editor'

const rulesets: readonly WorkshopRuleset[] = [NEUTRAL_WORKSHOP]
const idea = { ...blankIdea(rulesets), id: 'idea-1', title: 'Reeds', sessions: 2 }
const valid = () => ({
  ...ideaSkeleton(idea),
  sessions: [{ number: 1, title: 'Arrival', adventure: 'adventure:main', sections: {} }, { number: 2, title: 'The Mill', adventure: 'adventure:main', sections: {} }],
  campaign: { name: 'Reeds', description: 'GM text', playerDescription: 'Player text' },
  entries: [
    { ref: 'adventure:main', type: 'adventure', name: 'Reeds', fields: {}, description: 'A marsh.' },
    { ref: 'place:mill', type: 'place', name: 'The Mill', fields: {}, description: 'Old.' }
  ]
})

describe('readWorkshopAnswer', () => {
  it('takes a valid answer inside a code fence and text', () => {
    const answer = readWorkshopAnswer(`Here you go:\n\`\`\`json\n${JSON.stringify(valid())}\n\`\`\`\nEnjoy!`, rulesets)
    expect(answer.draft?.entries).toHaveLength(2)
    expect(answer.errors).toBe(0)
    expect(answer.correction).toBe('')
    expect(answer.truncated).toBe(false)
  })

  it('turns errors into a correction request with the JSON path', () => {
    const broken = valid()
    broken.entries.push({ ref: 'place:mill', type: 'place', name: 'Copy', fields: {}, description: '' })
    const answer = readWorkshopAnswer(JSON.stringify(broken), rulesets)
    expect(answer.draft).toBeUndefined()
    expect(answer.errors).toBeGreaterThan(0)
    expect(answer.correction).toContain('entries[2]')
    expect(readWorkshopAnswer(JSON.stringify(broken), rulesets, 'de').correction).toContain('entries[2]')
  })

  it('recognises a cut-off answer and asks to continue', () => {
    const text = JSON.stringify(valid())
    const answer = readWorkshopAnswer(text.slice(0, text.length - 40), rulesets)
    expect(answer.truncated).toBe(true)
    expect(answer.draft).toBeUndefined()
    expect(answer.correction.toLowerCase()).toContain('continue')
  })

  it('reports text without JSON as an error', () => {
    const answer = readWorkshopAnswer('Sorry, I cannot do that.', rulesets)
    expect(answer.errors).toBe(1)
    expect(answer.draft).toBeUndefined()
  })
})

describe('readWorkshopAnswer with a ruleset check', () => {
  const zoo: WorkshopRuleset = {
    id: 'zoo',
    label: 'Zoo',
    checkStory: draft => ({
      lines: draft.entries.some(e => e.name === 'Odd') ? [{ level: 'hint', path: 'entries[1].name', text: 'Odd is a strange name.' }] : [],
      names: draft.entries.some(e => e.name === 'Gobln') ? [{ path: 'entries[1].name', input: 'Gobln', label: 'creature', candidates: ['Goblin', 'Hobgoblin'] }] : []
    })
  }
  const named = (name: string) => ({ ...valid(), entries: [valid().entries[0]!, { ref: 'npc:x', type: 'npc', name, fields: {}, description: '' }] })

  it('adds the hints of the ruleset and still accepts the draft', () => {
    const answer = readWorkshopAnswer(JSON.stringify(named('Odd')), [NEUTRAL_WORKSHOP, zoo])
    expect(answer.draft).toBeDefined()
    expect(answer.hints).toBe(1)
    expect(answer.lines.at(-1)?.text).toBe('Odd is a strange name.')
  })

  it('withholds the draft for an unknown name and offers the candidates in the correction', () => {
    const answer = readWorkshopAnswer(JSON.stringify(named('Gobln')), [NEUTRAL_WORKSHOP, zoo])
    expect(answer.draft).toBeUndefined()
    expect(answer.errors).toBe(1)
    expect(answer.names).toHaveLength(1)
    expect(answer.correction).toContain('Gobln')
    expect(answer.correction).toContain('Goblin, Hobgoblin')
  })

  it('does not run the check of a ruleset that is not chosen', () => {
    expect(readWorkshopAnswer(JSON.stringify(named('Gobln')), [NEUTRAL_WORKSHOP]).draft).toBeDefined()
  })
})
