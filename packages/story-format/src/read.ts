// Reading a chat AI's answer: the JSON object is found inside whatever surrounds it (a code fence, a sentence before
// or after), a cut-off answer is recognised as such, and two common slips are repaired with a hint: commas before a
// closing bracket and comments. Everything else that isn't valid JSON is an error with line and column.
// Long answers come in pieces: a cut-off answer with its continuation pasted below it (each in its own code fence) is
// joined again, and an answer split on purpose into objects with `part` and `parts` is merged into one draft.
import { Findings } from './findings'
import type { Finding } from './findings'
import { stripNulls } from './nulls'

/** The result of `readDraft`: the data (when found), the findings, and whether the answer was cut off. */
export interface ReadResult {
  // The parsed object; undefined when the answer can't be read
  data?: Record<string, unknown>
  findings: Finding[]
  // The answer ends inside the JSON: the AI stopped early (ask it to continue)
  truncated: boolean
}

interface Scan {
  // Index of the closing bracket of the first top-level object, -1 when it never closes
  end: number
  // Text without comments and without commas before a closing bracket
  cleaned: string
  // Index in the scanned text of every character of `cleaned`
  origin: number[]
  comments: number
  commas: number
}

// Walks the text from the first `{` and keeps track of strings and nesting, so brackets and slashes inside strings
// don't count. Comments (`// …`, `/* … */`) and commas directly before `}` or `]` are dropped from `cleaned`.
function scan(text: string, start: number): Scan {
  let depth = 0
  let inString = false
  let escaped = false
  // One entry per character, so the last significant character is found without flattening a growing string
  const out: string[] = []
  const origin: number[] = []
  let comments = 0
  let commas = 0
  const keep = (c: string, at: number): void => {
    out.push(c)
    origin.push(at)
  }
  for (let i = start; i < text.length; i++) {
    const c = text[i]!
    if (inString) {
      keep(c, i)
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') {
      inString = true
      keep(c, i)
      continue
    }
    if (c === '/' && text[i + 1] === '/') {
      const lineEnd = text.indexOf('\n', i)
      i = lineEnd === -1 ? text.length : lineEnd - 1
      comments++
      continue
    }
    if (c === '/' && text[i + 1] === '*') {
      const commentEnd = text.indexOf('*/', i + 2)
      i = commentEnd === -1 ? text.length : commentEnd + 1
      comments++
      continue
    }
    if (c === '}' || c === ']') {
      let last = out.length - 1
      while (last >= 0 && /\s/.test(out[last]!)) last--
      if (last >= 0 && out[last] === ',') {
        out.length = last
        origin.length = last
        commas++
      }
    }
    keep(c, i)
    if (c === '{' || c === '[') depth++
    else if (c === '}' || c === ']') {
      depth--
      if (depth === 0) return { end: i, cleaned: out.join(''), origin, comments, commas }
    }
  }
  return { end: -1, cleaned: out.join(''), origin, comments, commas }
}

// Line and column (1-based) of a position in the text
function position(text: string, index: number): { line: number, column: number } {
  const before = text.slice(0, index)
  return { line: before.split('\n').length, column: index - before.lastIndexOf('\n') }
}

const ONLY_FENCE = /^`{3,}\s*$/

function excerpt(text: string): string {
  return `${text.slice(0, 60)}${text.length > 60 ? '…' : ''}`
}

// The code fences of a text with their content, in order
const FENCE = /^`{3,}[\w-]*\s*$/
function fencedBlocks(text: string): string[] {
  const blocks: string[] = []
  let current: string[] | undefined
  for (const line of text.split('\n')) {
    if (FENCE.test(line.trim())) {
      if (current) {
        blocks.push(current.join('\n'))
        current = undefined
      } else {
        current = []
      }
    } else if (current) {
      current.push(line)
    }
  }
  // The last block of a cut-off answer often has no closing fence
  if (current?.length) blocks.push(current.join('\n'))
  return blocks
}

/**
 * Joins a cut-off piece and its continuation. A continuation often starts again at the line that was cut off, or
 * repeats the last characters: that overlap is dropped. Whitespace at the seam is kept (the cut may be inside a text).
 */
export function joinContinuation(first: string, next: string): string {
  const head = first.replace(/\n+$/, '')
  const tail = next.replace(/^\n+/, '')
  const lastLine = head.slice(head.lastIndexOf('\n') + 1)
  const restart = lastLine.trimStart()
  if (restart.length >= 3 && tail.trimStart().startsWith(restart)) return head.slice(0, head.length - lastLine.length) + tail
  for (let k = Math.min(head.length, tail.length, 2000); k >= 8; k--) {
    if (head.endsWith(tail.slice(0, k))) return head + tail.slice(k)
  }
  return head + tail
}

