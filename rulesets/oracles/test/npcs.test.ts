import { checkNpcRules, createRng, npcConflict, rerollNpcPart, rollNpc, rollNpcs } from '@sfxcode/quillmancer-generators'
import { describe, expect, it } from 'vitest'
import { createOraclesRuleset, NAME_STYLES, ORACLE_NAMES, ORACLE_NPCS, ORACLE_TABLES, OPPOSED_DESCRIPTORS, npcSlug, PEOPLES } from '../src'

const roll = (input: Parameters<typeof rollNpc>[0], seed: number | string) => rollNpc(input, ORACLE_NPCS, ORACLE_NAMES, createRng(seed), { id: 'n' })

describe('the oracle npc rules', () => {
  it('pass the conformance checks', () => {
    expect(checkNpcRules(createOraclesRuleset(), [{}, { people: 'elf', traitCount: 3 }, { people: 'giant', role: 'warrior' }])).toEqual([])
  })

  it('have an entry for every row, with unique ids, but not the "roll twice" row', () => {
    const count = (key: string) => ORACLE_TABLES[key]!.rows.filter(r => !r.twice).length
    expect(ORACLE_NPCS.roles({})).toHaveLength(count('character-role'))
    expect(ORACLE_NPCS.traits(ORACLE_NPCS.roles({})[0]!, {})).toHaveLength(count('character-descriptor'))
    expect(ORACLE_NPCS.wants(ORACLE_NPCS.roles({})[0]!, {})).toHaveLength(count('character-goal'))
    expect(ORACLE_TABLES['character-goal']!.rows.some(r => r.twice)).toBe(true)
    for (const list of [ORACLE_NPCS.roles({}), ORACLE_NPCS.traits(ORACLE_NPCS.roles({})[0]!, {}), ORACLE_NPCS.wants(ORACLE_NPCS.roles({})[0]!, {})]) {
      expect(new Set(list.map(e => e.id)).size).toBe(list.length)
      expect(list.some(e => e.text === 'Roll twice')).toBe(false)
    }
  })

  it('weigh a row by the width of its range, so the odds are the dice', () => {
    for (const e of ORACLE_NPCS.roles({})) {
      const row = ORACLE_TABLES['character-role']!.rows.find(r => npcSlug(r.text) === e.id)!
      expect(e.weight).toBe(row.to - row.from + 1)
    }
    const total = ORACLE_NPCS.roles({}).reduce((sum, e) => sum + (e.weight ?? 0), 0)
    expect(total).toBe(100)
    // Warriors (5 of 100) come about as often as the dice say
    const warriors = Array.from({ length: 2000 }, (_, i) => roll({}, i)).filter(n => n.role.id === 'warrior').length
    expect(warriors).toBeGreaterThan(50)
    expect(warriors).toBeLessThan(160)
  })

  it('name the people asked for and have no secret, hook or stat block', () => {
    for (const people of PEOPLES) {
      for (let seed = 1; seed <= 10; seed++) {
        const npc = roll({ people }, seed)
        expect(npc.style).toBe(NAME_STYLES[people].id)
        expect(npc.secret).toBeUndefined()
        expect(npc.hook).toBeUndefined()
        expect(npc.statBlock).toBeUndefined()
      }
    }
  })

  it('have opposed descriptors that exist and never meet', () => {
    const traits = ORACLE_NPCS.traits(ORACLE_NPCS.roles({})[0]!, {})
    const ids = new Set(traits.map(t => t.id))
    for (const [a, b] of OPPOSED_DESCRIPTORS) {
      expect(ids.has(npcSlug(a)), a).toBe(true)
      expect(ids.has(npcSlug(b)), b).toBe(true)
    }
    for (let seed = 1; seed <= 300; seed++) {
      const npc = roll({ traitCount: 3 }, seed)
      const picked = npc.traits.map(t => traits.find(e => e.id === t.id)!)
      for (const [i, a] of picked.entries()) for (const b of picked.slice(i + 1)) expect(npcConflict(a, b), `${a.id}/${b.id}`).toBe(false)
    }
  })

  it('are the same for the same seed, spread a group and keep earlier parts on a reroll', () => {
    expect(roll({ people: 'elf' }, 'x')).toEqual(roll({ people: 'elf' }, 'x'))
    let n = 0
    const group = rollNpcs({}, ORACLE_NPCS, ORACLE_NAMES, createRng('g'), 6, () => `n${++n}`)
    expect(new Set(group.map(g => g.name)).size).toBe(6)
    const npc = roll({}, 4)
    const again = rerollNpcPart(npc, 'want', {}, ORACLE_NPCS, ORACLE_NAMES, createRng(2))
    expect({ ...again, want: npc.want }).toEqual(npc)
    expect(again.want.id).not.toBe(npc.want.id)
  })
})
