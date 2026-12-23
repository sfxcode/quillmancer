// Editing a draft by patch: a small list of operations addressed by ref, so a long campaign can be revised with a short
// answer instead of resending the whole draft. Pure data: `applyDraftPatch` (never mutates, never throws, reports
// findings), `diffDrafts` (the minimal patch between two drafts) and `readPatch` (a patch out of an AI answer).
//
// Addressing: an entry by its ref (`npc:priest`), an encounter by its ref (`enc:ambush`), a session by `session:<number>`
// (the prefix `session` is reserved for this: an entry type or ref `session:…` cannot be added to `entries`). Only `campaign`, `entries`, `encounters` and `sessions` are patched; the
// envelope (`format`, `version`, `extensions`, `idea`) stays as it is.
import { checkDraft } from './check'
import type { CheckOptions } from './check'
import { ENCOUNTER_PREFIX, FORMAT_ID, REF_PATTERN } from './format'
import type { Loose, StoryDraft } from './format'
import { Findings } from './findings'
import type { Finding } from './findings'
import { stripNulls } from './nulls'
import { readJsonObject } from './read'

/** The id of the patch format, written into the `format` key of a patch. */
export const PATCH_FORMAT_ID = `${FORMAT_ID}-patch`
/**
 * The current version of the patch format. The operation `replaceList` was added without raising it: a reader of an older
 * release reports `patchUnknownOp` for it, not `newerVersion`.
 */
export const PATCH_VERSION = 1

/** One operation of a patch. `ref` is an entry ref, an encounter ref (`enc:key`) or a session (`session:<number>`). */
export type PatchOp
  // Adds a whole entry (encounter, session). Without `after` it goes to the end of its list; `first: true` puts it first.
  = | { op: 'add', entry: Loose, after?: string, first?: boolean }
  // Removes an entry. Refs that pointed to it stay and are reported by the check (`unknownRef`).
    | { op: 'remove', ref: string }
  // Replaces a whole entry in place. A different `ref` in `entry` renames it (hint `patchRefRenamed`, nothing pointing at it is rewritten).
    | { op: 'replace', ref: string, entry: Loose }
  // Sets the value at a path inside an entry (a key of an object, an existing index of a list). The key may be new, its parent must exist.
    | { op: 'set', ref: string, path: string[], value: unknown }
  // Deletes the key at a path inside an entry, or removes the item at a list index. A key that is already missing is not an error.
    | { op: 'unset', ref: string, path: string[] }
  // Changes top-level `campaign` keys: `set` keys are written (whole values), `unset` keys are deleted.
    | { op: 'campaign', set?: Loose, unset?: string[] }
  // Replaces a whole list (`entries`, `encounters` or `sessions`). The fallback of `diffDrafts` for lists whose items cannot be
  // addressed one by one (duplicate refs, items without a ref).
    | { op: 'replaceList', list: 'entries' | 'encounters' | 'sessions', items: Loose[] }

/** A patch: the format id, its version and the operations, applied in order. */
export interface StoryPatch {
  format?: string
  version?: number
  ops: PatchOp[]
}

/** Options of `applyDraftPatch`: those of `checkDraft` for the final check, and `partial`. */
export interface ApplyPatchOptions extends CheckOptions {
  /** Apply the operations that work and report the others as errors (default false: one failing operation fails the whole patch). */
  partial?: boolean
}

/** The result of `applyDraftPatch`. */
export interface ApplyPatchResult {
  /** The patched draft (a copy). `undefined` when the draft is unusable or, without `partial`, when an operation failed. */
  draft?: StoryDraft
  /** Findings of the operations (path `ops[i]…`) followed by those of `checkDraft` on the result. */
  findings: Finding[]
  /** The number of operations applied. A patch with no operations is allowed and gives `applied === 0` with the draft unchanged (the draft is still checked); so does a refused patch (then `draft` is `undefined`). */
  applied: number
}

const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v)
// Keys that would reach the prototype; never written
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype'])
const LISTS = ['entries', 'encounters', 'sessions'] as const
type ListName = typeof LISTS[number]

