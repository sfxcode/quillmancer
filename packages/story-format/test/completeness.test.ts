import { describe, expect, it } from 'vitest'
import type { WorkshopRuleset } from '../src'
import { NEUTRAL_WORKSHOP, normalizeIdea, workshopCompleteness } from '../src'

const block = (key: string, tier?: 'minimum' | 'medium') => ({ key, title: key, ...(tier ? { tier } : {}) })
const ruleset: WorkshopRuleset = {
  ...NEUTRAL_WORKSHOP,
  id: 'test',
  blocks: [block('a', 'minimum'), block('m1', 'medium'), block('m2', 'medium'), block('m3', 'medium'), block('m4', 'medium'), block('x1'), block('x2'), block('x3'), block('x4')]
}
const idea = (filled: string[], title = 'T', premise = 'P') =>
  normalizeIdea({ title, premise, blocks: filled.map(key => ({ key, title: key, text: 'text' })) })

describe('workshopCompleteness', () => {
  it('is empty without title and premise', () => {
    const r = workshopCompleteness(idea([], '', ''), [ruleset])
    expect(r.level).toBe('none')
    expect(r.next).toEqual({ level: 'minimum', missing: ['title', 'premise', 'a'] })
  })

  it('reaches the minimum with title, premise and the minimum blocks', () => {
    expect(workshopCompleteness(idea([]), [ruleset]).level).toBe('none')
    const r = workshopCompleteness(idea(['a']), [ruleset])
    expect(r.level).toBe('minimum')
    expect(r.next?.level).toBe('medium')
  })

  it('needs 3 of 4 medium blocks for medium, then half of the extras for optimum', () => {
    expect(workshopCompleteness(idea(['a', 'm1', 'm2']), [ruleset]).level).toBe('minimum')
    expect(workshopCompleteness(idea(['a', 'm1', 'm2', 'm3']), [ruleset]).level).toBe('medium')
    expect(workshopCompleteness(idea(['a', 'm1', 'm2', 'm3', 'x1']), [ruleset]).level).toBe('medium')
    const top = workshopCompleteness(idea(['a', 'm1', 'm2', 'm3', 'x1', 'x2']), [ruleset])
    expect(top.level).toBe('optimum')
    expect(top.next).toBeUndefined()
  })

  it('does not skip a step: extras without the medium blocks stay at the minimum', () => {
    expect(workshopCompleteness(idea(['a', 'x1', 'x2', 'x3', 'x4']), [ruleset]).level).toBe('minimum')
  })

  it('counts a tier without blocks as reached', () => {
    const plain: WorkshopRuleset = { ...NEUTRAL_WORKSHOP, id: 'plain', blocks: [] }
    expect(workshopCompleteness(idea([]), [plain]).level).toBe('optimum')
    expect(workshopCompleteness(idea([], '', ''), [plain]).level).toBe('none')
  })

  it('skips a tier without blocks instead of naming it', () => {
    const extras: WorkshopRuleset = { ...NEUTRAL_WORKSHOP, id: 'extras', blocks: [block('x1'), block('x2')] }
    const r = workshopCompleteness(idea([]), [extras])
    expect(r.level).toBe('minimum')
    expect(r.next).toEqual({ level: 'optimum', missing: ['x1', 'x2'] })
    expect(workshopCompleteness(idea(['x1']), [extras]).level).toBe('optimum')
  })

  it('ignores blocks that are not offered and text of whitespace only', () => {
    const conditional: WorkshopRuleset = { ...ruleset, blocks: [...ruleset.blocks!, { key: 'only', title: 'only', tier: 'minimum', when: { setting: 'nope' } }] }
    expect(workshopCompleteness(idea(['a']), [conditional]).level).toBe('minimum')
    expect(workshopCompleteness(normalizeIdea({ title: 'T', premise: 'P', blocks: [{ key: 'a', title: 'a', text: '  ' }] }), [ruleset]).level).toBe('none')
  })
})

describe('the neutral workshop', () => {
  it('rates with its own tiers: places and plot for the minimum, four of five medium blocks, half of the extras', () => {
    const filled = (keys: string[]) => normalizeIdea({ title: 'T', premise: 'P', blocks: keys.map(key => ({ key, title: key, text: 'text' })) })
    const level = (keys: string[]) => workshopCompleteness(filled(keys), [NEUTRAL_WORKSHOP]).level
    expect(level([])).toBe('none')
    expect(level(['plot', 'places'])).toBe('minimum')
    expect(level(['plot', 'places', 'background', 'opponents', 'goal', 'people'])).toBe('medium')
    expect(level(['plot', 'places', 'background', 'opponents', 'goal', 'people', 'secrets', 'twists', 'timeline'])).toBe('optimum')
  })
})
