import { describe, expect, it } from 'vitest'
import { createRng, drawToBudget, retryWhile, rollFeatures, splitByShares } from '../src'

describe('features', () => {
  const keys = ['well', 'mill', 'chapel'] as const
  const chances: Record<string, number> = { well: 1, mill: 0, chapel: 0.5 }
  it('keeps catalogue order and draws once per key', () => {
    let draws = 0
    const rng = () => (draws++, 0.4)
    expect(rollFeatures(keys, k => chances[k]!, rng)).toEqual(['well', 'chapel'])
    expect(draws).toBe(3)
  })
  it('skips present features, without a draw unless asked', () => {
    let draws = 0
    const rng = () => (draws++, 0.4)
    expect(rollFeatures(keys, k => chances[k]!, rng, { skip: k => k === 'well' })).toEqual(['chapel'])
    expect(draws).toBe(2)
    draws = 0
    expect(rollFeatures(keys, k => chances[k]!, rng, { only: ['mill'], drawAlways: true })).toEqual(['mill'])
    expect(draws).toBe(3)
  })
})

describe('shares', () => {
  it('splits the whole total, largest first, small units joined', () => {
    const units = splitByShares(40, [{ key: 'spear', share: 0.6 }, { key: 'bow', share: 0.38 }, { key: 'sling', share: 0.02 }], createRng(3))
    expect(units.reduce((s, u) => s + u.count, 0)).toBe(40)
    expect(units[0]!.key).toBe('spear')
    expect(units.find(u => u.key === 'sling')!.count).toBe(0)
    expect(splitByShares(10, [], createRng(1))).toEqual([])
  })
})

describe('budget', () => {
  it('fills up to the budget within the tolerance and takes each thing once', () => {
    const goods = [{ name: 'rope', value: 10 }, { name: 'lamp', value: 25 }, { name: 'tent', value: 60 }]
    const rng = createRng('pack')
    const used = new Set<string>()
    const taken = drawToBudget([{ weight: 1, draw: () => goods[Math.floor(rng() * goods.length)] }], {
      budget: 90, tolerance: 0.15, maxItems: 5, valueOf: g => g.value, accept: g => !used.has(g.name), onTake: g => used.add(g.name)
    }, rng)
    expect(taken.reduce((s, g) => s + g.value, 0)).toBeLessThanOrEqual(90 * 1.15)
    expect(new Set(taken.map(g => g.name)).size).toBe(taken.length)
  })
  it('tries again while a value is taken', () => {
    const names = ['Ada', 'Ada', 'Ben', 'Cy']
    let i = 0
    expect(retryWhile('Ada', n => n === 'Ada', () => names[++i]!, 8)).toBe('Ben')
    expect(retryWhile('Ada', () => true, n => n, 3)).toBe('Ada')
  })
})
