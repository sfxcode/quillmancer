import { describe, expect, it } from 'vitest'
import { checkConformance, checkNpcRules, createRng, createRegistry, NEUTRAL, NEUTRAL_NAMES, NEUTRAL_NPCS, npcConflict, npcGenerator, rerollNpcPart, rollNpc, rollNpcs, runGenerator } from '../src'
import type { Npc, NpcInput, NpcRules } from '../src'

const INPUTS: NpcInput[] = [
  { place: 'town' },
  { place: 'woods', traitCount: 3 },
  { place: 'road', home: 'highland', gender: 'f' },
  { traitCount: 1 },
  { place: 'village', rank: 'noble', people: 'riverland' }
]

const roll = (input: NpcInput, seed: number | string, rules: NpcRules = NEUTRAL_NPCS): Npc => rollNpc(input, rules, NEUTRAL_NAMES, createRng(seed), { id: 'n' })

describe('the neutral npc rules', () => {
  it('pass the conformance checks', () => {
    expect(checkConformance(NEUTRAL, [npcGenerator], { 'npc.roll': INPUTS })).toEqual([])
    expect(checkNpcRules(NEUTRAL, INPUTS)).toEqual([])
  })

  it('give the same npc for the same seed and different ones for others', () => {
    expect(roll({}, 7)).toEqual(roll({}, 7))
    const names = new Set(Array.from({ length: 30 }, (_, i) => roll({}, i).name))
    expect(names.size).toBeGreaterThan(10)
  })

  it('never put contradicting traits together', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const npc = roll({ traitCount: 3 }, seed)
      const entries = npc.traits.map(t => NEUTRAL_NPCS.traits({ id: '', text: '' }, {}).find(e => e.id === t.id)!)
      expect(new Set(npc.traits.map(t => t.id)).size).toBe(npc.traits.length)
      for (const [i, a] of entries.entries()) for (const b of entries.slice(i + 1)) expect(npcConflict(a, b), `${a.id}/${b.id}/${seed}`).toBe(false)
    }
  })

  it('takes two traits by default and clamps the count to 1 to 3', () => {
    expect(roll({}, 1).traits).toHaveLength(2)
    expect(roll({ traitCount: 0 }, 1).traits).toHaveLength(1)
    expect(roll({ traitCount: 9 }, 1).traits).toHaveLength(3)
  })

  it('keeps the role at the place and the want to the role', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const npc = roll({ place: 'woods' }, seed)
      expect(npc.role.id).toBe('herbalist')
      expect(['rare-plant', 'find-heir', 'see-the-sea']).toContain(npc.want.id)
    }
  })

  it('fixes the role by input and says so, or says it is unknown', () => {
    const fixed = roll({ role: 'smith' }, 3)
    expect(fixed.role.id).toBe('smith')
    expect(fixed.reasons).toContain('role-fixed')
    expect(roll({ role: 'dragon' }, 3).reasons).toContain('role-unknown')
  })

  it('draws the same stream whether or not the role is fixed', () => {
    const free = roll({ place: 'town', gender: 'm' }, 5)
    const fixed = roll({ place: 'town', gender: 'm', role: free.role.id }, 5)
    expect(fixed).toEqual({ ...free, reasons: ['role-fixed'] })
  })

  it('drops a tag filter that no entry meets', () => {
    expect(roll({ tags: ['arms'], place: 'road' }, 2).role.id).toBe('guard')
    const none = roll({ tags: ['nothing'] }, 2)
    expect(none.reasons).toContain('tags-ignored')
  })

  it('uses the name style of the home and the gender asked for', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const npc = roll({ home: 'highland', gender: 'f' }, seed)
      expect(npc.style).toBe('highland')
      expect(npc.gender).toBe('f')
    }
  })

  it('has secrets sometimes, never when the chance is zero, and stays in step', () => {
    const some = Array.from({ length: 100 }, (_, i) => roll({}, i)).filter(n => n.secret).length
    expect(some).toBeGreaterThan(15)
    expect(some).toBeLessThan(70)
    const never = { ...NEUTRAL_NPCS, secretChance: 0 }
    const without: NpcRules = { ...NEUTRAL_NPCS, secrets: undefined }
    for (let seed = 1; seed <= 20; seed++) {
      expect(roll({}, seed, never).secret).toBeUndefined()
      // The chance is drawn either way: a ruleset without secrets keeps the stream of one with a chance of zero
      expect(roll({}, seed, without)).toEqual(roll({}, seed, never))
    }
  })

  it('asks the ruleset for a stat block with the level', () => {
    const rules: NpcRules = { ...NEUTRAL_NPCS, statBlock: (role, input) => `${role.id}@${input.level ?? 1}` }
    expect(roll({ level: 4 }, 1, rules).statBlock).toMatch(/@4$/)
    expect(roll({}, 1).statBlock).toBeUndefined()
  })

  it('fails clearly when a ruleset has no role or no want', () => {
    expect(() => roll({}, 1, { ...NEUTRAL_NPCS, roles: () => [] })).toThrow(/no role/)
    expect(() => roll({}, 1, { ...NEUTRAL_NPCS, wants: () => [] })).toThrow(/wants/)
  })

  it('says fewer traits rather than a contradiction when the pool is too small', () => {
    const rules: NpcRules = { ...NEUTRAL_NPCS, traits: () => [{ id: 'a', text: 'a', excludes: ['b'] }, { id: 'b', text: 'b' }] }
    const npc = roll({ traitCount: 2 }, 1, rules)
    expect(npc.traits).toHaveLength(1)
    expect(npc.reasons).toContain('traits-short')
  })

  it('runs as a generator in a registry', () => {
    const registry = createRegistry([npcGenerator])
    const run = () => runGenerator(registry.get('npc.roll')!, { place: 'town' }, { ruleset: NEUTRAL, seed: 3 })
    expect(run()).toEqual(run())
    expect(run().id).toBeTruthy()
  })
})

