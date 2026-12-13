// The imported Ironsworn oracle tables (C1): data/oracles.json, written by scripts/import.ts from the pinned Datasworn
// package. Every table by key, its rows as plain text; a row may name a follow-up table or say to roll twice.
import oracles from '../data/oracles.json' with { type: 'json' }

export interface OracleRow {
  from: number
  to: number
  text: string
  // A follow-up table, by key
  table?: string
  // Roll twice more on this table (below this row's band)
  twice?: true
}

export interface OracleTable {
  title: string
  group: string
  dice: string
  // Page of the Ironsworn rulebook
  page?: number
  rows: OracleRow[]
}

export const ORACLE_DATA = oracles as unknown as { source: { name: string, version: string }, tables: Record<string, OracleTable> }
export const ORACLE_TABLES: Readonly<Record<string, OracleTable>> = ORACLE_DATA.tables

// The texts of a table's rows, in order
export function oracleTexts(key: string): string[] {
  const table = ORACLE_TABLES[key]
  if (!table) throw new Error(`Unknown oracle table "${key}"`)
  return table.rows.map(r => r.text)
}
