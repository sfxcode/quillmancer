// Coins, adventuring gear, ammunition, foci, mounts, tack, ships and tools of an SRD 5.2.1 edition. The tables are
// read from the text as printed (one table row on one line, two tables may share a line); tools are entries of the
// running text: "Name (cost)", then "Ability: … Weight: …", then perhaps a list of variants.
import { COPPER } from './vocabulary.ts'
import type { Ability, Coin, GearTable, Vocabulary } from './vocabulary.ts'

export type GearKind = GearTable | 'tool' | 'tool-variant' | 'food'

export interface ParsedGear {
  name: string
  kind: GearKind
  weightKg: number | null
  priceCp: number | null
  // ammunition: pieces per bundle; mounts: carrying capacity in kg; tools: ability; variants: the tool's name
  amount?: number
  capacityKg?: number
  ability?: Ability
  variantOf?: string
  // food: the group it is listed under ("Meal"), and its place in the group
  group?: string
  ship?: { crew: number, passengers: number | null, ac: number, hp: number, damageThreshold: number | null }
  bucket: string
  features: string[]
  fingerprint: string
}

export interface ParsedCoin {
  name: string
  coin: Coin
  valueCp: number
  fingerprint: string
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const dash = /^[−–—-]$/

export function parseCoins(rows: readonly string[], v: Vocabulary): ParsedCoin[] {
  const coins = Object.entries(v.equipment.coins) as [Coin, string][]
  const rx = new RegExp(`^\\s*(\\S.*?) \\((${coins.map(([, a]) => a).join('|')})\\)\\s+(\\d+(?:/\\d+)?)(?:\\s|$)`)
  const found = new Map<Coin, ParsedCoin>()
  for (const line of rows) {
    const m = rx.exec(line)
    const coin = m && coins.find(([, a]) => a === m[2])![0]
    if (!m || !coin || found.has(coin)) continue
    found.set(coin, { name: m[1]!, coin, valueCp: COPPER[coin], fingerprint: coin })
  }
  return [...found.values()]
}

// The row of each table: named groups name, weight / capacity, cost and the table's own columns
function rowSource(table: GearTable, v: Vocabulary): string {
  const g = v.gear
  const name = `(?<name>[^\\s(][^\\s]*(?: [^\\s]+)*?)`
  const value = `(?:${g.weight}|[−–—])`
  const cost = `(?<cost>${g.cost})`
  switch (table) {
    case 'ammunition':
      return `${name}\\s+(?<amount>\\d+)\\s+\\S+\\s+(?<weight>${value})\\s+${cost}`
    case 'mount':
      return `${name}\\s+(?<capacity>${g.weight})\\s+${cost}`
    case 'ship':
      return `${name}\\s+[\\d½.,]+ ${g.speed}\\s+(?<crew>\\d+)\\s+(?<passengers>\\d+|[−–—])\\s+(?:[\\d/½,]+|[−–—])\\s+(?<ac>\\d+)\\s+(?<hp>\\d+)\\s+(?<threshold>\\d+|[−–—])\\s+${cost}`
    default:
      return `${name}\\s+(?<weight>${value})\\s+${cost}`
  }
}

// Reads one table: from its title, within the title's column, until the next table, a page footer or maxLines
export function parseTable(rows: readonly string[], table: GearTable, v: Vocabulary): ParsedGear[] {
  const spec = v.gear.tables[table]
  const others = Object.values(v.gear.tables).map(t => t.title).filter(t => t !== spec.title)
  // a row: a cell boundary (line start or two spaces) before the name
  const out: ParsedGear[] = []
  // the title is a cell of its line (two tables may stand side by side), the header follows within four lines
  let start = -1
  let column = 0
  let to = 0
  for (let i = 0; i < rows.length && start < 0; i++) {
    for (const cell of rows[i]!.matchAll(/\S+(?: \S+)*/g)) {
      if (!spec.title.test(cell[0])) continue
      const header = rows.slice(i, i + 5).map(r => ({ r, m: spec.header.exec(r.slice(cell.index)) })).find(x => x.m)
      if (!header) continue
      start = i
      column = cell.index
      to = spec.width ? column + spec.width : column + header.m!.index + header.m![0].length + 6
      break
    }
  }
  if (start < 0) return out
  const from = Math.max(0, column - 2)
  const row = new RegExp(`(?<=^|\\s{2})${rowSource(table, v)}(?=\\s|$)`, 'g')
  const weightOnly = new RegExp(`^(?:${v.gear.weight})$`)
  const costOnly = new RegExp(`^(?:${v.gear.cost})$`)
  let group = ''
  const orphans: { names: string[], weights: string[], costs: string[] } = { names: [], weights: [], costs: [] }
  for (let i = start + 1; i < Math.min(rows.length, start + spec.maxLines); i++) {
    const line = rows[i]!
    if (v.footer.test(line.trim())) break
    const part = line.slice(from, to)
    if (others.some(t => t.test(part.trim()))) break
    const matches = [...part.matchAll(row)]
    if (!matches.length) {
      const text = part.trim()
      if (!text) continue
      if (weightOnly.test(text)) orphans.weights.push(text)
      else if (costOnly.test(text)) orphans.costs.push(text)
      else if (v.gear.groups?.includes(text)) group = text
      else if (/^\p{Lu}[\p{L}’' -]*$/u.test(text) && text.length < 30) orphans.names.push(text)
      continue
    }
    for (const m of matches) {
      const r = m.groups!
      let name = r.name!
      // a group's rows are indented under it ("Saddle" / "  Exotic"); a bracket on the next line belongs to the name
      if (group && from + (m.index ?? 0) > column + 1) name = `${group}, ${name}`
      else group = ''
      // (the next line with text in the name's column; it must start there)
      const at = from + (m.index ?? 0) + (m[0].match(/^\s*/)?.[0].length ?? 0)
      const below = rows.slice(i + 1, i + 3).map(r => r.slice(at - 1, at + name.length + 16)).find(r => r.trim()) ?? ''
      const bracket = /^\s?(\([^)]+\))(?:\s{2,}|\s*$)/.exec(below)
      if (bracket) name = `${name} ${bracket[1]}`
      out.push(item(table, name, r, v))
    }
  }
  // rows broken apart by the layout: names in one place, their weights and costs below, in the same order
  const n = orphans.weights.length
  if (n && n === orphans.costs.length && orphans.names.length >= n) {
    orphans.names.slice(-n).forEach((name, k) => out.push(item(table, name, { weight: orphans.weights[k], cost: orphans.costs[k] }, v)))
  }
  return out
}

const num = (text: string | undefined) => (!text || dash.test(text) ? null : Number(text))

function item(kind: GearKind, name: string, r: Record<string, string | undefined>, v: Vocabulary, extra: Partial<ParsedGear> = {}): ParsedGear {
  const e = v.equipment
  const weightKg = r.weight === undefined ? null : e.weightKg(r.weight.replace(/\s*\(.*\)$/, '').replace(/[−–]/, '—'))
  const priceCp = r.cost ? e.priceCp(r.cost) : null
  const g: ParsedGear = { name, kind, weightKg, priceCp, ...extra, bucket: '', features: [], fingerprint: '' }
  if (r.amount) g.amount = Number(r.amount)
  if (r.capacity) g.capacityKg = e.weightKg(r.capacity) ?? undefined
  if (r.crew) g.ship = { crew: Number(r.crew), passengers: num(r.passengers), ac: Number(r.ac), hp: Number(r.hp), damageThreshold: num(r.threshold) }
  g.bucket = [kind, weightKg, priceCp, g.amount, g.capacityKg, g.ability, g.ship && Object.values(g.ship).join('/')].join('|')
  g.fingerprint = g.bucket
  return g
}

// Tools from the running text, with their variants (gaming sets, musical instruments)
export function parseTools(lines: readonly string[], v: Vocabulary): ParsedGear[] {
  const t = v.gear.tool
  const heading = new RegExp(`^(?<name>[^()]+?) \\((?<cost>${v.gear.cost}|${escape(t.varies)})\\)$`)
  const abilities = Object.entries(t.abilities) as [Ability, string][]
  const stats = new RegExp(`^${escape(t.ability)}: (?<ability>${abilities.map(([, w]) => w).join('|')})\\s+${escape(t.weight)}: (?<weight>.+)$`)
  const out: ParsedGear[] = []
  for (let i = 0; i < lines.length; i++) {
    const h = heading.exec(lines[i]!.trim())
    if (!h) continue
    const next = lines.slice(i + 1, i + 3).find(l => l.trim())?.trim() ?? ''
    const s = stats.exec(next)
    if (!s) continue
    const ability = abilities.find(([, w]) => w === s.groups!.ability)![0]
    const weight = s.groups!.weight!.trim()
    const priced = h.groups!.cost !== t.varies
    const tool = item('tool', h.groups!.name!, { weight: weight === t.weightVaries ? undefined : weight, cost: priced ? h.groups!.cost : undefined }, v, { ability })
    tool.bucket = tool.fingerprint = [tool.bucket, priced].join('|')
    out.push(tool)
    // the variants: "Variants: Bagpipes (30 GP, 6 lb.), drum (6 GP, 3 lb.), dul-" / "cimer (25 GP, 10 lb.), …"
    const at = lines.slice(i + 1, i + 12).findIndex(l => l.trim().startsWith(`${t.variants}:`))
    if (at < 0 || priced) continue
    let text = ''
    for (let k = i + 1 + at; k < lines.length; k++) {
      const l = lines[k]!.trim()
      // the list goes on over blank lines and page breaks while a word, a bracket or the list is open
      const open = /[-,]$/.test(text) || (text.match(/\(/g) ?? []).length > (text.match(/\)/g) ?? []).length
        || lines.slice(k + 1, k + 4).find(x => x.trim())?.trim().startsWith('(')
      if (!l && open) continue
      if (!l || (k > i + 1 + at && heading.test(l))) break
      text = text.endsWith('-') && /^\p{Ll}/u.test(l) ? `${text.slice(0, -1)}${l}` : `${text} ${l}`.trim()
    }
    const variant = new RegExp(`(?<name>[^,():]+?)\\s+\\((?<cost>${v.gear.cost})(?:, (?<weight>[^)]+))?\\)`, 'g')
    for (const m of text.replace(`${t.variants}:`, '').matchAll(variant)) {
      const name = m.groups!.name!.trim().replace(/^\p{Ll}/u, c => c.toUpperCase())
      const w = m.groups!.weight ?? (weight === t.weightVaries ? undefined : weight)
      out.push(item('tool-variant', name, { weight: w, cost: m.groups!.cost }, v, { ability, variantOf: tool.name }))
    }
  }
  return out
}

// Food, drink and lodging: two columns of name and cost inside the table, read down the left one, then the right one;
// a row indented under a group line belongs to it ("Meal" / "  Modest"). The table may go on over a page break.
export function parseFood(rows: readonly string[], v: Vocabulary): ParsedGear[] {
  const f = v.gear.food
  const cell = new RegExp(`^(\\s*)(\\S(?:.*?\\S)?)\\s+(${v.gear.cost})(?=\\s{2,}|\\s*$)`)
  const entries: { indent: boolean, name: string, cost?: string }[] = []
  let i = rows.findIndex((l, k) => l.split(/\s{2,}/).some(c => f.title.test(c.trim())) && rows.slice(k, k + 4).some(r => f.header.test(r)))
  if (i < 0) return []
  let end = Math.min(rows.length, i + 60)
  while (i < end) {
    const h = rows.slice(i, i + 8).findIndex(r => f.header.test(r))
    if (h < 0) break
    const header = rows[i + h]!
    const m = f.header.exec(header)!
    // the second column starts at the second name header, the table ends a little after the last cost header
    const left = m.index
    const right = m.index + m[0].search(/\s{2,}\S+\s+\S+$/) + m[0].slice(m[0].search(/\s{2,}\S+\s+\S+$/)).search(/\S/)
    const stop = m.index + m[0].length + 2
    const block: [typeof entries, typeof entries] = [[], []]
    for (i = i + h + 1; i < end; i++) {
      const line = rows[i]!
      if (v.footer.test(line.trim())) break
      if (f.stop.test(line.slice(left - 2, stop).trim().split(/\s{2,}/)[0]!)) {
        end = i
        break
      }
      // (each column's text starts a little before its header; text of the next page column may follow)
      ;[line.slice(left - 2, right - 1), line.slice(right - 1, stop)].forEach((text, side) => {
        const c = cell.exec(text)
        // a group line starts with a capital; single letters are the edge of the next page column
        if (!c && (!/^\p{Lu}\S*(?: \S+)*$/u.test(text.trim().split(/\s{2,}/)[0]!) || text.trim().length < 3)) return
        const offset = side ? 1 : 2
        block[side]!.push(c ? { indent: c[1]!.length - offset >= 2, name: c[2]!, cost: c[3]! } : { indent: false, name: text.trim().split(/\s{2,}/)[0]! })
      })
    }
    entries.push(...block[0], ...block[1])
    i++
  }
  const out: ParsedGear[] = []
  let group = ''
  let place = 0
  for (const e of entries) {
    if (!e.cost) {
      group = e.name
      place = 0
      continue
    }
    if (!e.indent) group = ''
    const g = item('food', group ? `${group}, ${e.name}` : e.name, { cost: e.cost }, v, group ? { group } : {})
    // groups list their rows in the same order in both editions; loose rows are sorted by name
    g.bucket = g.fingerprint = `food|${group ? place++ : '-'}|${g.priceCp}`
    out.push(g)
  }
  return out
}

export function parseGear(rows: readonly string[], lines: readonly string[], v: Vocabulary): ParsedGear[] {
  const tables = Object.keys(v.gear.tables) as GearTable[]
  return [...tables.flatMap(t => parseTable(rows, t, v)), ...parseTools(lines, v), ...parseFood(rows, v)]
}
