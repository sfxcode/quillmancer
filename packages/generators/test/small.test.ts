import { describe, expect, it } from 'vitest'
import {
  addTrapHint, createRng, createTraps, distinctSuggestions, drawSingles, weightedValue, fillBudget, forage, lookupPercent,
  personName, personNameGenerator, placeCore, rollWeather, runGenerator, sample, between, pickOne
} from '../src'
import type { ForageRules, NameRules, NameStyle, Ruleset, TrapRules, WeatherRules } from '../src'

// A small own-design style and rules, no game system
const style: NameStyle = {
  id: 'riverland',
  given: { m: ['Aldo', 'Bram', 'Cass'], f: ['Della', 'Edda', 'Fina'] },
  family: { parts: [['Stone', 'Reed'], ['ford', 'well']] },
  patronym: { m: '{father}son', f: '{father}daughter' },
  noble: '{given} {family} of {seat}',
  place: { start: ['ash', 'oak'], end: ['by', 'mere'] }
}
const names: NameRules = { styleFor: () => style, epithet: (a, g) => (a === 'smith' ? (g === 'f' ? 'the Strong' : 'the Bold') : undefined) }

describe('random helpers', () => {
  it('draws within bounds and by weight', () => {
    expect(between(5, 2, () => 0.999)).toBe(5)
    expect(weightedValue([{ value: 'a', weight: 0 }, { value: 'b', weight: 2 }], () => 0)).toBe('b')
    expect(weightedValue([{ value: 'a', weight: 0 }, { value: 'b', weight: 0 }], () => 0.9)).toBe('b')
    expect(sample([1, 2, 3], 5, createRng(1))).toHaveLength(3)
    expect(() => pickOne([], Math.random)).toThrow()
  })
})

describe('names', () => {
  it('builds names by rank and gender', () => {
    const rng = createRng('names')
    const noble = personName({ rank: 'noble', gender: 'f' }, names, rng)
    expect(noble.name).toMatch(/^(Della|Edda|Fina) (Stone|Reed)(ford|well) of (Ash|Oak)(by|mere)$/)
    expect(personName({ rank: 'middle', gender: 'm', archetype: 'smith' }, names, rng).name).toMatch(/^\w+ \w+( the Bold)?$/)
    expect(placeCore(style, () => 0)).toBe('Ashby')
    expect(distinctSuggestions(() => 'same', 3)).toEqual(['same'])
  })
  it('runs as a generator with a ruleset', () => {
    const ruleset: Ruleset = { id: 'demo', version: '1', provides: { names } }
    const a = runGenerator(personNameGenerator, { rank: 'common' }, { ruleset, seed: 3 })
    expect(runGenerator(personNameGenerator, { rank: 'common' }, { ruleset, seed: 3 })).toEqual(a)
    expect(a.style).toBe('riverland')
  })
})

describe('foraging', () => {
  const rules: ForageRules<string> = { yieldDie: () => 4, poisonous: i => i === 'nightshade', topChance: { great: 1, critical: 1 } }
  const candidates = [
    { item: 'mint', weight: 5, chance: 1, topTier: false },
    { item: 'nightshade', weight: 1, chance: 1, topTier: false },
    { item: 'moonflower', weight: 1, chance: 0, topTier: true }
  ]
  it('finds by outcome', () => {
    expect(forage([], 'success', 2, rules, createRng(1)).kind).toBe('nothingHere')
    expect(forage(candidates, 'failure', 2, rules, createRng(1))).toEqual({ kind: 'failure', hours: 2, finds: [] })
    const great = forage(candidates, 'great', 2, rules, createRng(1))
    expect(great.finds.map(f => f.item)).toContain('moonflower')
    expect(forage(candidates, 'success', 2, rules, createRng(1)).finds.map(f => f.item)).not.toContain('moonflower')
    expect(forage(candidates, 'success', 40, rules, createRng(1)).hours).toBe(12)
  })
})

describe('weather', () => {
  type W = { temp: string, sky: string }
  const rules: WeatherRules<W, 'temperate', 'summer'> = {
    aspects: ['temp', 'sky'],
    band: (_z, _s, aspect) => (aspect === 'temp' ? [['cool', 50], ['hot', 100]] : [['clear', 70], ['rain', 100]]),
    modifier: (aspect, { yesterday }) => (aspect === 'temp' && yesterday?.temp === 'hot' ? 30 : 0),
    adjust: (aspect, value, { today }) => (aspect === 'sky' && today.temp === 'hot' && value === 'rain' ? 'clear' : value)
  }
  it('rolls aspects in order with carry-over', () => {
    expect(lookupPercent([['a', 10], ['b', 100]], 250)).toBe('b')
    expect(rollWeather('temperate', 'summer', undefined, rules, () => 0.6)).toEqual({ temp: 'hot', sky: 'clear' })
    expect(rollWeather('temperate', 'summer', { temp: 'hot', sky: 'clear' }, rules, () => 0.3).temp).toBe('hot')
  })
})

describe('traps', () => {
  type Trap = { type: string, trigger?: string, warning?: string, wayOut?: string }
  const rules: TrapRules<Trap, { danger: number }, string, string> = {
    candidates: () => [{ value: 'pit', weight: 2 }, { value: 'net', weight: 1 }],
    create: type => ({ type }),
    typeOf: t => t.type,
    triggers: () => ['tripwire', 'plate'],
    withTrigger: (t, trigger) => ({ ...t, trigger }),
    scale: t => t,
    deadly: t => t.type === 'pit',
    warnings: () => ['loose stones'],
    wayOuts: () => ['a ledge'],
    withHint: (t, h) => ({ type: t.type, trigger: t.trigger, ...(h.warning ? { warning: h.warning } : {}), ...(h.wayOut ? { wayOut: h.wayOut } : {}) })
  }
  it('gives each trap another type and every deadly one a hint', () => {
    const traps = createTraps({ danger: 1 }, rules, createRng(5), 3)
    expect(new Set(traps.slice(0, 2).map(t => t.type)).size).toBe(2)
    for (const t of traps.filter(x => x.type === 'pit')) expect(t.warning ?? t.wayOut).toBeDefined()
    expect(addTrapHint({ type: 'net' }, rules, () => 0.9, false)).toEqual({ type: 'net', trigger: undefined })
  })
})

describe('loot', () => {
  const goods = [{ name: 'silk', price: 50 }, { name: 'salt', price: 5, priceTo: 9 }, { name: 'gem', price: 500 }]
  it('fills a budget and never overspends', () => {
    const finds = fillBudget(goods, 200, 3, createRng(2), f => f)
    expect(finds.reduce((s, f) => s + f.value, 0)).toBeLessThanOrEqual(200)
    expect(finds.every(f => f.item.name !== 'gem')).toBe(true)
    const singles = drawSingles(goods, 600, 2, createRng(9), f => f.item.name)
    expect(new Set(singles).size).toBe(singles.length)
  })
})
