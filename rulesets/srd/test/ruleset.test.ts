// B2: the SRD ruleset passes the engine's conformance checks in both languages, and its own generators work
import { checkConformance, createRegistry, createRng, encounterGenerator as engineEncounterGenerator, innGenerator, rerollEncounterPart, runGenerator, settlementGenerator, shopGenerator } from '@sfxcode/quillmancer-generators'
import type { EncounterInput, EncounterRules } from '@sfxcode/quillmancer-generators'
import { describe, expect, it } from 'vitest'
import { ALL_SRD_GENERATORS, challengeRating, createSrdRuleset, encounterGenerator, encounterTableGenerator, lootGenerator, magicItemPrice, SHOP_STOCK, SRD_DATA, SRD_LOCALES, srdCapabilities, srdEncounterBudget, srdName, XP_BUDGET, xpBudgetPerCharacter } from '../src/index.ts'
import type { Loot, NamedCreature } from '../src/index.ts'

const SAMPLES: Record<string, readonly unknown[]> = {
  'names.person': [{}, { home: 'highland', rank: 'noble', gender: 'f' }, { rank: 'middle', archetype: 'warrior' }],
  'place.settlement': [{ type: 'hamlet' }, { type: 'village', home: 'riverland' }, { type: 'town' }, { type: 'city', name: 'Ashby' }],
  'place.shop': Object.keys(SHOP_STOCK).map(kind => ({ kind })),
  'place.inn': [{}, { home: 'highland', guests: 8 }],
  'srd.encounter-table': [{ cr: 0 }, { cr: '1/4', type: 'beast' }, { cr: 5, spread: 2, rows: 12 }, { cr: 30, spread: 3 }],
  'srd.encounter': [{ cr: 1 }, { cr: '10', type: 'dragon', spread: 3 }],
  'npc.roll': [{ place: 'town' }, { place: 'ruins', level: 6, traitCount: 3 }, { level: 15, home: 'highland' }],
  'encounter.roll': [{ level: 1, danger: 'low', partySize: 4 }, { level: 5, danger: 'moderate', partySize: 4, tags: ['undead'] }, { level: 11, danger: 'high', partySize: 5, tags: ['dragon'] }, { level: 20, danger: 'moderate', partySize: 3 }, { level: 3, danger: 'high', partySize: 4, tags: ['beast', 'large'] }],
  'srd.loot': [{ budgetGp: 0 }, { budgetGp: 25, magic: false }, { budgetGp: 500 }, { budgetGp: 50000, maxFinds: 5 }]
}

describe.each(['en', 'de'] as const)('the SRD ruleset in %s', (language) => {
  const ruleset = createSrdRuleset(language)

  it('passes the conformance checks with samples for every generator', () => {
    for (const g of ALL_SRD_GENERATORS) expect(SAMPLES[g.id]?.length, g.id).toBeGreaterThan(0)
    expect(checkConformance(ruleset, ALL_SRD_GENERATORS, SAMPLES)).toEqual([])
  })

  it('runs every generator through a registry', () => {
    expect(createRegistry(ALL_SRD_GENERATORS).runnable(ruleset)).toEqual(ALL_SRD_GENERATORS.map(g => g.id))
  })

  it('names the goods and creatures in its language', () => {
    const p = srdCapabilities(language)
    const rope = p['catalog.items'].find(i => i.name === (language === 'en' ? 'Rope' : 'Seil'))
    expect(rope).toMatchObject({ price: 100, soldBy: ['general'] })
    expect(p.creatures.find(c => c.id === 'werewolf')?.name).toBe(language === 'en' ? 'Werewolf' : 'Werwolf')
  })

  it('builds a town, a shop and an inn', () => {
    const town = runGenerator(settlementGenerator, { type: 'town', home: 'riverland' }, { ruleset, seed: 'srd' })
    expect(town.population).toBeGreaterThanOrEqual(400)
    const shop = runGenerator(shopGenerator, { kind: 'weaponsmith' }, { ruleset, seed: 'srd' })
    expect(shop.stock.length).toBeGreaterThanOrEqual(3)
    const inn = runGenerator(innGenerator, {}, { ruleset, seed: 'srd' })
    expect(inn.served.length).toBeGreaterThanOrEqual(1)
  })
})