describe('a group of npcs', () => {
  const group = (seed: number, count: number) => {
    let n = 0
    return rollNpcs({ place: 'town' }, NEUTRAL_NPCS, NEUTRAL_NAMES, createRng(seed), count, () => `n${++n}`)
  }

  it('has distinct names', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const npcs = group(seed, 8)
      expect(new Set(npcs.map(n => n.name)).size, `seed ${seed}`).toBe(8)
      expect(npcs.map(n => n.id)).toEqual(['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8'])
    }
  })

  it('spreads the roles', () => {
    let one = 0
    let spread = 0
    for (let seed = 1; seed <= 100; seed++) {
      one += new Set(group(seed, 4).map(n => n.role.id)).size
      spread += new Set(Array.from({ length: 4 }, (_, i) => roll({ place: 'town' }, `${seed}/${i}`).role.id)).size
    }
    expect(one).toBeGreaterThan(spread)
  })
})

describe('rerolling a part', () => {
  const base = roll({ place: 'town', gender: 'f' }, 11)
  const run = (part: Parameters<typeof rerollNpcPart>[1], seed: number) => rerollNpcPart(base, part, { place: 'town', gender: 'f' }, NEUTRAL_NPCS, NEUTRAL_NAMES, createRng(seed))

  it('changes only that part', () => {
    const name = run('name', 1)
    expect({ ...name, name: base.name, style: base.style }).toEqual(base)
    const want = run('want', 1)
    expect(want.want.id).not.toBe(base.want.id)
    expect({ ...want, want: base.want }).toEqual(base)
    const traits = run('traits', 1)
    expect(traits.traits).toHaveLength(base.traits.length)
    expect({ ...traits, traits: base.traits }).toEqual(base)
  })

  it('redraws want but keeps name, traits and secret when the role changes', () => {
    const next = run('role', 2)
    expect(next.role.id).not.toBe(base.role.id)
    expect(next.name).toBe(base.name)
    expect(next.traits).toEqual(base.traits)
    expect(next.secret).toEqual(base.secret)
  })

  it('gives a secret on request and leaves the npc when a role is unknown', () => {
    expect(run('secret', 1).secret).toBeDefined()
    const stranger: Npc = { ...base, role: { id: 'dragon', text: 'dragon' } }
    expect(rerollNpcPart(stranger, 'want', { place: 'town' }, NEUTRAL_NPCS, NEUTRAL_NAMES, createRng(1))).toBe(stranger)
  })

  it('is deterministic', () => {
    for (const part of ['name', 'role', 'traits', 'want', 'secret', 'hook', 'statBlock'] as const) expect(run(part, 5)).toEqual(run(part, 5))
  })
})