const SESSION_PREFIX = 'session'
const listOfRef = (ref: string): ListName => ref.startsWith(`${ENCOUNTER_PREFIX}:`) ? 'encounters' : ref.startsWith(`${SESSION_PREFIX}:`) ? 'sessions' : 'entries'
// The ref of an item of a list; undefined when it has none
function keyOf(list: ListName, item: unknown): string | undefined {
  if (!isObject(item)) return undefined
  if (list === 'sessions') return Number.isInteger(item.number) ? `${SESSION_PREFIX}:${item.number}` : undefined
  return typeof item.ref === 'string' ? item.ref : undefined
}

function clone<T>(value: T): T {
  // A JSON round trip, not structuredClone: that throws on a reactive Proxy, and drafts and patch values are JSON data
  return value === undefined ? value : JSON.parse(JSON.stringify(value))
}

/** The key order does not matter: two values are equal when they hold the same data. */
function sameData(a: unknown, b: unknown): boolean {
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => sameData(v, b[i]))
  if (isObject(a)) {
    if (!isObject(b)) return false
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && sameData(a[k], b[k]))
  }
  return a === b
}

// An operation that fails reports and leaves the draft as it was: every check is done before the first change
class Run {
  readonly findings = new Findings()
  constructor(readonly draft: Loose) {}

  // The list, created when it is missing. Call it only when something is written, so a failing operation leaves no key behind
  list(name: ListName): Loose[] {
    if (!Array.isArray(this.draft[name])) this.draft[name] = []
    return this.draft[name] as Loose[]
  }

  // The list as it is (an empty list that is not part of the draft when it is missing)
  peek(name: ListName): Loose[] {
    return Array.isArray(this.draft[name]) ? this.draft[name] as Loose[] : []
  }

  find(ref: string): { list: Loose[], index: number } | undefined {
    const list = this.peek(listOfRef(ref))
    const index = list.findIndex(item => keyOf(listOfRef(ref), item) === ref)
    return index === -1 ? undefined : { list, index }
  }
}

// What `add` and `replaceList` check of a new item: no reserved ref, a valid ref (a session: number). Reports and returns
// undefined, or the list it belongs to (it follows from the ref, or the number for a session) and its key.
function checkNewItem(f: Findings, entry: Loose, at: string): { name: ListName, key: string } | undefined {
  if (typeof entry.ref === 'string' && entry.ref.startsWith(`${SESSION_PREFIX}:`)) return f.error(`${at}.ref`, 'patchReservedRef', { ref: entry.ref }), undefined
  const name: ListName = 'number' in entry && !('ref' in entry) ? 'sessions' : listOfRef(String(entry.ref))
  const key = keyOf(name, entry)
  if (key === undefined || (name !== 'sessions' && !REF_PATTERN.test(key))) {
    return f.error(`${at}.${name === 'sessions' ? 'number' : 'ref'}`, name === 'sessions' ? 'invalidSessionNumber' : 'invalidRef', { value: String(name === 'sessions' ? entry.number : entry.ref) }), undefined
  }
  return { name, key }
}

