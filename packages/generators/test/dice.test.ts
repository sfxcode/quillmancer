import { describe, expect, it } from 'vitest'
import { checkRows, diceDistribution, diceRange, formatDice, parseDice, rangePerResult, rollDice, rollTable, rowChance, rowFor } from '../src'

describe('dice', () => {
  it('parses d notation and extra letters of a ruleset', () => {
    expect(parseDice('2d6+1')).toEqual({ count: 2, sides: 6, bonus: 1 })
    expect(parseDice('d%')).toEqual({ count: 1, sides: 100, bonus: 0 })
    expect(parseDice('2W6')).toBeUndefined()
    expect(parseDice('2W6', { letters: ['w'] })).toEqual({ count: 2, sides: 6, bonus: 0 })
    expect(parseDice('21d6')).toBeUndefined()
    expect(parseDice('1d1')).toBeUndefined()
    expect(formatDice({ count: 1, sides: 6, bonus: -2 })).toBe('1d6-2')
    expect(diceRange({ count: 3, sides: 6, bonus: 0 })).toEqual({ min: 3, max: 18 })
  })

  it('rolls with the injected rng and knows the distribution', () => {
    expect(rollDice({ count: 2, sides: 6, bonus: 1 }, () => 0.999)).toBe(13)
    expect(rollDice({ count: 1, sides: 6, bonus: -2 }, () => 0)).toBe(-1)
    const d = diceDistribution({ count: 2, sides: 6, bonus: 0 })!
    expect(d.get(7)).toBeCloseTo(6 / 36)
    expect(diceDistribution({ count: 20, sides: 1000, bonus: 0 })).toBeUndefined()
  })
})

describe('tables', () => {
  const d6 = { count: 1, sides: 6, bonus: 0 }
  const rows = [{ from: 1, to: 3, text: 'rain' }, { from: 4, to: 6, text: 'sun' }]

  it('finds and rolls rows', () => {
    expect(rowFor(rows, 5)?.text).toBe('sun')
    expect(rowFor(rows, 7)).toBeUndefined()
    expect(rollTable(rows, d6, () => 0)).toEqual({ result: 1, row: rows[0] })
    expect(rowChance(rows[0]!, diceDistribution(d6))).toBeCloseTo(0.5)
    expect(rangePerResult({ count: 2, sides: 6, bonus: 0 })).toHaveLength(11)
    expect(rangePerResult({ count: 1, sides: 100, bonus: 0 })).toBeUndefined()
  })

  it('reports every problem as a code', () => {
    expect(checkRows(rows, d6)).toEqual([])
    expect(checkRows([{ from: 1.5, to: 2 }, { from: 4, to: 3 }, { from: 0, to: 2 }, { from: 2, to: 2 }], d6)).toEqual([
      { code: 'notInteger', row: 1 },
      { code: 'reversed', row: 2 },
      { code: 'outOfRange', row: 3, min: 1, max: 6 },
      { code: 'overlap', row: 3, other: 4 },
      { code: 'gaps', gaps: [{ from: 3, to: 6 }] }
    ])
  })
})
