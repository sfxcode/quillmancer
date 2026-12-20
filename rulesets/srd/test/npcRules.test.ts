import { checkNpcRules, createRng, npcConflict, rerollNpcPart, rollNpc, rollNpcs } from '@sfxcode/quillmancer-generators'
import type { NpcInput, NpcRules } from '@sfxcode/quillmancer-generators'
import { describe, expect, it } from 'vitest'
import { createSrdRuleset, NPC_ROLES, NPC_SECRETS, NPC_STAT_PREFIX, NPC_TRAITS, NPC_WANTS, npcStatBlockId, SRD_DATA, SRD_LOCALES, srdCapabilities, srdNames } from '../src'
import type { SrdLanguage } from '../src'

const LANGUAGES: SrdLanguage[] = ['en', 'de']
const CREATURES = new Map(SRD_DATA.creatures.map(c => [c.id, c.xp]))
const INPUTS: NpcInput[] = [{ place: 'town' }, { place: 'ruins', level: 6, traitCount: 3 }, { level: 15 }, { place: 'harbour', gender: 'f', level: 3 }]

const rulesOf = (language: SrdLanguage): { rules: NpcRules, names: ReturnType<typeof srdNames> } => ({ rules: srdCapabilities(language)['npc.rules'], names: srdNames(SRD_LOCALES[language]) })

describe('the SRD npc tables', () => {
  it('list only SRD creatures for every role', () => {
    for (const role of NPC_ROLES) {
      expect(role.stats.length, role.id).toBeGreaterThan(0)
      for (const id of role.stats) expect(CREATURES.has(id), `${role.id}: ${id}`).toBe(true)
      // Weakest to strongest
      const xp = role.stats.map(id => CREATURES.get(id)!)
      expect([...xp].sort((a, b) => a - b), role.id).toEqual(xp)
    }
  })

  it('have words for every id in both languages, and opposed traits that exclude each other', () => {
    for (const language of LANGUAGES) {
      const words = SRD_LOCALES[language].npc
      for (const role of NPC_ROLES) expect(words.roles[role.id], role.id).toBeTruthy()
      for (const t of NPC_TRAITS) expect(words.traits[t.id], t.id).toBeTruthy()
      for (const w of NPC_WANTS) expect(words.wants[w.id], w.id).toBeTruthy()
      for (const s of NPC_SECRETS) expect(words.secrets[s], s).toBeTruthy()
      expect(words.hooks.length).toBeGreaterThan(0)
    }
    for (const t of NPC_TRAITS) for (const other of t.excludes) expect(NPC_TRAITS.find(x => x.id === other)?.excludes as readonly string[]).toContain(t.id)
  })

  it('give every role at least one want', () => {
    const { rules } = rulesOf('en')
    for (const role of rules.roles({})) expect(rules.wants(role, {}).length, role.id).toBeGreaterThan(0)
  })
})

describe('the stat block of an npc', () => {
  it('is the strongest creature within 1.5 times the share at the level, the weakest below', () => {
    const pick = (stats: string[], level: number) => npcStatBlockId(stats, id => CREATURES.get(id), level)
    expect(pick(['commoner', 'warrior-veteran'], 1)).toBe('commoner')
    expect(pick(['commoner', 'warrior-veteran'], 4)).toBe('commoner')
    expect(pick(['commoner', 'warrior-veteran'], 5)).toBe('warrior-veteran')
    expect(pick(['commoner', 'mage', 'archmage'], 3)).toBe('commoner')
    expect(pick(['commoner', 'mage', 'archmage'], 8)).toBe('mage')
    expect(pick(['commoner', 'mage', 'archmage'], 20)).toBe('archmage')
    expect(pick(['mage'], 1)).toBe('mage')
    expect(pick(['gone'], 5)).toBeUndefined()
  })

  it('resolves for every role at every level, to a creature of the role', () => {
    const { rules, names } = rulesOf('en')
    for (const role of NPC_ROLES) {
      for (let level = 1; level <= 20; level++) {
        const npc = rollNpc({ role: role.id, level }, rules, names, createRng(`${role.id}/${level}`), { id: 'n' })
        expect(npc.role.id).toBe(role.id)
        expect(npc.statBlock, `${role.id}/${level}`).toMatch(new RegExp(`^${NPC_STAT_PREFIX}`))
        const id = npc.statBlock!.slice(NPC_STAT_PREFIX.length)
        expect((role.stats as readonly string[]).includes(id), `${role.id}/${level}: ${id}`).toBe(true)
      }
    }
  })

  it('grows with the level for a role with a stronger step', () => {
    const { rules, names } = rulesOf('en')
    const at = (level: number) => rollNpc({ role: 'guard', level }, rules, names, createRng(1), { id: 'n' }).statBlock
    expect(at(1)).toBe('creature:guard')
    expect(at(5)).toBe('creature:guard-captain')
  })
})

describe('the SRD npcs', () => {
  for (const language of LANGUAGES) {
    describe(language, () => {
      const { rules, names } = rulesOf(language)

      it('pass the conformance checks', () => {
        expect(checkNpcRules(createSrdRuleset(language), INPUTS)).toEqual([])
      })

      it('speak the language and keep their traits apart', () => {
        const words = SRD_LOCALES[language].npc
        const all = new Set([...Object.values(words.roles), ...Object.values(words.traits), ...Object.values(words.wants), ...Object.values(words.secrets)])
        for (let seed = 1; seed <= 100; seed++) {
          const npc = rollNpc({ traitCount: 3, level: 4 }, rules, names, createRng(seed), { id: 'n' })
          for (const part of [npc.role, ...npc.traits, npc.want, ...(npc.secret ? [npc.secret] : [])]) expect(all.has(part.text), part.id).toBe(true)
          const entries = npc.traits.map(t => rules.traits(rules.roles({})[0]!, {}).find(e => e.id === t.id)!)
          for (const [i, a] of entries.entries()) for (const b of entries.slice(i + 1)) expect(npcConflict(a, b)).toBe(false)
        }
      })

      it('are the same for the same seed and keep a group apart', () => {
        const make = () => {
          let n = 0
          return rollNpcs({ place: 'city', level: 5 }, rules, names, createRng('group'), 6, () => `n${++n}`)
        }
        expect(make()).toEqual(make())
        expect(new Set(make().map(n => n.name)).size).toBe(6)
      })

      it('reroll a role into a role with a stat block of its own', () => {
        const npc = rollNpc({ place: 'town', level: 5 }, rules, names, createRng(4), { id: 'n' })
        const next = rerollNpcPart(npc, 'role', { place: 'town', level: 5 }, rules, names, createRng(9))
        expect(next.role.id).not.toBe(npc.role.id)
        expect(next.statBlock).toBeDefined()
        expect(next.name).toBe(npc.name)
      })
    })
  }

  it('use the place to choose roles', () => {
    const { rules } = rulesOf('en')
    expect(rules.roles({ place: 'harbour' }).map(r => r.id).sort()).toEqual(['innkeeper', 'merchant', 'sailor', 'spy'])
    expect(rules.roles({ place: 'nowhere' })).toHaveLength(NPC_ROLES.length)
  })
})