function applyOp(run: Run, op: unknown, at: string): boolean {
  const f = run.findings
  if (!isObject(op)) return f.error(at, 'patchNotAnObject'), false
  const ref = (key = 'ref'): string | undefined => {
    if (typeof op[key] === 'string' && op[key]) return op[key]
    f.error(`${at}.${key}`, 'patchRefNotFound', { ref: String(op[key]) })
    return undefined
  }
  const entryOf = (): Loose | undefined => isObject(op.entry) ? op.entry : (f.error(`${at}.entry`, 'patchNotAnObject'), undefined)

  switch (op.op) {
    case 'add': {
      const entry = entryOf()
      if (!entry) return false
      const added = checkNewItem(f, entry, `${at}.entry`)
      if (!added) return false
      const { name, key } = added
      if (run.find(key)) return f.error(`${at}.entry`, 'patchRefExists', { ref: key }), false
      const list = run.peek(name)
      let index = list.length
      if (op.first === true) {
        if (op.after !== undefined) return f.error(`${at}.first`, 'patchBadPath', { path: 'first, after' }), false
        index = 0
      } else if (op.after !== undefined) {
        const after = typeof op.after === 'string' ? run.find(op.after) : undefined
        if (!after || after.list !== list) return f.error(`${at}.after`, 'patchRefNotFound', { ref: String(op.after) }), false
        index = after.index + 1
      }
      run.list(name).splice(index, 0, clone(entry))
      return true
    }
    case 'remove': {
      const r = ref()
      if (!r) return false
      const found = run.find(r)
      if (!found) return f.error(`${at}.ref`, 'patchRefNotFound', { ref: r }), false
      found.list.splice(found.index, 1)
      return true
    }
    case 'replace': {
      const r = ref()
      const entry = entryOf()
      if (!r || !entry) return false
      const found = run.find(r)
      if (!found) return f.error(`${at}.ref`, 'patchRefNotFound', { ref: r }), false
      const name = listOfRef(r)
      const next = clone(name === 'sessions' ? entry : { ...entry, ref: entry.ref ?? r })
      const key = keyOf(name, next)
      if (key === undefined || listOfRef(key) !== name) return f.error(`${at}.entry.${name === 'sessions' ? 'number' : 'ref'}`, name === 'sessions' ? 'invalidSessionNumber' : 'invalidRef', { value: String(name === 'sessions' ? entry.number : entry.ref) }), false
      if (key !== r) {
        if (run.find(key)) return f.error(`${at}.entry`, 'patchRefExists', { ref: key }), false
        f.hint(`${at}.entry`, 'patchRefRenamed', { from: r, to: key })
      }
      found.list[found.index] = next
      return true
    }
    case 'set':
    case 'unset': {
      const r = ref()
      if (!r) return false
      const path = op.path
      const bad = (): false => (f.error(`${at}.path`, 'patchBadPath', { path: Array.isArray(path) ? path.join('.') : String(path) }), false)
      if (!Array.isArray(path) || !path.length || path.some(s => typeof s !== 'string' || !s || FORBIDDEN.has(s))) return bad()
      if (op.op === 'set' && !('value' in op && op.value !== undefined)) return f.error(`${at}.value`, 'patchBadPath', { path: path.join('.') }), false
      // The ref (and a session's number) is the address: it changes only through `replace`
      if (path[0] === (listOfRef(r) === 'sessions' ? 'number' : 'ref')) return bad()
      const found = run.find(r)
      if (!found) return f.error(`${at}.ref`, 'patchRefNotFound', { ref: r }), false
      let node: unknown = found.list[found.index]
      for (const step of path.slice(0, -1) as string[]) {
        if (Array.isArray(node)) {
          const i = /^\d+$/.test(step) ? Number(step) : -1
          if (i < 0) return bad()
          if (i >= node.length) return f.error(`${at}.path`, 'patchIndexOutOfRange', { path: path.join('.'), index: i, length: node.length }), false
          node = node[i]
        } else if (isObject(node) && Object.hasOwn(node, step)) node = node[step]
        else return bad()
      }
      const last = path[path.length - 1] as string
      if (Array.isArray(node)) {
        const i = /^\d+$/.test(last) ? Number(last) : -1
        if (i < 0) return bad()
        if (i >= node.length) return f.error(`${at}.path`, 'patchIndexOutOfRange', { path: path.join('.'), index: i, length: node.length }), false
        if (op.op === 'set') node[i] = clone(op.value)
        else node.splice(i, 1)
        return true
      }
      if (!isObject(node)) return bad()
      if (op.op === 'set') node[last] = clone(op.value)
      else Reflect.deleteProperty(node, last)
      return true
    }
    case 'campaign': {
      if (op.set !== undefined && !isObject(op.set)) return f.error(`${at}.set`, 'patchNotAnObject'), false
      if (op.unset !== undefined && (!Array.isArray(op.unset) || op.unset.some((k: unknown) => typeof k !== 'string' || FORBIDDEN.has(k)))) return f.error(`${at}.unset`, 'patchBadPath', { path: String(op.unset) }), false
      if (op.set && Object.keys(op.set).some(k => FORBIDDEN.has(k))) return f.error(`${at}.set`, 'patchBadPath', { path: Object.keys(op.set).join('.') }), false
      if (!isObject(run.draft.campaign)) run.draft.campaign = {}
      const campaign = run.draft.campaign as Loose
      for (const key of (op.unset ?? []) as string[]) Reflect.deleteProperty(campaign, key)
      for (const [key, value] of Object.entries(op.set ?? {})) campaign[key] = clone(value)
      return true
    }
    case 'replaceList': {
      if (!LISTS.includes(op.list as ListName)) return f.error(`${at}.list`, 'patchBadPath', { path: String(op.list) }), false
      if (!Array.isArray(op.items)) return f.error(`${at}.items`, 'patchNotAnObject'), false
      // The checks of `add` for each item; an item without a ref (a number) is left to `checkDraft`
      let ok = true
      op.items.forEach((item: unknown, i: number) => {
        const where = `${at}.items[${i}]`
        if (!isObject(item)) {
          f.error(where, 'patchNotAnObject')
          ok = false
        } else if ('ref' in item || 'number' in item) {
          const checked = checkNewItem(f, item, where)
          if (!checked) ok = false
          else if (checked.name !== op.list) {
            f.error(`${where}.${checked.name === 'sessions' ? 'number' : 'ref'}`, 'invalidRef', { value: String(checked.name === 'sessions' ? item.number : item.ref) })
            ok = false
          }
        }
      })
      if (!ok) return false
      run.draft[op.list as ListName] = clone(op.items)
      return true
    }
    default:
      return f.error(`${at}.op`, 'patchUnknownOp', { op: String(op.op) }), false
  }
}

