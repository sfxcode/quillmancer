// The oracle tables as the engine's chain tables (`chainRoller`): a follow-up row leads to its table, a "roll twice"
// row to a table of its own that rolls the same table twice below that row's band (so it cannot come up again).
import type { ChainRow, ChainStep, NamedChainTable } from '@sfxcode/quillmancer-generators'
import type { OracleTable } from './data.ts'
import { ORACLE_TABLES } from './data.ts'

export type OracleChainTables = Readonly<Record<string, NamedChainTable<never>>>

// Key of the table that rolls `key` twice
export const twiceKey = (key: string): string => `${key}+twice`

export function chainTablesOf(tables: Readonly<Record<string, OracleTable>>): OracleChainTables {
  const chained: Record<string, NamedChainTable<never>> = {}
  for (const [key, table] of Object.entries(tables)) {
    const rows: ChainRow<never>[] = table.rows.map(r => ({
      from: r.from,
      to: r.to,
      text: r.text,
      ...(r.table ? { next: { table: r.table } } : r.twice ? { next: { table: twiceKey(key) } } : {})
    }))
    chained[key] = { key, title: table.title, dice: table.dice, rows }
    const twice = table.rows.find(r => r.twice)
    if (twice) {
      const below = { title: table.title, dice: `1d${twice.from - 1}`, rows: rows.filter(r => r.to < twice.from) }
      chained[twiceKey(key)] = { key: twiceKey(key), ...below, before: [below] }
    }
  }
  return chained
}

export const ORACLE_CHAIN_TABLES: OracleChainTables = chainTablesOf(ORACLE_TABLES)

// The table a step was rolled on (`settlement-trouble+twice#0` → `settlement-trouble`)
const baseKey = (source: string): string => source.replace(/\+twice(?:#\d+)?$/, '')

// The results in the steps of a roll, without the "roll twice" marker rows; with a key, only that table's
export function resultsOf(steps: readonly ChainStep[], key?: string): string[] {
  return steps.filter((s) => {
    const base = baseKey(s.source)
    if (key !== undefined && base !== key) return false
    return !ORACLE_TABLES[base]?.rows.some(r => r.twice && r.text === s.text && r.from <= s.result && s.result <= r.to)
  }).map(s => s.text)
}
