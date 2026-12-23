import { describe, expect, it } from 'vitest'
import { checkRows, createRng, weightedDistinct, rangesByWeight } from '../src'

describe('rangesByWeight', () => {
  it('covers 1..size in proportion, without gaps', () => {
    const rows = rangesByWeight([3, 1, 1])
    expect(rows).toEqual([{ from: 1, to: 60 }, { from: 61, to: 80 }, { from: 81, to: 100 }])
    expect(checkRows(rows, { count: 1, sides: 100, bonus: 0 })).toEqual([])
  })

  it('keeps every row at the minimum and fixes rounding on the widest rows', () => {
    const rows = rangesByWeight([100, 1, 1, 1], { minimum: 2 })
    expect(rows.map(r => r.to - r.from + 1)).toEqual([94, 2, 2, 2])
    const odd = rangesByWeight([1, 1, 1], { size: 20 })
    expect(odd.at(-1)!.to).toBe(20)
    expect(odd.map(r => r.to - r.from + 1).sort()).toEqual([6, 7, 7])
  })
})

describe('rangesByWeight with unusable input', () => {
  it('returns no rows for no weights', () => {
    expect(rangesByWeight([])).toEqual([])
  })

  it('splits evenly when no weight is positive and finite', () => {
    expect(rangesByWeight([0, 0], { size: 10 })).toEqual([{ from: 1, to: 5 }, { from: 6, to: 10 }])
    expect(rangesByWeight([1, Number.NaN], { size: 10 })).toEqual([{ from: 1, to: 5 }, { from: 6, to: 10 }])
  })

  it('throws instead of looping when the rows do not fit', () => {
    expect(() => rangesByWeight([1, 1, 1], { size: 2 })).toThrow(RangeError)
    expect(() => rangesByWeight([1, 1], { size: 5, minimum: 3 })).toThrow(RangeError)
  })
})

describe('weightedDistinct', () => {
  it('draws different values, at most as many as there are', () => {
    const list = ['a', 'b', 'c'].map((value, i) => ({ value, weight: i + 1 }))
    const drawn = weightedDistinct(list, 5, createRng(1))
    expect([...drawn].sort()).toEqual(['a', 'b', 'c'])
    expect(weightedDistinct(list, 2, createRng(1))).toEqual(drawn.slice(0, 2))
  })

  it('favours heavy values and takes the last when no weight is left', () => {
    const heavy = { value: 'heavy', weight: 99 }
    let first = 0
    for (let seed = 1; seed <= 200; seed++) if (weightedDistinct([{ value: 'light', weight: 1 }, heavy], 1, createRng(seed))[0] === 'heavy') first++
    expect(first).toBeGreaterThan(180)
    expect(weightedDistinct([{ value: 'x', weight: 0 }, { value: 'y', weight: 0 }], 1, () => 0.3)).toEqual(['y'])
  })
})

describe('checkRows overlap', () => {
  it('finds a row inside a wide row and the rows after it', () => {
    const rows = [{ from: 1, to: 10 }, { from: 2, to: 3 }, { from: 4, to: 5 }]
    expect(checkRows(rows, undefined)).toEqual([
      { code: 'overlap', row: 1, other: 2 },
      { code: 'overlap', row: 1, other: 3 }
    ])
  })

  it('reports nothing for rows that only touch', () => {
    expect(checkRows([{ from: 1, to: 5 }, { from: 6, to: 9 }], undefined)).toEqual([])
  })

  it('does not let a negative weight skew weightedDistinct', () => {
    const list = [{ value: 'a', weight: -50 }, { value: 'b', weight: 1 }]
    for (let seed = 0; seed < 20; seed++) expect(weightedDistinct(list, 1, createRng(seed))).toEqual(['b'])
  })
})

describe('rangesByWeight with an invalid size or minimum', () => {
  it('throws a RangeError instead of looping', () => {
    expect(() => rangesByWeight([1, 1], { size: 100.5 })).toThrow(RangeError)
    expect(() => rangesByWeight([1, 1], { size: Number.NaN })).toThrow(RangeError)
    expect(() => rangesByWeight([1, 1], { size: 0 })).toThrow(RangeError)
    expect(() => rangesByWeight([1, 1], { minimum: 0 })).toThrow(RangeError)
    expect(() => rangesByWeight([1, 1], { minimum: 1.5 })).toThrow(RangeError)
  })
})
