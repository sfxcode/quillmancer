// Property: for random edits of a fixture, applying diffDrafts(a, b) to a gives b.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { applyDraftPatch, diffDrafts } from '../src'
import { stripNulls } from '../src/nulls'
import type { Loose } from '../src'
import { full, small } from './patchFixtures'

const params = { seed: 20261222, numRuns: 150 }
const text = fc.string({ maxLength: 12 })
const pick = fc.nat({ max: 1000 })

type Edit = { kind: 'remove' | 'add' | 'replace' | 'set' | 'unset' | 'move' | 'campaign' | 'enc' | 'session' | 'rename' | 'nested' | 'null' | 'dup', n: number, m: number, s: string }
const edit = fc.record({ kind: fc.constantFrom('remove', 'add', 'replace', 'set', 'unset', 'move', 'campaign', 'enc', 'session', 'rename', 'nested', 'null', 'dup'), n: pick, m: pick, s: text }) as fc.Arbitrary<Edit>

// `step` keeps the refs of added entries unique
function applyEdit(d: Loose, e: Edit, step: number): void {
  const entries = d.entries as Loose[]
  const target = entries.length ? entries[e.n % entries.length]! : undefined
  if (e.kind === 'campaign') {
    d.campaign[['name', 'summary', 'description'][e.m % 3]!] = e.s || 'c'
    if (e.n % 2) Reflect.deleteProperty(d.campaign, 'description')
    return
  }
  const encs = (d.encounters ??= []) as Loose[]
  const sessions = (d.sessions ??= []) as Loose[]
  if (e.kind === 'enc') {
    if (encs.length && e.n % 2) encs[e.m % encs.length]!.name = e.s || 'e'
    else encs.splice(e.m % (encs.length + 1), 0, { ref: `enc:p${step}`, name: e.s || 'e', participants: [{ name: e.s || 'x', count: 1 + (e.n % 3) }] })
    return
  }
  if (e.kind === 'session') {
    if (e.n % 3 === 0 && sessions.length) sessions.splice(e.m % sessions.length, 1)
    else sessions.splice(e.m % (sessions.length + 1), 0, { number: 100 + step, title: e.s || 's' })
    // renumber
    if (e.n % 3 === 1 && sessions.length) sessions[0]!.number = 200 + step
    return
  }
  if (e.kind === 'dup' && entries.length) {
    entries.push({ ...entries[e.n % entries.length]! })
    return
  }
  if (!entries.length) return
  const picked = entries[e.n % entries.length]!
  if (e.kind === 'rename') {
    picked.ref = `${String(picked.type)}:r${step}`
    return
  }
  if (e.kind === 'nested') {
    const list = Array.isArray(picked.tags) ? picked.tags as string[] : (picked.tags = ['a'])
    if (e.m % 2) list.push(e.s)
    else list.splice(0, e.m % 2 + 1)
    return
  }
  if (e.kind === 'null') {
    picked[['description', 'playerInfo'][e.m % 2]!] = null
    return
  }
  if (e.kind === 'add') {
    entries.splice(e.m % (entries.length + 1), 0, { ref: `note:p${step}`, type: 'note', name: e.s || 'n', tags: [e.s] })
    return
  }
  if (!target) return
  const at = entries.indexOf(target)
  if (e.kind === 'remove') entries.splice(at, 1)
  else if (e.kind === 'replace') entries[at] = { ref: target.ref, type: target.type, name: e.s || 'r' }
  else if (e.kind === 'set') target[['description', 'playerInfo', 'name'][e.m % 3]!] = e.s || 'x'
  else if (e.kind === 'unset') Reflect.deleteProperty(target, ['description', 'playerInfo', 'links', 'rumors'][e.m % 4]!)
  else {
    entries.splice(at, 1)
    entries.splice(e.m % (entries.length + 1), 0, target)
  }
}

describe('diffDrafts / applyDraftPatch property', () => {
  for (const [name, make] of [['small', small], ['full', full]] as const) {
    it(`apply(a, diff(a, b)) equals b on ${name}`, () => {
      fc.assert(fc.property(fc.array(edit, { maxLength: 6 }), (edits) => {
        const a = make()
        const b = make()
        edits.forEach((e, i) => applyEdit(b, e, i))
        const patch = diffDrafts(a, b)
        const r = applyDraftPatch(a, patch)
        // Nulls are missing keys; a list that is empty on both sides stays as it was
        const expected = stripNulls(b) as Loose
        for (const l of ['encounters', 'sessions']) if (!(l in a) && Array.isArray(expected[l]) && !expected[l].length) Reflect.deleteProperty(expected, l)
        expect(r.draft).toEqual(expected)
        expect(r.findings.filter(f => f.code.startsWith('patch') && f.level === 'error')).toEqual([])
        // Deterministic, and the identity is empty
        expect(diffDrafts(make(), b)).toEqual(patch)
        expect(diffDrafts(b, b).ops).toEqual([])
      }), params)
    })
  }
})
