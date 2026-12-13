import { describe, expect, it } from 'vitest'
import { createRng, NEUTRAL_NAMES, pickHook, rerollEncounterPart, rerollNpcPart, rollEncounter, rollNpc } from '../src'
import type { EncounterRules, NpcRules } from '../src'

describe('pickHook', () => {
  it('draws once with or without hooks, and never past the list', () => {
    let draws = 0
    const rng = () => {
      draws++
      return 0.999999
    }
    expect(pickHook(['a', 'b'], rng)).toBe('b')
    expect(pickHook(undefined, rng)).toBeUndefined()
    expect(pickHook([], rng)).toBeUndefined()
    expect(draws).toBe(3)
  })
})

// Two roles, each with its own traits and secrets, so a reroll of the role must replace them
const rules: NpcRules = {
  roles: () => [{ id: 'smith', text: 'smith' }, { id: 'sage', text: 'sage' }],
  traits: role => (role.id === 'smith'
    ? [{ id: 'smith-1', text: 's1' }, { id: 'smith-2', text: 's2' }, { id: 'smith-3', text: 's3' }]
    : [{ id: 'sage-1', text: 'g1' }, { id: 'sage-2', text: 'g2' }, { id: 'sage-3', text: 'g3' }]),
  wants: role => [{ id: `${role.id}-want`, text: 'w' }],
  secrets: role => [{ id: `${role.id}-secret`, text: 'x' }],
  secretChance: 1
}

describe('rerolling the role of an npc', () => {
  it('replaces traits, want and secret with those of the new role', () => {
    for (let seed = 0; seed < 20; seed++) {
      const npc = rollNpc({ traitCount: 2 }, rules, NEUTRAL_NAMES, createRng(seed), { id: 'n' })
      const next = rerollNpcPart(npc, 'role', {}, rules, NEUTRAL_NAMES, createRng(seed + 100))
      expect(next.role.id).not.toBe(npc.role.id)
      const prefix = next.role.id
      expect(next.traits).toHaveLength(npc.traits.length)
      expect(next.traits.every(t => t.id.startsWith(`${prefix}-`))).toBe(true)
      expect(next.want.id).toBe(`${prefix}-want`)
      expect(next.secret?.id).toBe(`${prefix}-secret`)
    }
  })
})

interface Creature { id: string, role: 'leader' | 'follower' | 'solo' }
const creatures: Creature[] = [{ id: 'boss', role: 'leader' }, { id: 'minion', role: 'follower' }, { id: 'giant', role: 'solo' }]
const encounterRules: EncounterRules<Creature> = {
  candidates: () => creatures,
  weight: () => 1,
  count: () => 1,
  role: c => c.role,
  describe: c => ({ id: c.id, name: c.id })
}
const input = { level: 1, danger: 'moderate' as const, partySize: 4 }

describe('rerolling the lead of an encounter', () => {
  it('draws the followers again when the new lead cannot have them', () => {
    const start = rollEncounter(input, encounterRules, createRng(1), { id: 'e' })
    // Make sure we start from a leader with a follower, whatever the seed gave
    const led = { ...start, creatures: [{ id: 'boss', name: 'boss', count: 1 }, { id: 'minion', name: 'minion', count: 1 }] }
    for (let seed = 0; seed < 20; seed++) {
      const next = rerollEncounterPart(led, 'creature', input, encounterRules, createRng(seed))
      // The only other lead is the solo giant: a solo creature has no followers
      expect(next.creatures.map(c => c.id)).toEqual(['giant'])
    }
  })
})