/**
 * Applies a patch to a draft and checks the result. Pure: the input is not changed (the result is a copy); never throws.
 *
 * - Operations run in order, each on the result of the one before. An operation that fails reports an error at
 *   `ops[i]…` and changes nothing.
 * - All or nothing: when any operation fails the patch is refused (`draft` is `undefined`, `applied` is 0, the
 *   caller still holds the original). With `options.partial` the failing operations are skipped and the rest applies.
 * - Afterwards `checkDraft` runs on the result with the caller's options and its findings are appended, so a patch that
 *   breaks the draft (a link to a removed entry, a renamed ref) is visible. Those findings do not refuse the patch.
 * - `null` object values in the patch and in the draft count as missing keys (`stripNulls`, like `checkDraft`).
 * - A patch without `ops` (a whole draft, say) is refused with `notAPatch`. A patch with an empty `ops` list is fine: nothing
 *   changes and `applied` is 0 (compare `applied` with `ops.length` to see what was done).
 */
export function applyDraftPatch(draft: StoryDraft | Loose, patch: StoryPatch | unknown, options: ApplyPatchOptions = {}): ApplyPatchResult {
  const findings = new Findings()
  let work: Loose
  try {
    if (!isObject(draft)) throw new TypeError('not an object')
    work = stripNulls(clone(draft))
  } catch {
    findings.error('', 'notAnObject')
    return { findings: findings.list, applied: 0 }
  }
  const data = stripNulls(patch)
  if (!isObject(data)) {
    findings.error('', 'patchNotAnObject')
    return { findings: findings.list, applied: 0 }
  }
  // A version as a numeric string counts like a number (see draftVersion)
  const version = typeof data.version === 'string' && data.version.trim() ? Number(data.version) : data.version
  if (typeof version === 'number' && version > PATCH_VERSION) findings.error('version', 'newerVersion', { value: data.version, supported: PATCH_VERSION })
  if (!('ops' in data)) findings.error('ops', 'notAPatch')
  else if (!Array.isArray(data.ops)) findings.error('ops', 'notAList')
  if (findings.hasErrors) return { findings: findings.list, applied: 0 }

  const run = new Run(work)
  let applied = 0
  data.ops.forEach((op: unknown, i: number) => {
    if (applyOp(run, op, `ops[${i}]`)) applied++
  })
  findings.list.push(...run.findings.list)
  if (findings.hasErrors && !options.partial) return { findings: findings.list, applied: 0 }
  const { partial: _partial, ...checkOptions } = options
  findings.list.push(...checkDraft(work, checkOptions).findings)
  return { draft: work as StoryDraft, findings: findings.list, applied }
}