describe('encounters', () => {
  const ruleset = createSrdRuleset('en')

  it('reads challenge ratings as numbers or as printed', () => {
    expect(challengeRating(0.25)).toBe('1/4')
    expect(challengeRating('1/8')).toBe('1/8')
    expect(challengeRating(12)).toBe('12')
    expect(() => challengeRating(31)).toThrow(/Unknown challenge rating/)
  })

  it('makes a d100 table of creatures near the rating, the nearest likeliest', () => {
    const table = runGenerator(encounterTableGenerator, { cr: 2, rows: 10 }, { ruleset, seed: 7 })
    expect(table.rows).toHaveLength(10)
    expect(table.rows[0]!.from).toBe(1)
    expect(table.rows.at(-1)!.to).toBe(100)
    for (const row of table.rows) expect(['1', '2', '3']).toContain(row.cr)
    const width = (cr: string) => table.rows.filter(r => r.cr === cr).map(r => r.to - r.from + 1)
    expect(Math.min(...width('2'))).toBeGreaterThanOrEqual(Math.max(...width('1'), ...width('3')) - 1)
  })

  it('keeps to a type and rolls one creature', () => {
    const e = runGenerator(encounterGenerator, { cr: '1/2', type: 'undead' }, { ruleset, seed: 'crypt' })
    for (const row of e.table.rows) expect(SRD_DATA.creatures.find(c => c.id === row.id)!.type).toBe('undead')
    expect(e.roll).toBeGreaterThanOrEqual(e.creature.from)
    expect(e.roll).toBeLessThanOrEqual(e.creature.to)
    expect(() => runGenerator(encounterTableGenerator, { cr: 30, type: 'ooze' }, { ruleset, seed: 1 })).toThrow(/No creature/)
  })
})

describe('loot', () => {
  const ruleset = createSrdRuleset('de')

  it('stays within the budget and splits it over magic, gear and coins', () => {
    for (const seed of [1, 2, 3, 'hoard']) {
      const loot: Loot = runGenerator(lootGenerator, { budgetGp: 2000 }, { ruleset, seed })
      expect(loot.value).toBeLessThanOrEqual(200000)
      expect(loot.value).toBe([...loot.magic, ...loot.items, ...loot.coins].reduce((s, f) => s + f.value, 0))
      expect(loot.coins.length).toBeGreaterThan(0)
    }
    expect(runGenerator(lootGenerator, { budgetGp: 2000, magic: false }, { ruleset, seed: 1 }).magic).toEqual([])
  })

  it('prices magic items by rarity, potions at half, scrolls and artifacts not at all', () => {
    const values = SRD_DATA.magicItemValues
    const item = (id: string) => SRD_DATA.magicItems.find(m => m.id === id)!
    expect(magicItemPrice(item('bag-of-holding'), values)).toBe(40000)
    expect(magicItemPrice(item('potion-of-flying'), values)).toBe(2000000)
    expect(magicItemPrice(item('spell-scroll'), values)).toBeUndefined()
    expect(magicItemPrice(item('weapon-1-2-or-3'), values)).toBe(40000)
  })
})

