// A readable preview of a patch: what each operation would add, remove or change, with the old and the new value
// shortened for a list. Pure; never throws, an operation it cannot read is left out (the apply step reports it).
import type { Loose, StoryDraft, StoryPatch } from '@sfxcode/quillmancer-story-format'

export interface PatchChange {
  kind: 'added' | 'removed' | 'changed'
  // The operation that causes it
  op: 'add' | 'remove' | 'replace' | 'set' | 'unset' | 'campaign'
  // The ref of the item (`npc:priest`, `enc:ambush`, `session:2`); `campaign` for the campaign header
  ref: string
  // Where inside the item; empty for a whole item
  path: string[]
  // Short text of the old and the new value, when there is one
  before?: string
  after?: string
}

const MAX = 80
const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v)

// A value as one short line
function short(value: unknown): string | undefined {
  if (value === undefined) return undefined
  const text = (typeof value === 'string' ? value : JSON.stringify(value) ?? String(value)).replace(/\s+/g, ' ').trim()
  return text.length > MAX ? `${text.slice(0, MAX - 1)}…` : text
}

function keyOf(item: unknown, list: 'entries' | 'encounters' | 'sessions'): string | undefined {
  if (!isObject(item)) return undefined
  if (list === 'sessions') return Number.isInteger(item.number) ? `session:${item.number}` : undefined
  return typeof item.ref === 'string' ? item.ref : undefined
}

function listOf(ref: string): 'entries' | 'encounters' | 'sessions' {
  return ref.startsWith('enc:') ? 'encounters' : ref.startsWith('session:') ? 'sessions' : 'entries'
}

function findItem(draft: Loose, ref: string): unknown {
  const name = listOf(ref)
  const list = draft[name]
  return Array.isArray(list) ? list.find(item => keyOf(item, name) === ref) : undefined
}

function valueAt(item: unknown, path: string[]): unknown {
  let current = item
  for (const step of path) {
    if (Array.isArray(current)) current = current[Number(step)]
    else if (isObject(current)) current = Object.hasOwn(current, step) ? current[step] : undefined
    else return undefined
  }
  return current
}

// The old values are read from the original draft, not from the result of the earlier operations
export function describePatch(draft: StoryDraft | Loose, patch: StoryPatch | undefined): PatchChange[] {
  const out: PatchChange[] = []
  const base: Loose = isObject(draft) ? draft : {}
  const ops = patch && Array.isArray(patch.ops) ? patch.ops : []
  // A `replace` may rename an item: later operations on the new ref read the old values of the original item
  const renamed = new Map<string, string>()
  const original = (ref: string) => findItem(base, renamed.get(ref) ?? ref)
  for (const raw of ops as unknown[]) {
    if (!isObject(raw)) continue
    const op: Loose = raw
    const ref = typeof op.ref === 'string' ? op.ref : ''
    const path = Array.isArray(op.path) ? op.path.map(String) : []
    switch (op.op) {
      case 'add': {
        if (!isObject(op.entry)) break
        const entry = op.entry
        const key = typeof entry.ref === 'string' ? entry.ref : Number.isInteger(entry.number) ? `session:${entry.number}` : ''
        out.push({ kind: 'added', op: 'add', ref: key, path: [], after: short(entry.name ?? entry.title ?? key) })
        break
      }
      case 'remove': {
        const old = original(ref)
        out.push({ kind: 'removed', op: 'remove', ref, path: [], ...(isObject(old) ? { before: short(old.name ?? old.title ?? ref) } : {}) })
        break
      }
      case 'replace': {
        if (!isObject(op.entry)) break
        const old = original(ref)
        if (typeof op.entry.ref === 'string' && op.entry.ref !== ref) renamed.set(op.entry.ref, renamed.get(ref) ?? ref)
        out.push({ kind: 'changed', op: 'replace', ref, path: [], before: short(old), after: short(op.entry) })
        break
      }
      case 'set': {
        const before = valueAt(original(ref), path)
        out.push({ kind: before === undefined ? 'added' : 'changed', op: 'set', ref, path, before: short(before), after: short(op.value) })
        break
      }
      case 'unset': {
        out.push({ kind: 'removed', op: 'unset', ref, path, before: short(valueAt(original(ref), path)) })
        break
      }
      case 'campaign': {
        const campaign = isObject(base.campaign) ? base.campaign : {}
        if (isObject(op.set)) {
          for (const [key, value] of Object.entries(op.set)) {
            const before = campaign[key]
            out.push({ kind: before === undefined ? 'added' : 'changed', op: 'campaign', ref: 'campaign', path: [key], before: short(before), after: short(value) })
          }
        }
        if (Array.isArray(op.unset)) {
          for (const key of op.unset.map(String)) out.push({ kind: 'removed', op: 'campaign', ref: 'campaign', path: [key], before: short(campaign[key]) })
        }
        break
      }
    }
  }
  return out
}
