// Chains of tables, as city encounters roll them: a table may have tables rolled before it, a row may name how many
// (its own dice) and lead to a follow-up (an inline table or a named one), and every roll is a step. Rerolling from a
// step keeps the results before it, because they fix the path up to there. The tables are the ruleset's (often
// third-party content that must stay out of this package); this is only the walking and rolling.
import type { DiceOptions } from './dice.ts'
import { parseDice, rollDice } from './dice.ts'
import type { Rng } from './random.ts'
import type { TableFinding } from './table.ts'
import { checkRows } from './table.ts'

export interface ChainRow<A> {
  from: number
  to: number
  text: string
  // How many, rolled with the row ("1d6", "2d6+2")
  count?: string
  next?: ChainTable<A> | { table: string }
  actions?: readonly A[]
}

export interface ChainTable<A> {
  title?: string
  dice: string
  rows: readonly ChainRow<A>[]
}

export interface NamedChainTable<A> extends ChainTable<A> {
  key: string
  // Rolled before the table itself (who the soldiers serve)
  before?: readonly ChainTable<A>[]
}

export interface ChainStep {
  title: string
  dice: string
  result: number
  text: string
  count?: number
  // The table's key, or the parent's key and the path of an inline table, or a source the caller chose
  source: string
  // Results of rolls just before this step that found no row (a gap in the table), so a replay keeps its roll order
  gaps?: number[]
}

// A kept result of an earlier step
export interface FixedResult {
  result: number
  count?: number
}

export interface ChainOptions {
  dice?: DiceOptions
  // Follow-ups deeper than this are not rolled (default 8)
  maxDepth?: number
  // Results of the first steps, kept from an earlier roll
  fixed?: readonly FixedResult[]
}

export interface ChainRoller<A> {
  steps: ChainStep[]
  actions: A[]
  // A roll that takes the next kept result first (1 when the notation cannot be read)
  roll: (dice: string) => number
  // A step the caller rolled itself (a head table of its own)
  push: (step: ChainStep) => void
  rollNamed: (table: NamedChainTable<A>) => void
}

export function chainRoller<A>(tables: Readonly<Record<string, NamedChainTable<A>>>, rng: Rng, options: ChainOptions = {}): ChainRoller<A> {
  const steps: ChainStep[] = []
  const actions: A[] = []
  const fixed = options.fixed ?? []
  const maxDepth = options.maxDepth ?? 8
  // Fixed results are indexed by roll, not by step: a roll that finds no row adds no step
  let rollIndex = 0
  let pendingGaps: number[] = []
  const nextFixed = () => fixed[rollIndex]
  const addStep = (step: ChainStep) => {
    steps.push(pendingGaps.length ? { ...step, gaps: pendingGaps } : step)
    pendingGaps = []
  }
  const rollNotation = (notation: string) => {
    const dice = parseDice(notation, options.dice)
    return dice ? rollDice(dice, rng) : undefined
  }
  const roll = (dice: string) => {
    const result = nextFixed()?.result ?? rollNotation(dice)
    if (result === undefined) throw new Error(`Chain table: "${dice}" is not valid dice notation.`)
    rollIndex++
    return result
  }

  const rollTable = (table: ChainTable<A>, source: string, depth: number) => {
    if (depth > maxDepth) return
    const kept = nextFixed()
    const result = roll(table.dice)
    const row = table.rows.find(r => r.from <= result && result <= r.to)
    if (!row) {
      pendingGaps.push(result)
      return
    }
    const count = row.count ? (kept?.count ?? Math.max(1, rollNotation(row.count) ?? (Number(row.count) || 1))) : undefined
    addStep({ title: table.title ?? '', dice: table.dice, result, text: row.text, ...(count !== undefined ? { count } : {}), source })
    actions.push(...(row.actions ?? []))
    if (!row.next) return
    if ('table' in row.next) {
      const target = tables[row.next.table]
      if (target) rollNamed(target, depth + 1)
    } else {
      rollTable(row.next, `${source}>${row.from}`, depth + 1)
    }
  }
  const rollNamed = (table: NamedChainTable<A>, depth = 0) => {
    (table.before ?? []).forEach((b, i) => rollTable(b, `${table.key}#${i}`, depth))
    rollTable(table, table.key, depth)
  }
  return { steps, actions, roll, push: addStep, rollNamed: table => rollNamed(table, 0) }
}

// The kept results for a reroll from step `index` on, one per roll (a gap roll before a kept step is kept as well)
export function keptBefore(steps: readonly ChainStep[], index: number): FixedResult[] {
  return steps.slice(0, Math.max(0, index)).flatMap(s => [
    ...(s.gaps ?? []).map(result => ({ result })),
    { result: s.result, ...(s.count !== undefined ? { count: s.count } : {}) }
  ])
}

export type ChainFinding
  // A follow-up names a table that is not among the tables (the roller skips it silently)
  = | { code: 'unknownTable', source: string, row: number, table: string }
    // The dice of a table cannot be read (the roller throws when it rolls it)
    | { code: 'invalidDice', source: string, dice: string }
    // The count of a row cannot be read as dice or as a number (the roller falls back to 1)
    | { code: 'invalidCount', source: string, row: number, count: string }
    // A gap, overlap or range problem of a table's rows (see checkRows); `row` counts from 1
    | { code: 'rows', source: string, finding: TableFinding }

// Checks chain tables without rolling them. `source` names the table as a step does: the key, `key#i` for the i-th
// `before` table, and `parent>from` for an inline follow-up of the row starting at `from`.
export function checkChainTables<A>(tables: Readonly<Record<string, NamedChainTable<A>>>, options: { dice?: DiceOptions } = {}): ChainFinding[] {
  const findings: ChainFinding[] = []
  const checkTable = (table: ChainTable<A>, source: string) => {
    const dice = parseDice(table.dice, options.dice)
    if (!dice) findings.push({ code: 'invalidDice', source, dice: table.dice })
    for (const finding of checkRows(table.rows, dice ?? undefined)) findings.push({ code: 'rows', source, finding })
    table.rows.forEach((row, index) => {
      if (row.count && !parseDice(row.count, options.dice) && !Number.isFinite(Number(row.count))) {
        findings.push({ code: 'invalidCount', source, row: index + 1, count: row.count })
      }
      if (!row.next) return
      if ('table' in row.next) {
        if (!Object.hasOwn(tables, row.next.table)) findings.push({ code: 'unknownTable', source, row: index + 1, table: row.next.table })
      } else {
        checkTable(row.next, `${source}>${row.from}`)
      }
    })
  }
  for (const [mapKey, table] of Object.entries(tables)) {
    const key = table.key ?? mapKey
    ;(table.before ?? []).forEach((b, i) => checkTable(b, `${key}#${i}`))
    checkTable(table, key)
  }
  return findings
}
