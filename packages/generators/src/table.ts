// Random tables: rows with a range of results (`from`–`to`), the row for a roll, and the checks a table must pass –
// whole numbers, ranges inside the roll, no overlaps, no gaps. Findings are codes with parameters; the caller words
// them in its language.
import type { Dice } from './dice.ts'
import { diceRange, rollDice } from './dice.ts'

export interface TableRow {
  from: number
  to: number
}

export type TableFinding
  = | { code: 'notInteger', row: number }
    | { code: 'reversed', row: number }
    | { code: 'outOfRange', row: number, min: number, max: number }
    | { code: 'overlap', row: number, other: number }
    | { code: 'gaps', gaps: Array<{ from: number, to: number }> }

/**
 * The row whose range holds the result. When rows overlap, the first matching row in array order wins; `checkRows`
 * reports overlaps. Returns undefined when no row holds the result.
 */
export function rowFor<R extends TableRow>(rows: readonly R[], result: number): R | undefined {
  return rows.find(row => row.from <= result && result <= row.to)
}

// Rolls the dice and returns the result with its row (undefined when no row holds it)
export function rollTable<R extends TableRow>(rows: readonly R[], dice: Dice, rng: () => number): { result: number, row?: R } {
  const result = rollDice(dice, rng)
  const row = rowFor(rows, result)
  return row ? { result, row } : { result }
}

// Row numbers in the findings count from 1, in the order of the rows given
export function checkRows(rows: readonly TableRow[], dice: Dice | undefined): TableFinding[] {
  const findings: TableFinding[] = []
  const range = dice ? diceRange(dice) : undefined
  rows.forEach((row, index) => {
    const nr = index + 1
    if (!Number.isInteger(row.from) || !Number.isInteger(row.to)) findings.push({ code: 'notInteger', row: nr })
    else if (row.from > row.to) findings.push({ code: 'reversed', row: nr })
    else if (range && (row.from < range.min || row.to > range.max)) findings.push({ code: 'outOfRange', row: nr, ...range })
  })
  const valid = rows
    .map((row, index) => ({ ...row, nr: index + 1 }))
    .filter(row => Number.isInteger(row.from) && Number.isInteger(row.to) && row.from <= row.to)
    .sort((a, b) => a.from - b.from)
  // Each row is compared with the row that reaches furthest so far, so a short row inside a wide one doesn't hide it
  let reach = valid[0]
  for (let i = 1; i < valid.length; i++) {
    const current = valid[i]!
    if (current.from <= reach!.to) findings.push({ code: 'overlap', row: reach!.nr, other: current.nr })
    if (current.to > reach!.to) reach = current
  }
  if (range && valid.length) {
    const gaps: Array<{ from: number, to: number }> = []
    let next = range.min
    for (const row of valid) {
      if (row.from > next) gaps.push({ from: next, to: row.from - 1 })
      next = Math.max(next, row.to + 1)
    }
    if (next <= range.max) gaps.push({ from: next, to: range.max })
    if (gaps.length) findings.push({ code: 'gaps', gaps })
  }
  return findings
}

// The chance of a row (0–1) from a distribution (see diceDistribution)
export function rowChance(row: TableRow, distribution: Map<number, number> | undefined): number | undefined {
  if (!distribution) return undefined
  let sum = 0
  for (let n = row.from; n <= row.to; n++) sum += distribution.get(n) ?? 0
  return sum
}

// One row range per possible result, for small ranges (2d6: 2 … 12); undefined when there are more than `max`
export function rangePerResult(dice: Dice | undefined, max = 20): TableRow[] | undefined {
  if (!dice) return undefined
  const { min, max: highest } = diceRange(dice)
  if (highest - min + 1 > max) return undefined
  return Array.from({ length: highest - min + 1 }, (_, i) => ({ from: min + i, to: min + i }))
}

export interface RangeOptions {
  // The results the rows cover, 1..size (default 100, a d100)
  size?: number
  // The narrowest a row may be (default 1)
  minimum?: number
}

/**
 * Rows over 1..size in proportion to the weights, each at least `minimum` wide: rounded first, then the rounding is
 * fixed one step at a time on the widest rows (never below the minimum), so the last row ends exactly at `size`.
 * No randomness. No rows give no rows; weights that are not positive and finite count as even.
 * @throws RangeError when `size` or `minimum` is not an integer of at least 1, or when rows × minimum exceed size
 */
export function rangesByWeight(rawWeights: readonly number[], options: RangeOptions = {}): TableRow[] {
  const size = options.size ?? 100
  const minimum = options.minimum ?? 1
  if (!Number.isInteger(size) || size < 1) throw new RangeError(`rangesByWeight: size must be an integer of at least 1, got ${size}`)
  if (!Number.isInteger(minimum) || minimum < 1) throw new RangeError(`rangesByWeight: minimum must be an integer of at least 1, got ${minimum}`)
  if (!rawWeights.length) return []
  if (rawWeights.length * minimum > size) throw new RangeError(`rangesByWeight: ${rawWeights.length} rows of at least ${minimum} do not fit into ${size}`)
  const usable = rawWeights.every(w => Number.isFinite(w) && w >= 0) && rawWeights.some(w => w > 0)
  const weights = usable ? rawWeights : rawWeights.map(() => 1)
  const total = weights.reduce((sum, w) => sum + w, 0)
  const widths = weights.map(w => Math.max(minimum, Math.round((w / total) * size)))
  let diff = size - widths.reduce((sum, n) => sum + n, 0)
  const widest = widths.map((n, i) => ({ n, i })).sort((a, b) => b.n - a.n)
  for (let k = 0; diff !== 0; k = (k + 1) % widest.length) {
    const i = widest[k]!.i
    if (diff > 0) {
      widths[i]!++
      diff--
    } else if (widths[i]! > minimum) {
      widths[i]!--
      diff++
    }
  }
  let from = 1
  return widths.map((width) => {
    const row = { from, to: from + width - 1 }
    from = row.to + 1
    return row
  })
}