describe('encounters on the XP budget (E2)', () => {
  const rules = (language: 'en' | 'de' = 'en') => createSrdRuleset(language).provides['encounter.rules'] as EncounterRules<NamedCreature>
  const roll = (input: EncounterInput, seed: number | string, language: 'en' | 'de' = 'en') => runGenerator(engineEncounterGenerator, input, { ruleset: createSrdRuleset(language), seed })

  it('has the SRD table: level 1 and 20, and every row rises from low to high', () => {
    expect([1, 2, 3].map(d => XP_BUDGET[0]![d - 1])).toEqual([50, 75, 100])
    expect(XP_BUDGET[19]).toEqual([6400, 13200, 22000])
    expect(XP_BUDGET).toHaveLength(20)
    for (const [low, moderate, high] of XP_BUDGET) expect(low < moderate && moderate < high).toBe(true)
    for (let i = 1; i < 20; i++) for (const d of [0, 1, 2]) expect(XP_BUDGET[i]![d]!).toBeGreaterThan(XP_BUDGET[i - 1]![d]!)
  })

  it('takes the budget of the SRD example: low difficulty, four level 1 characters, 200 XP', () => {
    expect(srdEncounterBudget({ level: 1, danger: 'low', partySize: 4 })).toBe(200)
    expect(xpBudgetPerCharacter(0, 'low')).toBe(50)
    expect(xpBudgetPerCharacter(25, 'high')).toBe(22000)
    expect(xpBudgetPerCharacter(Number.NaN, 'low')).toBe(50)
    expect(xpBudgetPerCharacter(Number.POSITIVE_INFINITY, 'moderate')).toBe(75)
    expect(srdEncounterBudget({ level: Number.NaN, danger: 'high', partySize: 2 } as never)).toBe(200)
  })

  it('keeps the budget for every level, danger and party size', () => {
    for (let level = 1; level <= 20; level++) {
      for (const danger of ['low', 'moderate', 'high'] as const) {
        for (let seed = 1; seed <= 6; seed++) {
          const e = roll({ level, danger, partySize: 4 }, seed)
          expect(e.creatures.length, `${level}/${danger}/${seed}`).toBeGreaterThan(0)
          expect(e.spent!).toBeLessThanOrEqual(e.budget! * 1.15 + 1e-9)
          expect(e.budget).toBe(srdEncounterBudget({ level, danger, partySize: 4 }))
          for (const k of e.creatures) expect(k.count).toBeLessThanOrEqual(20)
        }
      }
    }
  })

  it('spends most of the budget', () => {
    let total = 0
    let spent = 0
    for (let seed = 1; seed <= 100; seed++) {
      const e = roll({ level: 5, danger: 'moderate', partySize: 4 }, seed)
      total += e.budget!
      spent += e.spent!
    }
    expect(spent / total).toBeGreaterThan(0.7)
  })

  it('filters by tags: type, size and the creature\'s own tags', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const undead = roll({ level: 5, danger: 'moderate', partySize: 4, tags: ['undead'] }, seed)
      for (const k of undead.creatures) expect(SRD_DATA.creatures.find(c => c.id === k.id)!.type).toBe('undead')
      expect(undead.reasons).toContain('tag:undead')
      const both = roll({ level: 8, danger: 'moderate', partySize: 4, tags: ['beast', 'large'] }, seed)
      for (const k of both.creatures) {
        const c = SRD_DATA.creatures.find(x => x.id === k.id)!
        expect(c.type === 'beast' && c.size.includes('large')).toBe(true)
      }
      for (const k of roll({ level: 6, danger: 'high', partySize: 4, tags: ['goblinoid'] }, seed).creatures) expect(SRD_DATA.creatures.find(c => c.id === k.id)!.tags).toContain('goblinoid')
    }
  })

  it('returns an empty encounter when no creature has all the tags', () => {
    const e = roll({ level: 5, danger: 'low', partySize: 4, tags: ['undead', 'tiny', 'dragon'] }, 1)
    expect(e.creatures).toEqual([])
    expect(e.reasons).toEqual(['none-fit'])
  })

  it('lets huge creatures and swarms come alone', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const e = roll({ level: 12, danger: 'high', partySize: 4 }, seed)
      const solo = e.creatures.some((k) => {
        const c = SRD_DATA.creatures.find(x => x.id === k.id)!
        return c.size.includes('huge') || c.size.includes('gargantuan') || c.swarmOf !== undefined
      })
      if (solo) expect(e.creatures).toHaveLength(1)
    }
  })

  it('names the creatures and the hook in the language, with the same creatures for the same seed', () => {
    const en = roll({ level: 4, danger: 'moderate', partySize: 4 }, 'crypt', 'en')
    const de = roll({ level: 4, danger: 'moderate', partySize: 4 }, 'crypt', 'de')
    expect(de.creatures.map(k => k.id)).toEqual(en.creatures.map(k => k.id))
    for (const k of en.creatures) expect(k.name).toBe(srdName('creatures', k.id, 'en'))
    for (const k of de.creatures) expect(k.name).toBe(srdName('creatures', k.id, 'de'))
    expect(SRD_LOCALES.en.encounterHooks).toContain(en.hook)
    expect(SRD_LOCALES.de.encounterHooks).toContain(de.hook)
    expect(rules('de').hooks).toBe(SRD_LOCALES.de.encounterHooks)
  })

  it('rerolls one part and keeps the rest', () => {
    const input: EncounterInput = { level: 7, danger: 'moderate', partySize: 4 }
    const e = roll(input, 3)
    expect(rerollEncounterPart(e, 'hook', input, rules(), createRng(1)).creatures).toEqual(e.creatures)
    const next = rerollEncounterPart(e, 'count', input, rules(), createRng(1))
    expect(next.creatures.map(k => k.id)).toEqual(e.creatures.map(k => k.id))
    expect(next.spent!).toBeLessThanOrEqual(next.budget! * 1.15 + 1e-9)
  })
})