// Every complete top-level object in the text, from the first `{` on
function objects(text: string): Array<{ start: number, end: number }> {
  const found: Array<{ start: number, end: number }> = []
  let from = text.indexOf('{')
  while (from !== -1) {
    const { end } = scan(text, from)
    if (end === -1) break
    found.push({ start: from, end })
    from = text.indexOf('{', end + 1)
  }
  return found
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
// More parts than this are not an answer split on purpose; the number comes from the pasted text, so it is capped
const MAX_PARTS = 100
// AIs write numbers as 1 or "1" (like the version, see draftVersion)
const asNumber = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : Number.NaN
  return Number.isFinite(n) ? n : undefined
}
const LISTS = ['entries', 'encounters', 'sessions'] as const

// An answer split on purpose: objects with `part` (1, 2, …) and `parts` (the total). The first part brings the
// envelope and the campaign; the lists are concatenated (duplicate refs are left for checkDraft to report). Objects
// that are no part (prose with braces before part 1) are skipped; fewer than two parts left is no split answer.
function mergeParts(text: string, findings: Findings): ReadResult | undefined {
  const found = objects(text)
  if (found.length < 2) return undefined
  const parsed: Array<Record<string, unknown>> = []
  for (const { start } of found) {
    try {
      const value = JSON.parse(scan(text, start).cleaned) as unknown
      const part = isRecord(value) ? asNumber(value.part) : undefined
      // Braces in prose (`{your}`) or any other object that is no part are skipped
      if (!isRecord(value) || part === undefined) continue
      parsed.push({ ...value, part, parts: asNumber(value.parts) })
    } catch {
      continue
    }
  }
  if (parsed.length < 2) return undefined
  parsed.sort((a, b) => Number(a.part) - Number(b.part))
  const declared = Math.min(MAX_PARTS, Math.max(0, ...parsed.map(p => Math.floor(asNumber(p.parts) ?? 0))))
  // Without a declared total: the parts 1, 2, … that are there (a stray `{"part": 7}` is not one of them)
  let run = 0
  while (parsed.some(p => p.part === run + 1)) run++
  const total = declared || (run >= 2 ? run : Math.min(MAX_PARTS, parsed.length))
  // A part outside 1..total does not belong to this answer
  const inside = parsed.filter(p => Number(p.part) >= 1 && Number(p.part) <= total)
  const have = new Set(inside.map(p => p.part))
  const missing = Array.from({ length: total }, (_, i) => i + 1).filter(n => !have.has(n))
  if (missing.length) {
    findings.error('', 'missingParts', { missing: missing.join(', '), total })
    return { findings: findings.list, truncated: false }
  }
  parsed.splice(0, parsed.length, ...inside)
  const { part: _part, parts: _parts, ...first } = parsed[0]!
  const merged: Record<string, unknown> = { ...first }
  for (const list of LISTS) {
    merged[list] = parsed.flatMap(p => (Array.isArray(p[list]) ? p[list] as unknown[] : []))
  }
  if (!isRecord(merged.campaign)) merged.campaign = parsed.find(p => isRecord(p.campaign))?.campaign
  findings.hint('', 'partsMerged', { count: parsed.length })
  return { data: merged, findings: findings.list, truncated: false }
}

/** Reads a draft out of an AI answer (a `null` object value counts as a missing key): finds the JSON among prose and code fences, repairs comments, trailing commas and cut-off text, and merges split parts. Never throws. */
export function readDraft(answer: string): ReadResult {
  const result = readText(answer)
  // A key with `null` (the strict structured-output form of an unused optional key) is a missing key
  return result.data ? { ...result, data: stripNulls(result.data) } : result
}

// Which JSON object is the wanted one (a draft, a patch): by default one that has a draft key
type Wanted = (value: Record<string, unknown>) => boolean
const looksLikeDraft: Wanted = value => DRAFT_KEYS.some(key => key in value)

/**
 * The reading of `readDraft` for another kind of object: finds the first JSON object for which `wanted` is true among
 * prose and code fences, repairs comments and trailing commas, recognises a cut-off answer and joins a cut-off piece with
 * its continuation. No `part` merging, no `null` stripping. Never throws.
 */
export function readJsonObject(answer: string, wanted: (value: Record<string, unknown>) => boolean, prefer?: (value: Record<string, unknown>) => boolean): ReadResult {
  return readText(answer, wanted, false, prefer)
}

function readText(answer: string, wanted: Wanted = looksLikeDraft, parts = true, prefer?: Wanted): ReadResult {
  const text = answer.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const merged = parts ? mergeParts(text, new Findings()) : undefined
  if (merged) return merged
  const first = readOne(text, wanted, prefer)
  if (first.data) return first
  // A cut-off answer with its continuation below it, each in a code fence: join the pieces and read again
  const blocks = fencedBlocks(text).filter(b => b.trim())
  if (blocks.length >= 2 && blocks[0]!.includes('{')) {
    const joined = blocks.reduce(joinContinuation)
    const again = readOne(joined, wanted, prefer)
    if (again.data) {
      return { ...again, findings: [...again.findings, { level: 'hint', path: '', code: 'partsJoined', params: { count: blocks.length } }] }
    }
  }
  return first
}