// The changes inside one item as set/unset operations (objects are walked, a list of the same length is walked by index,
// anything else is one value). False when a key cannot be addressed by a path (`__proto__`, …): the caller replaces the entry.
function changes(ref: string, before: unknown, after: unknown, path: string[], out: PatchOp[]): boolean {
  if (sameData(before, after)) return true
  if (isObject(before) && isObject(after)) {
    for (const key of Object.keys(before)) if (!Object.hasOwn(after, key)) out.push({ op: 'unset', ref, path: [...path, key] })
    let ok = !Object.keys(before).some(k => FORBIDDEN.has(k) && !Object.hasOwn(after, k))
    for (const key of Object.keys(after)) {
      if (FORBIDDEN.has(key)) ok = false
      else ok = changes(ref, Object.hasOwn(before, key) ? before[key] : undefined, after[key], [...path, key], out) && ok
    }
    return ok
  }
  // A null item cannot be a `value` (read as a missing key): the whole list is written
  if (Array.isArray(before) && Array.isArray(after) && before.length === after.length && !after.includes(null)) {
    return before.every((v, i) => changes(ref, v, after[i], [...path, String(i)], out))
  }
  out.push({ op: 'set', ref, path, value: clone(after) })
  return true
}

// The longest run of items whose position agrees in both lists: those stay, the others are removed and added again
function keptRefs(before: string[], after: string[]): Set<string> {
  const order = after.map(r => before.indexOf(r)).map((b, i) => ({ b, ref: after[i]! })).filter(x => x.b !== -1)
  const best: number[] = []
  const prev: number[] = []
  let top = -1
  order.forEach((x, i) => {
    best[i] = 1
    prev[i] = -1
    for (let j = 0; j < i; j++) if (order[j]!.b < x.b && best[j]! + 1 > best[i]!) {
      best[i] = best[j]! + 1
      prev[i] = j
    }
    if (top === -1 || best[i]! > best[top]!) top = i
  })
  const kept = new Set<string>()
  for (let i = top; i !== -1; i = prev[i]!) kept.add(order[i]!.ref)
  return kept
}

// Items that can be addressed one by one: objects with a ref (a session: a number) of their list, each used once
function addressable(name: ListName, v: unknown): boolean {
  if (!Array.isArray(v)) return true
  const keys = v.map(x => keyOf(name, x))
  return keys.every(k => k !== undefined && listOfRef(k) === name) && new Set(keys).size === keys.length
}

function diffList(name: ListName, before: unknown, after: unknown, out: PatchOp[]): void {
  if (!Array.isArray(before) && !Array.isArray(after)) return
  if (!addressable(name, before) || !addressable(name, after)) {
    // Duplicate refs, items without a ref: no operation can name them, so the whole list is written
    if (!sameData(before ?? [], after ?? [])) out.push({ op: 'replaceList', list: name, items: clone(Array.isArray(after) ? after as Loose[] : []) })
    return
  }
  const a = (Array.isArray(before) ? before : []) as Loose[]
  const b = (Array.isArray(after) ? after : []) as Loose[]
  const keysA = a.map(x => keyOf(name, x)!)
  const keysB = b.map(x => keyOf(name, x)!)
  const kept = keptRefs(keysA, keysB)
  for (const k of keysA) if (!kept.has(k)) out.push({ op: 'remove', ref: k })
  for (const k of keysB) {
    if (!kept.has(k)) continue
    const x = a[keysA.indexOf(k)]!
    const y = b[keysB.indexOf(k)]!
    if (sameData(x, y)) continue
    const sub: PatchOp[] = []
    const ok = changes(k, x, y, [], sub)
    // Small changes as set/unset, otherwise the whole entry
    if (ok && JSON.stringify(sub).length < JSON.stringify(y).length) out.push(...sub)
    else out.push({ op: 'replace', ref: k, entry: clone(y) })
  }
  let previous: string | undefined
  b.forEach((item, i) => {
    const k = keysB[i]!
    if (!kept.has(k)) {
      const entry = clone(item)
      out.push(previous === undefined ? { op: 'add', entry, first: true } : { op: 'add', entry, after: previous })
    }
    previous = k
  })
}

