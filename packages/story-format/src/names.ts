// Fixed names: the game master's names (people, places, things) must stay exactly as written. AIs translate, change
// special characters or misspell them by one letter. `fixNames` puts the exact spelling back in every text of a read
// answer, before `checkDraft`, and reports each repaired variant once. References (`npc:…`) are never touched.
import type { Finding } from './findings'
import { Findings } from './findings'

/** The result of `fixNames`: the corrected draft and what was changed. */
export interface FixNamesResult {
  data: Record<string, unknown>
  findings: Finding[]
}

/** Spelling-neutral form: no case, no accents, ligatures and special letters spelled out, no spaces or hyphens */
export function nameKey(name: string): string {
  return name.normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ø/g, 'o').replace(/\u00DF/g, 'ss').replace(/ð/g, 'd').replace(/þ/g, 'th')
    .replace(/[^\p{L}\p{N}]/gu, '')
}

// Optimal string alignment distance, stopping early above 1
function withinOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  if (i === a.length && i === b.length) return true
  const rest = (x: string, y: string) => x === y
  return rest(a.slice(i + 1), b.slice(i + 1)) // substitution
    || rest(a.slice(i + 1), b.slice(i)) // deletion in b
    || rest(a.slice(i), b.slice(i + 1)) // insertion in b
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a.slice(i + 2), b.slice(i + 2))) // transposition
}

// Inflection endings (German and English): "Glasmarshs" is a genitive of "Glasmarsh", not a typo
const ENDINGS = ['s', 'es', 'n', 'ns', 'en']

interface Target {
  name: string
  key: string
  words: number
}

function close(candidate: string, t: Target, exact: Set<string>): boolean {
  if (candidate === t.name || exact.has(candidate)) return false
  const k = nameKey(candidate)
  if (!k) return false
  if (k === t.key) return true
  if (t.key.length < 6 || k[0] !== t.key[0]) return false
  if (k.startsWith(t.key) && ENDINGS.includes(k.slice(t.key.length))) return false
  return withinOne(k, t.key)
}

const WORD = /[\p{L}\p{M}\p{N}'’]+(?:-[\p{L}\p{M}\p{N}'’]+)*/gu
// A reference or a key, not text: one token with a prefix (`npc:hamid`, `creature:Wolf`)
const REFERENCE = /^[\w-]+:\S+$/

function repairText(text: string, targets: Target[], exact: Set<string>, seen: Map<string, { to: string, count: number }>): string {
  if (REFERENCE.test(text)) return text
  const tokens = [...text.matchAll(WORD)].map(m => ({ start: m.index, end: m.index + m[0].length }))
  const replacements: { start: number, end: number, to: string }[] = []
  let i = 0
  while (i < tokens.length) {
    let hit: { end: number, to: string, next: number } | undefined
    // Longest names first, so "Ferry of Osk" wins over "Osk"
    for (const t of targets) {
      const last = i + t.words - 1
      if (last >= tokens.length) continue
      let joined = true
      for (let j = i; j < last; j++) {
        if (!/^[ \t]+$/.test(text.slice(tokens[j]!.end, tokens[j + 1]!.start))) joined = false
      }
      if (!joined) continue
      const candidate = text.slice(tokens[i]!.start, tokens[last]!.end)
      if (candidate === t.name) {
        hit = { end: tokens[last]!.end, to: t.name, next: last + 1 }
        break
      }
      if (close(candidate, t, exact)) {
        const s = seen.get(candidate) ?? { to: t.name, count: 0 }
        s.count++
        seen.set(candidate, s)
        replacements.push({ start: tokens[i]!.start, end: tokens[last]!.end, to: t.name })
        hit = { end: tokens[last]!.end, to: t.name, next: last + 1 }
        break
      }
    }
    i = hit ? hit.next : i + 1
  }
  let out = text
  for (const r of replacements.reverse()) out = out.slice(0, r.start) + r.to + out.slice(r.end)
  return out
}

function walk(value: unknown, fix: (s: string) => string): unknown {
  if (typeof value === 'string') return fix(value)
  if (Array.isArray(value)) return value.map(v => walk(v, fix))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === 'id' ? v : walk(v, fix)]))
  }
  return value
}

/** Replaces names of external refs that are close to a catalogue name with the exact name. */
export function fixNames(data: Record<string, unknown>, names: readonly string[]): FixNamesResult {
  const findings = new Findings()
  const exact = new Set(names.map(n => n.trim()).filter(Boolean))
  const targets: Target[] = [...exact]
    .map(name => ({ name, key: nameKey(name), words: [...name.matchAll(WORD)].length }))
    .filter(t => t.key && t.words > 0)
    .sort((a, b) => b.words - a.words || b.key.length - a.key.length)
  if (!targets.length) return { data, findings: findings.list }
  const seen = new Map<string, { to: string, count: number }>()
  const fixed = walk(data, s => repairText(s, targets, exact, seen)) as Record<string, unknown>
  for (const [from, { to, count }] of seen) findings.hint('', 'nameFixed', { name: from, to, count })
  return { data: fixed, findings: findings.list }
}
