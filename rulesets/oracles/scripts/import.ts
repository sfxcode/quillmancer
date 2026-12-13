// Import of the Ironsworn oracle tables. Not shipped: run it after fetch-sources.mjs.
//
//   node rulesets/oracles/scripts/import.ts
//
// Reads the pinned Datasworn data, keeps the oracle groups listed below (each table must carry the CC BY 4.0 licence)
// and writes data/oracles.json: every table by key with its rows as plain text. Markdown is reduced to its text (links
// into the atlas, which stays out, keep only their label). A row that names a follow-up table keeps its key; a row
// that says to roll twice on its own table is marked, the ruleset turns it into two rolls.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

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
  // The group it belongs to (`settlement`, `name` …)
  group: string
  dice: string
  page?: number
  rows: OracleRow[]
}

// The oracle groups that are taken (ids below `classic/oracles/`); the move tables are rules, not oracles for stories
export const GROUPS = ['action_and_theme', 'character', 'name', 'place', 'settlement', 'turning_point', 'moves/ask_the_oracle'] as const
const LICENCE = 'https://creativecommons.org/licenses/by/4.0'
const PREFIX = 'classic/oracles/'

type Loose = Record<string, unknown>
interface DataswornRow { min: number | null, max: number | null, text: string, oracle_rolls?: Array<{ oracle: string | null, auto: boolean, number_of_rolls: number }> }

// `settlement/name/landscape_feature` → `settlement-name-landscape-feature`; the ask-the-oracle odds lose `moves`
export function keyOf(id: string): string {
  return id.slice(PREFIX.length).replace(/^moves\//, '').replace(/[/_]/g, '-')
}

// Markdown to text: links keep their label, bold and italics their words; a stray trailing comma goes
export function plainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/__([^_]+)__|\*\*([^*]+)\*\*/g, (_, a?: string, b?: string) => a ?? b ?? '')
    .replace(/(?<![\w*])\*([^*]+)\*\B/g, '$1')
    .replace(/,\s*$/, '')
    .trim()
}

interface Source { license?: string, page?: number }

// Every table with rows, and the source it falls under: its own, or (for the columns of a shared table) its parent's
function tablesIn(node: unknown, inherited: Source | undefined, found: Map<string, { table: Loose, source?: Source }>): void {
  if (Array.isArray(node)) return node.forEach(n => tablesIn(n, inherited, found))
  if (!node || typeof node !== 'object') return
  const n = node as Loose
  const source = (n._source as Source | undefined) ?? inherited
  if (typeof n._id === 'string' && n._id.startsWith(PREFIX) && Array.isArray(n.rows) && n.rows.length) found.set(n._id, { table: n, source })
  for (const [key, value] of Object.entries(n)) if (key !== '_source') tablesIn(value, source, found)
}

export function convertOracles(data: { oracles: unknown }): Record<string, OracleTable> {
  const found = new Map<string, { table: Loose, source?: Source }>()
  tablesIn(data.oracles, undefined, found)
  const tables: Record<string, OracleTable> = {}
  for (const [id, { table: t, source }] of found) {
    const path = id.slice(PREFIX.length)
    const group = GROUPS.find(g => path === g || path.startsWith(`${g}/`))
    if (!group) continue
    if (source?.license !== LICENCE) throw new Error(`${id}: licence ${source?.license}, expected ${LICENCE}`)
    const rows = (t.rows as DataswornRow[]).filter(r => r.min !== null && r.max !== null).map((r): OracleRow => {
      const roll = r.oracle_rolls?.[0]
      const row: OracleRow = { from: r.min!, to: r.max!, text: plainText(r.text) }
      if (roll?.oracle) row.table = keyOf(roll.oracle)
      else if (roll && roll.number_of_rolls === 2) row.twice = true
      return row
    })
    tables[keyOf(id)] = { title: String(t.name), group: group.replace(/^moves\//, '').replace(/_/g, '-'), dice: String(t.dice ?? '1d100'), ...(source?.page ? { page: source.page } : {}), rows }
  }
  return tables
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url)
if (isMain) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const pinned = JSON.parse(readFileSync(join(root, 'sources.json'), 'utf8')) as { package: { name: string, version: string, data: string } }
  const file = join(root, 'sources', pinned.package.data)
  if (!existsSync(file)) throw new Error(`${file} is missing: run scripts/fetch-sources.mjs first`)
  const tables = convertOracles(JSON.parse(readFileSync(file, 'utf8')) as { oracles: unknown })
  mkdirSync(join(root, 'data'), { recursive: true })
  const out = { source: { name: pinned.package.name, version: pinned.package.version }, tables }
  writeFileSync(join(root, 'data', 'oracles.json'), `${JSON.stringify(out, null, 1)}\n`)
  const rows = Object.values(tables).reduce((sum, t) => sum + t.rows.length, 0)
  console.log(`${Object.keys(tables).length} tables, ${rows} rows`)
}