/**
 * The patch that turns `before` into `after`: per list the removed items, the changed ones (as `set`/`unset` when that is
 * shorter than the whole entry, else `replace`), then the added ones in their order; `campaign` first. Deterministic; the
 * same drafts give the same patch, equal drafts give no operations. `null` object values count as missing keys and `null` list items as not there. A list
 * whose items cannot be addressed (duplicate refs, items without a ref) is written whole with one `replaceList`.
 * `applyDraftPatch(before, diffDrafts(before, after)).draft` equals `after` (key order aside), except for the
 * envelope keys, which are not patched. Never throws.
 */
export function diffDrafts(before: StoryDraft | Loose, after: StoryDraft | Loose): StoryPatch {
  const out: PatchOp[] = []
  const a = isObject(before) ? stripNulls(before) : {}
  const b = isObject(after) ? stripNulls(after) : {}
  const ca = isObject(a.campaign) ? a.campaign : {}
  const cb = isObject(b.campaign) ? b.campaign : {}
  const set = Object.fromEntries(Object.entries(cb).filter(([k, v]) => !sameData(Object.hasOwn(ca, k) ? ca[k] : undefined, v)).map(([k, v]) => [k, clone(v)]))
  const unset = Object.keys(ca).filter(k => !Object.hasOwn(cb, k))
  if (Object.keys(set).length || unset.length) out.push({ op: 'campaign', ...(Object.keys(set).length ? { set } : {}), ...(unset.length ? { unset } : {}) })
  // A `null` list item cannot be written by an operation (apply refuses it): it counts as not there
  const items = (v: unknown): unknown => Array.isArray(v) ? v.filter(x => x !== null) : v
  for (const name of LISTS) diffList(name, items(a[name]), items(b[name]), out)
  return { format: PATCH_FORMAT_ID, version: PATCH_VERSION, ops: out }
}

/** The result of `readPatch`. */
export interface ReadPatchResult {
  /** The patch; `undefined` when the answer holds none. Not validated: `applyDraftPatch` reports bad operations. */
  patch?: StoryPatch
  findings: Finding[]
  /** The answer ends inside the JSON (ask the AI to continue). */
  truncated: boolean
}

/**
 * Reads a patch out of an AI answer like `readDraft` reads a draft: finds the JSON object among prose and code fences
 * (the last with an `ops` list, empty or not, else the last with the patch `format` or a draft key; a draft after the
 * patch does not win, an example patch before the real one does not either), repairs comments and trailing commas, joins a cut-off piece with its
 * continuation, and reads `null` object values as missing keys. A cut-off patch is `truncated` and gives no patch (a half
 * patch is never applied); so is an answer whose last object is cut off after a complete one (an example, then the
 * real patch cut off). An object without `ops` gives `notAPatch`. Never throws.
 */
export function readPatch(answer: string): ReadPatchResult {
  // A draft is wanted too (answered by mistake): it is reported as `notAPatch` instead of "no JSON object". Of several
  // objects the last with an `ops` list (empty allowed: "nothing to change") wins, so an example before the real answer
  // loses; drafts (no `ops`) after it are skipped, and a cut-off object after the chosen one makes the answer `truncated`.
  const result = readJsonObject(
    answer,
    v => 'ops' in v || v.format === PATCH_FORMAT_ID || 'entries' in v || 'campaign' in v,
    v => Array.isArray(v.ops)
  )
  if (!result.data) return { findings: result.findings, truncated: result.truncated }
  const data = stripNulls(result.data)
  if (!Array.isArray(data.ops)) return { findings: [...result.findings, { level: 'error', path: '', code: 'notAPatch', params: {} }], truncated: false }
  return { patch: data as unknown as StoryPatch, findings: result.findings, truncated: false }
}
