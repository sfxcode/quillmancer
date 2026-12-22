// Property: for random edits of a fixture, applying diffDrafts(a, b) to a gives b.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { applyDraftPatch, diffDrafts } from '../src'
import type { Loose } from '../src'
import { full, small } from './patchFixtures'

const params = { seed: 20261222, numRuns: 150 }
const text = fc.string({ maxLength: 12 })
const pick = fc.nat({ max: 1000 })

type Edit = { kind: 'remove' | 'add' | 'replace' | 'set' | 'unset' | 'move' | 'campaign', n: number, m: number, s: string }
const edit = fc.record({ kind: fc.constantFrom('remove', 'add', 'replace', 'set', 'unset', 'move', 'campaign'), n: pick, m: pick, s: text }) as fc.Arbitrary<Edit>

// `step` keeps the refs of added entries unique
function applyEdit(d: Loose, e: Edit, step: number): void {
  const entries = d.entries as Loose[]
  const target = entries.length ? entries[e.n % entries.length]! : undefined
  if (e.kind === 'campaign') {
    d.campaign[['name', 'summary', 'description'][e.m % 3]!] = e.s || 'c'
    if (e.n % 2) Reflect.deleteProperty(d.campaign, 'description')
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
        expect(r.draft).toEqual(b)
        expect(r.findings.filter(f => f.code.startsWith('patch') && f.level === 'error')).toEqual([])
        // Deterministic, and the identity is empty
        expect(diffDrafts(make(), b)).toEqual(patch)
        expect(diffDrafts(b, b).ops).toEqual([])
      }), params)
    })
  }
})
