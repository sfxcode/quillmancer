import { describe, expect, it } from 'vitest'
import { checkConformance, checkEncounterRules, createRegistry, createRng, encounterGenerator, NEUTRAL, NEUTRAL_CREATURES, NEUTRAL_ENCOUNTERS, rerollEncounterPart, rollEncounter, runGenerator } from '../src'
import type { Encounter, EncounterInput, EncounterRules, NeutralCreature } from '../src'

const INPUTS: EncounterInput[] = [
  { level: 1, danger: 'low', partySize: 4, place: 'road' },
  { level: 3, danger: 'moderate', partySize: 4, place: 'woods' },
  { level: 5, danger: 'high', partySize: 5, place: 'ruins' },
  { level: 8, danger: 'moderate', partySize: 3, place: 'hills' },
  { level: 4, danger: 'moderate', partySize: 4 }
]

const roll = (input: EncounterInput, seed: number | string, rules: EncounterRules<NeutralCreature> = NEUTRAL_ENCOUNTERS): Encounter => rollEncounter(input, rules, createRng(seed), { id: 'e' })

describe('the neutral encounter rules', () => {
  it('pass the conformance checks', () => {
    expect(checkConformance(NEUTRAL, [encounterGenerator], { 'encounter.roll': INPUTS })).toEqual([])
    expect(checkEncounterRules(NEUTRAL, INPUTS)).toEqual([])
  })

  it('keep the budget and come from the place', () => {
    for (const input of INPUTS) {
      for (let seed = 1; seed <= 60; seed++) {
        const e = roll(input, seed)
        const budget = e.budget!
        expect(e.spent!, `${input.level}/${seed}`).toBeLessThanOrEqual(budget * 1.15 + 1e-9)
        for (const k of e.creatures) {
          const c = NEUTRAL_CREATURES.find(x => x.id === k.id)!
          if (input.place) expect(c.places).toContain(input.place)
          expect(k.count).toBeGreaterThanOrEqual(1)
        }
        expect(new Set(e.creatures.map(k => k.id)).size).toBe(e.creatures.length)
      }
    }
  })

  it('give the same encounter for the same seed and another for another', () => {
    expect(roll(INPUTS[1]!, 'a')).toEqual(roll(INPUTS[1]!, 'a'))
    const many = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(roll(INPUTS[1]!, i).creatures)))
    expect(many.size).toBeGreaterThan(5)
  })

  it('run as the generator `encounter.roll` with ids from the run', () => {
    const a = runGenerator(encounterGenerator, INPUTS[1]!, { ruleset: NEUTRAL, seed: 'x' })
    expect(runGenerator(encounterGenerator, INPUTS[1]!, { ruleset: NEUTRAL, seed: 'x' })).toEqual(a)
    expect(a.id).toMatch(/^[0-9a-z]{8}$/)
    expect(createRegistry([encounterGenerator]).runnable(NEUTRAL)).toEqual(['encounter.roll'])
  })

  it('let a leader bring followers only and a solo come alone', () => {
    const kinds = new Set<string>()
    for (let seed = 1; seed <= 200; seed++) {
      const e = roll({ level: 6, danger: 'high', partySize: 5, place: 'ruins' }, seed)
      const lead = NEUTRAL_CREATURES.find(c => c.id === e.creatures[0]!.id)!
      if (lead.role === 'solo') expect(e.creatures).toHaveLength(1)
      if (lead.role === 'leader') for (const k of e.creatures.slice(1)) expect(NEUTRAL_CREATURES.find(c => c.id === k.id)!.role).toBe('follower')
      kinds.add(`${lead.role}:${e.creatures.length > 1}`)
    }
    expect(kinds.has('leader:true')).toBe(true)
  })

  it('return an empty encounter with a reason when nothing fits', () => {
    const e = roll({ level: 1, danger: 'low', partySize: 4, place: 'sea' }, 1)
    expect(e.creatures).toEqual([])
    expect(e.reasons).toEqual(['none-fit'])
    // a budget too small for the cheapest candidate
    const tiny = roll({ level: 1, danger: 'low', partySize: 1, place: 'road' }, 1, { ...NEUTRAL_ENCOUNTERS, budget: () => 1 })
    expect(tiny.creatures).toEqual([])
    expect(tiny.reasons).toEqual(['over-budget'])
  })
})

describe('rules without a budget', () => {
  const dice: EncounterRules<NeutralCreature> = { ...NEUTRAL_ENCOUNTERS, cost: undefined, budget: undefined }

  it('use the count rule alone and have no budget or spent', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const e = roll(INPUTS[2]!, seed, dice)
      expect(e.budget).toBeUndefined()
      expect(e.spent).toBeUndefined()
      expect(e.creatures[0]!.cost).toBeUndefined()
      const lead = NEUTRAL_CREATURES.find(c => c.id === e.creatures[0]!.id)!
      if (lead.role !== 'leader') expect(e.creatures).toHaveLength(1)
      else expect(e.creatures.length).toBeLessThanOrEqual(2)
    }
  })

  it('draw one hook even without hooks, so the creatures stay the same', () => {
    const without = { ...dice, hooks: undefined }
    for (let seed = 1; seed <= 20; seed++) {
      const a = roll(INPUTS[1]!, seed, dice)
      const b = roll(INPUTS[1]!, seed, without)
      expect(b.creatures).toEqual(a.creatures)
      expect(b.hook).toBeUndefined()
    }
  })
})

describe('rerolling one part', () => {
  const input = INPUTS[2]!
  const seed = (() => {
    for (let s = 1; s < 500; s++) if (roll(input, s).creatures.length > 1) return s
    throw new Error('no encounter with followers')
  })()
  const original = roll(input, seed)
  const again = (part: 'creature' | 'count' | 'hook', s: number) => rerollEncounterPart(original, part, input, NEUTRAL_ENCOUNTERS, createRng(s))

  it('a hook keeps the creatures', () => {
    for (let s = 1; s <= 10; s++) expect(again('hook', s).creatures).toEqual(original.creatures)
  })

  it('a count keeps the kinds and the followers and the budget', () => {
    for (let s = 1; s <= 20; s++) {
      const next = again('count', s)
      expect(next.id).toBe(original.id)
      expect(next.creatures.map(k => k.id)).toEqual(original.creatures.map(k => k.id))
      expect(next.creatures.slice(1)).toEqual(original.creatures.slice(1))
      expect(next.spent!).toBeLessThanOrEqual(next.budget! * 1.15 + 1e-9)
      expect(next.hook).toBe(original.hook)
    }
  })

  it('a creature replaces the lead and keeps the followers', () => {
    let changed = 0
    for (let s = 1; s <= 20; s++) {
      const next = again('creature', s)
      expect(next.creatures.slice(1)).toEqual(original.creatures.slice(1))
      expect(next.spent!).toBeLessThanOrEqual(next.budget! * 1.15 + 1e-9)
      if (next.creatures[0]!.id !== original.creatures[0]!.id) changed++
    }
    expect(changed).toBe(20)
  })

  it('leaves an encounter alone when a creature is not among the candidates', () => {
    expect(rerollEncounterPart(original, 'count', { ...input, place: 'sea' }, NEUTRAL_ENCOUNTERS, createRng(1))).toBe(original)
  })
})