// The keys that make a JSON object look like a story draft
const DRAFT_KEYS = ['campaign', 'entries', 'encounters', 'sessions', 'format', 'part'] as const

// Without a complete draft object: a cut-off answer may follow prose with braces (`Here is {your} story: {"campaign":…`).
// Prefer the first `{` that never closes and opens a JSON key; then any `{` that never closes; else the first `{`.
function cutOffStart(text: string): number {
  let unclosed = -1
  for (let i = text.indexOf('{'); i !== -1; i = text.indexOf('{', i + 1)) {
    if (scan(text, i).end !== -1) continue
    if (/^\{\s*"/.test(text.slice(i, i + 200))) return i
    if (unclosed === -1) unclosed = i
  }
  return unclosed === -1 ? text.indexOf('{') : unclosed
}

// Where the draft starts: the first complete object that reads as JSON and has a draft key, so braces in a sentence
// before it (`Here is {your} story: {...}`) don't count. Without such an object: the first `{`, as ever. `others` is
// the number of further objects that look like a draft: the AI may have answered twice, and only the first is read.
// With `prefer`, the last object that is preferred (else the last one) wins instead of the first, unless a cut-off object
// (an unclosed `{"`) starts after it: then the answer is cut off (`cutOff`).
function draftStart(text: string, wanted: Wanted, prefer?: Wanted): { start: number, others: number, cutOff?: boolean } {
  const starts: number[] = []
  let preferred = -1
  for (const { start } of objects(text)) {
    try {
      const value = JSON.parse(scan(text, start).cleaned) as unknown
      if (isRecord(value) && wanted(value)) {
        starts.push(start)
        if (prefer?.(value)) preferred = start
      }
    } catch {
      // Not JSON: a brace in the prose
    }
  }
  if (starts.length) {
    const start = prefer ? (preferred !== -1 ? preferred : starts[starts.length - 1]!) : starts[0]!
    // With `prefer` the last answer wins, so a cut-off object after the chosen one is the real answer: not the one chosen
    const end = scan(text, start).end
    const cutOff = !!prefer && end !== -1 && [...text.matchAll(/\{\s*"/g)].some(m => m.index > end && scan(text, m.index).end === -1)
    return { start, others: starts.length - 1, ...(cutOff ? { cutOff } : {}) }
  }
  return { start: cutOffStart(text), others: 0 }
}

function readOne(text: string, wanted: Wanted, prefer?: Wanted): ReadResult {
  const findings = new Findings()
  const { start, others, cutOff } = draftStart(text, wanted, prefer)
  if (cutOff) {
    findings.error('', 'truncated')
    return { findings: findings.list, truncated: true }
  }
  if (start === -1) {
    findings.error('', 'noJsonObject')
    return { findings: findings.list, truncated: false }
  }
  const before = text.slice(0, start).replace(/^`{3,}[\w-]*\s*$/m, '').trim()
  if (before) findings.hint('', 'textBeforeJson', { excerpt: excerpt(before) })

  if (others) findings.hint('', 'severalObjects', { count: others })

  const result = scan(text, start)
  if (result.end === -1) {
    findings.error('', 'truncated')
    return { findings: findings.list, truncated: true }
  }
  const after = text.slice(result.end + 1).split('\n').filter(l => l.trim() && !ONLY_FENCE.test(l.trim())).join(' ').trim()
  if (after) findings.hint('', 'textAfterJson', { excerpt: excerpt(after) })

  const raw = text.slice(start, result.end + 1)
  try {
    return checkObject(JSON.parse(raw) as unknown, findings)
  } catch {
    // Strict JSON failed: try again without comments and trailing commas
  }
  try {
    const data = JSON.parse(result.cleaned) as unknown
    if (result.commas) findings.hint('', 'trailingCommasRemoved', { count: result.commas })
    if (result.comments) findings.hint('', 'commentsRemoved', { count: result.comments })
    return checkObject(data, findings)
  } catch (e) {
    const detail = (e as Error).message
    const at = /position (\d+)/.exec(detail)
    findings.error('', 'invalidJson', { detail, ...(at ? position(raw, (result.origin[Number(at[1])] ?? result.end) - start) : {}) })
    return { findings: findings.list, truncated: false }
  }
}

function checkObject(data: unknown, findings: Findings): ReadResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    findings.error('', 'notAnObject')
    return { findings: findings.list, truncated: false }
  }
  return { data: data as Record<string, unknown>, findings: findings.list, truncated: false }
}
