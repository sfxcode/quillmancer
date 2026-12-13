import { describe, expect, it } from 'vitest'
import {
  assignByPriority, bestOf, createRng, d100, drawSingles, forage, meetBounds, NEUTRAL_ENCOUNTERS, NEUTRAL_NAMES, NEUTRAL_NPCS, personName,
  pickTrapType, rollEncounter, rollNpc, splitByShares, weightedBy, weightedDistinct, weightedValue, withIds
} from '../src'
import type { NameRules, NameStyle } from '../src'

describe('weights', () => {
  it('never draws a weight that is zero, negative or not a number while another has weight', () => {
    for (let seed = 0; seed < 30; seed++) {
      const rng = createRng(seed)
      expect(weightedBy([{ w: -5 }, { w: Number.NaN }, { w: 0 }, { w: 1 }], x => x.w, rng).w).toBe(1)
    }
  })

  it('takes the last element when no weight is left', () => {
    expect(weightedBy([{ w: 0 }, { w: -1 }], x => x.w, () => 0.2)).toEqual({ w: -1 })
  })

  it('keeps weightedValue and weightedDistinct on the same rules', () => {
    expect(weightedValue([{ value: 'a', weight: -2 }, { value: 'b', weight: 1 }], () => 0.5)).toBe('b')
    expect(weightedDistinct([{ value: 'a', weight: 1 }, { value: 'b', weight: Number.NaN }], 2, createRng(1))).toEqual(['a', 'b'])
  })

  it('rolls d100 from 1 to 100', () => {
    expect(d100(() => 0)).toBe(1)
    expect(d100(() => 0.999999)).toBe(100)
  })
})

describe('inputs that used to fail quietly', () => {
  it('pickTrapType names the problem for an empty list', () => {
    expect(() => pickTrapType([], createRng(1))).toThrow('no trap type')
  })

  it('bestOf needs at least one roll', () => {
    expect(() => bestOf(() => 3, 0, createRng(1))).toThrow(RangeError)
    expect(bestOf(() => 3, 2, createRng(1))).toBe(3)
  })

  it('meetBounds refuses a locked key without a value', () => {
    const bounds = () => ({ min: 1, max: 6 })
    expect(() => meetBounds({}, ['a'], bounds, () => 3, createRng(1), { locked: ['a'] })).toThrow('locked key "a"')
    expect(meetBounds({ a: 4 }, ['a'], bounds, () => 3, createRng(1), { locked: ['a'] }).values).toEqual({ a: 4 })
  })

  it('splitByShares never gives a negative count', () => {
    const parts = Array.from({ length: 7 }, (_, i) => ({ key: i, share: 1 / 7 }))
    for (let seed = 0; seed < 200; seed++) {
      const counts = splitByShares(10, parts, createRng(seed), { jitter: 0.5 }).map(p => p.count)
      expect(Math.min(...counts)).toBeGreaterThanOrEqual(0)
    }
  })

  it('forage takes one hour for hours that are not a number', () => {
    const rules = { yieldDie: () => 4, poisonous: () => false, topChance: { great: 0, critical: 0 } }
    const result = forage([{ item: 'moss', weight: 1, chance: 1, topTier: false }], 'success', Number.NaN, rules, createRng(1))
    expect(result.hours).toBe(1)
  })

  it('drawSingles skips goods without a price', () => {
    const finds = drawSingles([{ name: 'free', price: 0 }, { name: 'rope', price: 2 }], 10, 3, createRng(1), f => f.item.name)
    expect(finds).toEqual(['rope'])
  })

  it('npc: a trait count that is not a number means the default', () => {
    const npc = rollNpc({ traitCount: Number.NaN }, NEUTRAL_NPCS, NEUTRAL_NAMES, createRng(3), { id: 'x' })
    expect(npc.traits).toHaveLength(2)
  })

  it('neutral encounters name an unknown danger', () => {
    const input = { level: 2, danger: 'extreme' as never, partySize: 4 }
    expect(() => rollEncounter(input, NEUTRAL_ENCOUNTERS, createRng(1), { id: 'x' })).toThrow('Unknown danger "extreme"')
  })

  it('withIds refuses an async run', () => {
    expect(() => withIds(() => 'id', () => Promise.resolve(1) as never)).toThrow('synchronous')
  })
})

describe('name templates', () => {
  const style: NameStyle = {
    id: 's',
    given: { m: ['A$&B'], f: ['A$&B'] },
    family: ['{seat}'],
    patronym: { m: '{father}son', f: '{father}dotter' },
    noble: '{given} {family} of {seat}',
    place: { start: ['ash'], end: ['ford'] }
  }
  const rules: NameRules = { styleFor: () => style }

  it('fills each place once, so a value is neither a pattern nor a template', () => {
    expect(personName({ rank: 'noble', gender: 'm' }, rules, createRng(1)).name).toBe('A$&B {seat} of Ashford')
  })
})

describe('assignByPriority', () => {
  it('still hands out every value in priority order', () => {
    expect(assignByPriority([8, 14, 10], ['a', 'b', 'c'])).toEqual({ a: 14, b: 10, c: 8 })
  })
})
