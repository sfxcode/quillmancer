import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { chainRoller, createRng, keptBefore } from '../src'
import type { ChainRow, ChainTable, NamedChainTable } from '../src'

// Deterministic: fixed seed, 200 runs
const params = { seed: 20240607, numRuns: 200 }

const SIDES = 6
const range = fc.tuple(fc.integer({ min: 1, max: SIDES }), fc.integer({ min: 0, max: 3 })).map(([from, w]) => ({ from, to: Math.min(SIDES, from + w) }))
const next = fc.oneof(
  fc.constant(undefined),
  fc.constantFrom('a', 'b', 'missing').map(table => ({ table })),
  fc.constant('inline' as const)
)

// Rows may leave gaps (or overlap), may carry a count, and may lead to a named table or an inline one
const row = (depth: number): fc.Arbitrary<ChainRow<string>> => fc.record({
  r: range,
  count: fc.option(fc.constantFrom('1d6', '2d4+1', '3'), { nil: undefined }),
  next: depth > 0 ? next : fc.constantFrom(undefined, { table: 'a' }),
  inline: depth > 0 ? chainTable(depth - 1) : fc.constant(undefined)
}).map(({ r, count, next, inline }) => ({
  ...r,
  text: `t${r.from}-${r.to}`,
  ...(count ? { count } : {}),
  ...(next === 'inline' && inline ? { next: inline } : next && next !== 'inline' ? { next } : {})
}))
const chainTable = (depth: number): fc.Arbitrary<ChainTable<string>> => fc.record({
  dice: fc.constant(`1d${SIDES}`),
  rows: fc.array(row(depth), { maxLength: 5 })
})
const named = (key: string): fc.Arbitrary<NamedChainTable<string>> => fc.record({
  key: fc.constant(key),
  dice: fc.constant(`1d${SIDES}`),
  before: fc.array(chainTable(1), { maxLength: 2 }),
  rows: fc.array(row(2), { maxLength: 5 })
})
const tablesArb = fc.record({ a: named('a'), b: named('b') })

describe('chain replay properties', () => {
  it('a reroll from any step reproduces the steps before it', () => {
    fc.assert(fc.property(tablesArb, fc.integer(), fc.integer(), (tables, seedA, seedB) => {
      const original = chainRoller(tables, createRng(seedA))
      original.rollNamed(tables.a)
      for (let index = 0; index <= original.steps.length; index++) {
        const again = chainRoller(tables, createRng(seedB), { fixed: keptBefore(original.steps, index) })
        again.rollNamed(tables.a)
        expect(again.steps.slice(0, index)).toEqual(original.steps.slice(0, index))
      }
    }), params)
  })
})
