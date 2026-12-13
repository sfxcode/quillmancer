import { describe, expect, it } from 'vitest'
import { checkConformance, checkEncounterRules, checkGenerators, checkRulesetData, createRegistry, createRng, innGenerator, NEUTRAL_NAMES, NEUTRAL, NEUTRAL_DATA, personNameGenerator, PLACE_GENERATORS, runGenerator, settlementGenerator, shopGenerator, validateRuleset } from '../src'
import type { NameRules, Ruleset } from '../src'

const SAMPLES = {
  'names.person': [{}, { home: 'highland', rank: 'noble', gender: 'f' }, { rank: 'middle', archetype: 'warrior' }],
  'place.settlement': [{ type: 'hamlet' }, { type: 'village', home: 'riverland' }, { type: 'town', name: 'Ashby' }],
  'place.shop': [{ kind: 'general' }, { kind: 'tailor' }, { kind: 'smith', home: 'highland' }],
  'place.inn': [{}, { home: 'highland', guests: 8 }]
}
const GENERATORS = [personNameGenerator, ...PLACE_GENERATORS]

describe('the neutral ruleset', () => {
  it('passes the conformance checks', () => {
    expect(checkConformance(NEUTRAL, GENERATORS, SAMPLES)).toEqual([])
  })

  it('builds a village, a shop and an inn', () => {
    const village = runGenerator(settlementGenerator, { type: 'village', home: 'riverland' }, { ruleset: NEUTRAL, seed: 'Ashby' })
    expect(village.population).toBeGreaterThanOrEqual(80)
    expect(village.features.map(f => f.key)).toContain('well')
    expect(village.leader.style).toBe('riverland')
    const shop = runGenerator(shopGenerator, { kind: 'smith' }, { ruleset: NEUTRAL, seed: 'Ashby' })
    expect(shop.stock.length).toBeGreaterThanOrEqual(2)
    expect(shop.stock.filter(i => i.name === 'star-iron blade').length).toBeLessThanOrEqual(1)
    const inn = runGenerator(innGenerator, {}, { ruleset: NEUTRAL, seed: 'Ashby' })
    expect(inn.name).toMatch(/^The \w+ \w+$/)
    expect(inn.served.length).toBeGreaterThanOrEqual(1)
    expect(runGenerator(innGenerator, {}, { ruleset: NEUTRAL, seed: 'Ashby' })).toEqual(inn)
  })

  it('runs every generator by name through a registry', () => {
    const registry = createRegistry(GENERATORS)
    expect(registry.runnable(NEUTRAL)).toEqual(['names.person', 'place.settlement', 'place.shop', 'place.inn'])
    expect(() => registry.run('place.settlement', { type: 'city' }, { ruleset: NEUTRAL })).toThrow(/known: hamlet, village, town/)
  })
})

describe('conformance finds a broken ruleset', () => {
  it('reports bad data, missing capabilities and unseeded or unstable generators', () => {
    const broken: Ruleset = {
      id: 'broken',
      version: '0',
      provides: {
        ...NEUTRAL_DATA,
        'inn.signs': { pattern: 'The {noun}', adjectives: [], nouns: ['Owl'] },
        'settlement.types': [{ key: 'camp', label: 'camp', population: [10, 5], features: { tower: 0.5, well: 2 } }],
        'shop.kinds': [{ key: 'jeweller', label: 'jeweller', stock: [1, 2] }]
      }
    }
    expect(checkRulesetData(broken).map(f => `${f.code}:${f.detail ?? f.where}`)).toEqual([
      'emptyList:jeweller: nothing to sell', 'outOfRange:camp: population', 'unknownFeature:camp: tower', 'outOfRange:camp: well', 'badTemplate:pattern', 'emptyList:inn.signs'
    ])
    let calls = 0
    const unstable = { id: 'unstable', needs: [], generate: () => ++calls }
    const sneaky = { id: 'sneaky', needs: [], generate: () => Math.random() < 2 }
    const thin = { id: 'thin', needs: ['dragons'], generate: () => 1 }
    const findings = checkConformance({ id: 'x', version: '1', provides: {} }, [unstable, sneaky, thin], { unstable: [{}], sneaky: [{}], thin: [{}] })
    expect(findings.map(f => `${f.code}:${f.where}`)).toEqual(['notDeterministic:unstable', 'unseededRandom:sneaky', 'missingCapability:thin'])
  })
})

describe('conformance options and reports', () => {
  it('reports every thrown error and every bad value, not only the first', () => {
    const messages = ['', 'first', 'second']
    const boom = {
      id: 'boom',
      needs: [],
      generate: (input: { n: number }) => {
        if (messages[input.n]) throw new Error(messages[input.n])
        return 1
      }
    }
    const nan = { id: 'nan', needs: [], generate: () => ({ list: [1, undefined], value: Number.NaN }) }
    const findings = checkGenerators({ id: 'x', version: '1', provides: {} }, [boom, nan], { boom: [{ n: 1 }, { n: 2 }, { n: 3 }], nan: [{}] }, { seeds: [1] })
    expect(findings.map(f => `${f.code}:${f.where}:${f.detail}`)).toEqual([
      'threw:boom:first',
      'threw:boom:second',
      'badValue:nan:list[1] (seed 1)'
    ])
  })

  it('looks at more name styles by default and takes the seeds as an option', () => {
    // A style that only some seeds reach: its empty list must be found
    const good = NEUTRAL_NAMES.styleFor({}, createRng(1))
    const rare: NameRules = { ...NEUTRAL_NAMES, styleFor: (_, rng) => (rng() < 0.05 ? { ...good, id: 'rare', given: { m: [], f: [] } } : good) }
    const ruleset = { id: 'r', version: '1', provides: { ...NEUTRAL.provides, names: rare } }
    expect(checkRulesetData(ruleset).some(f => f.where === 'names:rare')).toBe(true)
    expect(checkRulesetData(ruleset, { nameSeeds: 1 }).some(f => f.where === 'names:rare')).toBe(false)
  })

  it('runs the encounter check with the tolerance and seeds it is given', () => {
    const inputs = [{ level: 3, danger: 'moderate' as const, partySize: 4 }]
    expect(checkEncounterRules(NEUTRAL, inputs, { tolerance: 0.5, seeds: [1, 2, 3, 4, 5, 6] })).toEqual([])
  })
})

describe('validateRuleset', () => {
  it('gives a verdict with the findings of every check', () => {
    expect(validateRuleset(NEUTRAL, GENERATORS, SAMPLES)).toEqual({ ok: true, findings: [] })
    const thin = { id: 'thin', needs: ['dragons'], generate: () => 1 }
    const report = validateRuleset({ id: 'x', version: '1', provides: {} }, [thin], { thin: [{}] })
    expect(report.ok).toBe(false)
    expect(report.findings.map(f => f.code)).toEqual(['missingCapability'])
  })
})
