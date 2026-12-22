import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { checkRows, rangesByWeight } from '../src'

// Deterministic: fixed seed, 200 runs
const params = { seed: 20240607, numRuns: 200 }

const weight = fc.oneof(
  fc.double({ min: 0, max: 1e6, noNaN: true }),
  fc.constantFrom(0, -1, Number.NaN, Infinity, -Infinity, Number.MIN_VALUE, 1e300)
)

describe('rangesByWeight properties', () => {
  it('covers 1..size with contiguous, non-overlapping rows at least `minimum` wide', () => {
    fc.assert(fc.property(
      fc.integer({ min: 1, max: 500 }), fc.integer({ min: 1, max: 5 }), fc.array(weight, { maxLength: 60 }),
      (size, minimum, weights) => {
        fc.pre(weights.length * minimum <= size)
        const rows = rangesByWeight(weights, { size, minimum })
        expect(rows).toHaveLength(weights.length)
        if (!rows.length) return
        expect(rows[0]!.from).toBe(1)
        expect(rows.at(-1)!.to).toBe(size)
        rows.forEach((row, i) => {
          expect(row.to - row.from + 1).toBeGreaterThanOrEqual(minimum)
          if (i > 0) expect(row.from).toBe(rows[i - 1]!.to + 1)
        })
        expect(checkRows(rows, { count: 1, sides: size, bonus: 0 })).toEqual([])
      }
    ), params)
  })

  it('throws a RangeError for a size or minimum that is no integer of at least 1', () => {
    const bad = fc.oneof(fc.double({ noInteger: true }), fc.integer({ max: 0 }), fc.constantFrom(Number.NaN, Infinity, -Infinity))
    fc.assert(fc.property(bad, fc.array(weight, { maxLength: 5 }), (value, weights) => {
      expect(() => rangesByWeight(weights, { size: value })).toThrow(RangeError)
      expect(() => rangesByWeight(weights, { minimum: value })).toThrow(RangeError)
    }), params)
  })

  it('throws a RangeError (and ends) when the rows do not fit', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 50 }), fc.integer({ min: 1, max: 5 }), (size, minimum) => {
      const weights = Array.from({ length: Math.floor(size / minimum) + 1 }, () => 1)
      expect(() => rangesByWeight(weights, { size, minimum })).toThrow(RangeError)
    }), params)
  })
})
