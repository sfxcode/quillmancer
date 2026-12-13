import { describe, expect, it } from 'vitest'
import { createRng, intBetween, pick, sample, seedFrom, shuffle, weighted, weightedBy } from '../src'

describe('seeded randomness', () => {
  it('gives the same numbers for the same seed, text or number', () => {
    const a = createRng('Glasmarsh')
    const b = createRng(seedFrom('Glasmarsh'))
    const first = Array.from({ length: 5 }, () => a())
    expect(Array.from({ length: 5 }, () => b())).toEqual(first)
    expect(first.every(x => x >= 0 && x < 1)).toBe(true)
    expect(createRng('Osk')()).not.toBe(first[0])
  })

  it('keeps the algorithm stable (FNV-1a seed, mulberry32)', () => {
    expect(seedFrom('')).toBe(0x811C9DC5)
    expect(seedFrom('a')).toBe(0xE40C292C)
    const rng = createRng(1)
    expect([rng(), rng()].map(x => Math.round(x * 1e9))).toEqual([627073941, 2735721])
  })
})

describe('draws', () => {
  const fixed = (...values: number[]) => () => values.shift() ?? 0

  it('picks evenly, by weight and whole numbers', () => {
    expect(pick(['a', 'b', 'c'], fixed(0.5))).toBe('b')
    expect(pick([], fixed(0.5))).toBeUndefined()
    expect(intBetween(fixed(0.999), 1, 6)).toBe(6)
    const list = [{ id: 'common', weight: 3 }, { id: 'rare' }]
    expect(weighted(list, fixed(0.74)).id).toBe('common')
    expect(weighted(list, fixed(0.76)).id).toBe('rare')
    expect(weightedBy([{ w: 0 }, { w: 2 }], fixed(0), x => x.w)).toEqual({ w: 2 })
  })

  it('shuffles a copy and samples without repeats', () => {
    const list = [1, 2, 3, 4, 5]
    const rng = createRng('Ferry of Osk')
    const mixed = shuffle(list, rng)
    expect(mixed.toSorted()).toEqual(list)
    expect(list).toEqual([1, 2, 3, 4, 5])
    const three = sample(list, 3, createRng(7))
    expect(new Set(three).size).toBe(3)
    expect(sample(list, 9, createRng(7))).toHaveLength(5)
  })
})
