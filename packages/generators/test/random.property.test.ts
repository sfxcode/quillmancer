import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { between, chance, createRng, d100, pick, pickOne, rollDice, sample, seededIds, shuffle } from '../src'
import type { Rng } from '../src'

// Deterministic: fixed seed, 200 runs
const params = { seed: 20240607, numRuns: 200 }

// Edge values first, then any value in [0, 1]; a fixed rng returns its value forever, a sequence cycles through them
const edge = fc.constantFrom(0, 1 - Number.EPSILON, 1)
const unit = fc.oneof(edge, fc.double({ min: 0, max: 1, noNaN: true }))
const rngOf = fc.array(unit, { minLength: 1, maxLength: 12 }).map((values): Rng => {
  let i = 0
  return () => values[i++ % values.length]!
})
const list = fc.array(fc.integer(), { maxLength: 30 })

describe('rng helper properties', () => {
  it('between stays within the bounds in either order', () => {
    fc.assert(fc.property(fc.integer({ min: -1000, max: 1000 }), fc.integer({ min: -1000, max: 1000 }), rngOf, (a, b, rng) => {
      const n = between(a, b, rng)
      expect(Number.isInteger(n)).toBe(true)
      expect(n).toBeGreaterThanOrEqual(Math.min(a, b))
      expect(n).toBeLessThanOrEqual(Math.max(a, b))
    }), params)
  })

  it('d100 and rollDice stay in range', () => {
    fc.assert(fc.property(rngOf, fc.integer({ min: 1, max: 20 }), fc.integer({ min: 2, max: 1000 }), fc.integer({ min: -20, max: 20 }), (rng, count, sides, bonus) => {
      const n = d100(rng)
      expect(n >= 1 && n <= 100).toBe(true)
      const r = rollDice({ count, sides, bonus }, rng)
      expect(r).toBeGreaterThanOrEqual(count + bonus)
      expect(r).toBeLessThanOrEqual(count * sides + bonus)
    }), params)
  })

  it('chance with edge rngs follows p', () => {
    expect(chance(0, () => 0)).toBe(false)
    expect(chance(1, () => 1 - Number.EPSILON)).toBe(true)
  })

  it('pick and pickOne return a member', () => {
    fc.assert(fc.property(list, rngOf, (items, rng) => {
      const one = pick(items, rng)
      if (!items.length) {
        expect(one).toBeUndefined()
        expect(() => pickOne(items, rng)).toThrow()
      } else {
        expect(items).toContain(one)
        expect(items).toContain(pickOne(items, rng))
      }
    }), params)
  })

  it('shuffle is a permutation that keeps the input untouched', () => {
    fc.assert(fc.property(list, rngOf, (items, rng) => {
      const before = [...items]
      const out = shuffle(items, rng)
      expect(items).toEqual(before)
      expect(out).toHaveLength(items.length)
      expect([...out].sort((a, b) => a - b)).toEqual([...items].sort((a, b) => a - b))
      expect(out.every(v => v !== undefined)).toBe(true)
    }), params)
  })

  it('sample returns distinct positions of the requested size', () => {
    fc.assert(fc.property(fc.uniqueArray(fc.integer(), { maxLength: 30 }), fc.integer({ min: -2, max: 40 }), rngOf, (items, n, rng) => {
      const out = sample(items, n, rng)
      expect(out).toHaveLength(Math.max(0, Math.min(n, items.length)))
      expect(new Set(out).size).toBe(out.length)
      expect(out.every(v => items.includes(v))).toBe(true)
    }), params)
  })

  it('sample keeps duplicates of the list as separate elements', () => {
    fc.assert(fc.property(list, rngOf, (items, rng) => {
      const out = sample(items, items.length, rng)
      expect([...out].sort((a, b) => a - b)).toEqual([...items].sort((a, b) => a - b))
    }), params)
  })

  it('seededIds give ids of the right length and alphabet, never "undefined"', () => {
    fc.assert(fc.property(rngOf, fc.integer({ min: 1, max: 24 }), (rng, length) => {
      const next = seededIds(rng, length)
      for (let i = 0; i < 5; i++) {
        const id = next()
        expect(id).toMatch(/^[0-9a-z]+$/)
        expect(id).toHaveLength(length)
        expect(id).not.toContain('undefined')
      }
    }), params)
  })

  it('createRng stays in [0, 1) for any seed', () => {
    fc.assert(fc.property(fc.oneof(fc.integer(), fc.string()), (seed) => {
      const rng = createRng(seed)
      for (let i = 0; i < 20; i++) {
        const v = rng()
        expect(v >= 0 && v < 1).toBe(true)
      }
    }), params)
  })
})
