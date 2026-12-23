// Editing by patch: every operation, every error code, immutability, atomicity, refs, diff round trips, readPatch, schema.
import { describe, expect, it } from 'vitest'
import { applyDraftPatch, checkDraft, diffDrafts, PATCH_FORMAT_ID, patchSchema, readPatch } from '../src'
import type { Loose, PatchOp } from '../src'
import { en } from '../src/locales/en'
import { de } from '../src/locales/de'
import { full, small } from './patchFixtures'

const patchOf = (...ops: PatchOp[]) => ({ format: PATCH_FORMAT_ID, version: 1, ops })
const codes = (r: { findings: Array<{ code: string }> }) => r.findings.map(f => f.code)
const find = (draft: Loose | undefined, ref: string) => (draft?.entries as Loose[]).find(e => e.ref === ref)

describe('applyDraftPatch operations', () => {
  it('add: end, first, after', () => {
    const entry = (key: string) => ({ ref: `note:${key}`, type: 'note', name: key })
    const r = applyDraftPatch(small(), patchOf({ op: 'add', entry: entry('a') }, { op: 'add', entry: entry('b'), first: true }, { op: 'add', entry: entry('c'), after: 'place:village' }))
    expect(r.applied).toBe(3)
    const refs = (r.draft!.entries as Loose[]).map(e => e.ref)
    expect(refs[0]).toBe('note:b')
    expect(refs.at(-1)).toBe('note:a')
    expect(refs[refs.indexOf('place:village') + 1]).toBe('note:c')
  })
  it('remove and replace', () => {
    const r = applyDraftPatch(small(), patchOf({ op: 'remove', ref: 'item:candle' }, { op: 'replace', ref: 'place:chapel', entry: { type: 'place', name: 'Chapel' } }))
    expect(find(r.draft, 'item:candle')).toBeUndefined()
    expect(find(r.draft, 'place:chapel')).toEqual({ ref: 'place:chapel', type: 'place', name: 'Chapel' })
  })
  it('set and unset objects, lists and indexes', () => {
    const r = applyDraftPatch(small(), patchOf(
      { op: 'set', ref: 'npc:priest', path: ['links', '1', 'role'], value: 'ally' },
      { op: 'set', ref: 'npc:priest', path: ['description'], value: 'Changed.' },
      { op: 'set', ref: 'npc:priest', path: ['fresh'], value: ['a'] },
      { op: 'unset', ref: 'npc:priest', path: ['links', '0'] }
    ))
    const e = find(r.draft, 'npc:priest')!
    expect(e.links).toHaveLength(2)
    expect(e.links[0].role).toBe('ally')
    expect(e.description).toBe('Changed.')
    expect(e.fresh).toEqual(['a'])
  })
  it('unset of a missing key is fine; null values count as missing', () => {
    const r = applyDraftPatch(small(), patchOf({ op: 'unset', ref: 'npc:priest', path: ['nothing'] }, { op: 'add', entry: { ref: 'note:x', type: 'note', name: 'X', description: null } as Loose, after: null as never }))
    expect(r.applied).toBe(2)
    expect(find(r.draft, 'note:x')).toEqual({ ref: 'note:x', type: 'note', name: 'X' })
  })
  it('campaign set and unset', () => {
    const r = applyDraftPatch(small(), patchOf({ op: 'campaign', set: { name: 'New', playerDescription: 'p' }, unset: ['description'] }))
    expect(r.draft!.campaign).toEqual({ name: 'New', playerDescription: 'p' })
  })
  it('patches encounters and sessions by ref and number', () => {
    const d = full()
    const enc = (d.encounters as Loose[])[0]!
    const ses = (d.sessions as Loose[])[0]!
    const r = applyDraftPatch(d, patchOf(
      { op: 'set', ref: enc.ref, path: ['notes'], value: 'n' },
      { op: 'set', ref: `session:${ses.number}`, path: ['title'], value: 'T' },
      { op: 'add', entry: { number: 99, title: 'Last' } },
      { op: 'remove', ref: 'session:99' }
    ))
    expect(r.applied).toBe(4)
    expect((r.draft!.encounters as Loose[])[0]!.notes).toBe('n')
    expect((r.draft!.sessions as Loose[])[0]!.title).toBe('T')
  })
})

describe('applyDraftPatch errors', () => {
  const fail = (op: unknown, draft = small()) => applyDraftPatch(draft, patchOf(op as PatchOp))
  const cases: Array<[string, unknown, string]> = [
    ['unknown op', { op: 'frobnicate' }, 'patchUnknownOp'],
    ['op not an object', 7, 'patchNotAnObject'],
    ['add without entry', { op: 'add' }, 'patchNotAnObject'],
    ['add existing ref', { op: 'add', entry: { ref: 'npc:priest', type: 'npc', name: 'x' } }, 'patchRefExists'],
    ['add bad ref', { op: 'add', entry: { ref: 'Bad Ref', type: 'npc', name: 'x' } }, 'invalidRef'],
    ['add bad session number', { op: 'add', entry: { number: 'x', title: 't' } }, 'invalidSessionNumber'],
    ['add after missing', { op: 'add', entry: { ref: 'note:n', type: 'note', name: 'n' }, after: 'note:zzz' }, 'patchRefNotFound'],
    ['remove missing', { op: 'remove', ref: 'npc:ghost' }, 'patchRefNotFound'],
    ['remove without ref', { op: 'remove' }, 'patchRefNotFound'],
    ['replace missing', { op: 'replace', ref: 'npc:ghost', entry: { name: 'x' } }, 'patchRefNotFound'],
    ['rename onto existing', { op: 'replace', ref: 'npc:priest', entry: { ref: 'place:chapel', type: 'place', name: 'x' } }, 'patchRefExists'],
    ['set missing ref', { op: 'set', ref: 'npc:ghost', path: ['name'], value: 'x' }, 'patchRefNotFound'],
    ['set empty path', { op: 'set', ref: 'npc:priest', path: [], value: 'x' }, 'patchBadPath'],
    ['set path not a list', { op: 'set', ref: 'npc:priest', path: 'name', value: 'x' }, 'patchBadPath'],
    ['set without value', { op: 'set', ref: 'npc:priest', path: ['name'] }, 'patchBadPath'],
    ['set the ref', { op: 'set', ref: 'npc:priest', path: ['ref'], value: 'npc:x' }, 'patchBadPath'],
    ['set through a missing key', { op: 'set', ref: 'npc:priest', path: ['nope', 'x'], value: 1 }, 'patchBadPath'],
    ['set through a prototype key', { op: 'set', ref: 'npc:priest', path: ['__proto__', 'x'], value: 1 }, 'patchBadPath'],
    ['list step that is no index', { op: 'set', ref: 'npc:priest', path: ['links', 'first', 'role'], value: 'x' }, 'patchBadPath'],
    ['index out of range', { op: 'set', ref: 'npc:priest', path: ['links', '9', 'role'], value: 'x' }, 'patchIndexOutOfRange'],
    ['last index out of range', { op: 'unset', ref: 'npc:priest', path: ['links', '9'] }, 'patchIndexOutOfRange'],
    ['campaign set not an object', { op: 'campaign', set: 'x' }, 'patchNotAnObject'],
    ['campaign unset not a list', { op: 'campaign', unset: 'x' }, 'patchBadPath']
  ]
  for (const [name, op, code] of cases) {
    it(`${name}: ${code}`, () => {
      const r = fail(op)
      expect(codes(r)).toContain(code)
      expect(r.draft).toBeUndefined()
      expect(r.applied).toBe(0)
    })
  }
  it('bad patch shapes never throw', () => {
    for (const bad of [null, undefined, 1, 'x', [], {}, { ops: 'x' }, { ops: [null] }, { ops: [], version: 2 }]) {
      expect(() => applyDraftPatch(small(), bad)).not.toThrow()
    }
    expect(codes(applyDraftPatch(small(), null))).toEqual(['patchNotAnObject'])
    expect(codes(applyDraftPatch(small(), { ops: 'x' }))).toEqual(['notAList'])
    expect(codes(applyDraftPatch(null as never, patchOf()))).toEqual(['notAnObject'])
    // Not JSON data (a cycle, a bigint) is refused too
    const cycle: Loose = {}
    cycle.self = cycle
    expect(codes(applyDraftPatch(cycle, patchOf()))).toEqual(['notAnObject'])
    expect(codes(applyDraftPatch({ n: 1n }, patchOf()))).toEqual(['notAnObject'])
  })
  it('error paths point at the operation', () => {
    const r = applyDraftPatch(small(), patchOf({ op: 'remove', ref: 'item:candle' }, { op: 'remove', ref: 'npc:ghost' }))
    expect(r.findings[0]).toMatchObject({ level: 'error', path: 'ops[1].ref', code: 'patchRefNotFound' })
  })
  it('every new code has an English and a German text', () => {
    for (const code of ['patchNotAnObject', 'patchUnknownOp', 'patchRefNotFound', 'patchRefExists', 'patchBadPath', 'patchIndexOutOfRange', 'patchRefRenamed']) {
      expect(code in en && code in de).toBe(true)
    }
  })
})

describe('applyDraftPatch semantics', () => {
  it('does not mutate its inputs', () => {
    const d = full()
    const p = patchOf({ op: 'set', ref: (d.entries as Loose[])[1]!.ref, path: ['name'], value: 'Z' }, { op: 'remove', ref: (d.entries as Loose[])[0]!.ref }, { op: 'campaign', set: { name: 'Q' } })
    const dSnap = JSON.stringify(d)
    const pSnap = JSON.stringify(p)
    const r = applyDraftPatch(d, p)
    expect(JSON.stringify(d)).toBe(dSnap)
    expect(JSON.stringify(p)).toBe(pSnap)
    expect(r.draft).not.toBe(d)
    // The result shares nothing with the patch
    const entry = { ref: 'note:s', type: 'note', name: 's', fields: { a: 1 } }
    const r2 = applyDraftPatch(d, patchOf({ op: 'add', entry }))
    ;(r2.draft!.entries as Loose[]).at(-1)!.fields.a = 2
    expect(entry.fields.a).toBe(1)
  })
  it('accepts a reactive draft (a Proxy), also a deeply proxied one', () => {
    const p = patchOf({ op: 'set', ref: 'npc:priest', path: ['name'], value: 'Z' })
    const deep = (v: unknown): unknown => v && typeof v === 'object'
      ? new Proxy(v, { get: (t, k, r) => deep(Reflect.get(t, k, r)) })
      : v
    for (const d of [new Proxy(small(), {}), deep(small()) as Loose]) {
      const r = applyDraftPatch(d, p, { externalPrefixes: ['creature'] })
      expect(codes(r)).not.toContain('notAnObject')
      expect(find(r.draft, 'npc:priest')!.name).toBe('Z')
      const partial = applyDraftPatch(d, patchOf({ op: 'remove', ref: 'npc:ghost' }, p.ops[0]!), { partial: true })
      expect(codes(partial)).not.toContain('notAnObject')
      expect(find(partial.draft, 'npc:priest')!.name).toBe('Z')
    }
  })
  it('is all or nothing by default, partial on request', () => {
    const p = patchOf({ op: 'remove', ref: 'item:candle' }, { op: 'remove', ref: 'npc:ghost' })
    const strict = applyDraftPatch(small(), p)
    expect(strict.draft).toBeUndefined()
    expect(strict.applied).toBe(0)
    const partial = applyDraftPatch(small(), p, { partial: true })
    expect(partial.applied).toBe(1)
    expect(find(partial.draft, 'item:candle')).toBeUndefined()
    expect(codes(partial)).toContain('patchRefNotFound')
  })
  it('runs checkDraft with the caller options and appends its findings', () => {
    const base = checkDraft(small(), { externalPrefixes: ['creature'] }).findings
    const ok = applyDraftPatch(small(), patchOf(), { externalPrefixes: ['creature'] })
    expect(ok.findings).toEqual(base)
    const bare = applyDraftPatch(small(), patchOf())
    expect(codes(bare)).toContain('unknownRef')
  })
  it('a removed entry leaves its links to the check', () => {
    const r = applyDraftPatch(small(), patchOf({ op: 'remove', ref: 'place:chapel' }), { externalPrefixes: ['creature'] })
    expect(r.draft).toBeDefined()
    const dangling = r.findings.filter(f => f.code === 'unknownRef' || f.code === 'unknownMention')
    expect(dangling.length).toBeGreaterThan(0)
    // The text is untouched
    expect(find(r.draft, 'npc:priest')!.description).toContain('@[place:chapel]')
  })
  it('a rename is a hint, links and mentions are not rewritten and show up as findings', () => {
    const r = applyDraftPatch(small(), patchOf({ op: 'replace', ref: 'place:chapel', entry: { ref: 'place:church', type: 'place', name: 'Church' } }), { externalPrefixes: ['creature'] })
    expect(r.findings.find(f => f.code === 'patchRefRenamed')).toMatchObject({ level: 'hint', params: { from: 'place:chapel', to: 'place:church' } })
    expect(find(r.draft, 'npc:priest')!.description).toContain('@[place:chapel]')
    expect(codes(r)).toContain('unknownMention')
    expect(codes(r)).toContain('unknownRef')
  })
  it('a patch that breaks the draft is applied and reported', () => {
    const r = applyDraftPatch(small(), patchOf({ op: 'set', ref: 'npc:priest', path: ['type'], value: 'place' }), { externalPrefixes: ['creature'] })
    expect(r.draft).toBeDefined()
    expect(codes(r)).toContain('refTypeMismatch')
  })
})

describe('diffDrafts', () => {
  const edits: Array<[string, (d: Loose) => void]> = [
    ['nothing', () => {}],
    ['campaign', (d) => {
      d.campaign.name = 'Other'
      Reflect.deleteProperty(d.campaign, 'description')
      d.campaign.playerDescription = 'x'
    }],
    ['remove', (d) => { d.entries.splice(2, 1) }],
    ['add last and first', (d) => {
      d.entries.push({ ref: 'note:z', type: 'note', name: 'Z' })
      d.entries.unshift({ ref: 'note:a', type: 'note', name: 'A' })
    }],
    ['reorder', (d) => { d.entries.reverse() }],
    ['small field change', (d) => { d.entries[1].description = 'Different.' }],
    ['unset a field', (d) => { delete d.entries[1].description }],
    ['list item change', (d) => { d.entries[1].rumors[0].truth = 'false' }],
    ['whole entry replaced', (d) => { d.entries[3] = { ref: d.entries[3].ref, type: d.entries[3].type, name: 'Brand new' } }],
    ['list changes length', (d) => { d.entries[3].links.pop() }]
  ]
  for (const [fixture, make] of [['small', small], ['full', full]] as const) {
    for (const [name, edit] of edits) {
      it(`${fixture}: ${name} round trips`, () => {
        const a = make()
        const b = make()
        edit(b)
        const patch = diffDrafts(a, b)
        const r = applyDraftPatch(a, patch)
        expect(r.draft).toEqual(b)
        expect(r.findings.filter(f => f.code.startsWith('patch'))).toEqual([])
        if (name === 'nothing') expect(patch.ops).toEqual([])
      })
    }
  }
  it('is deterministic, minimal for a small change, and has the patch format', () => {
    const a = full()
    const b = full()
    b.entries[1].description = 'x'
    const patch = diffDrafts(a, b)
    expect(patch).toEqual(diffDrafts(full(), b))
    expect(patch).toMatchObject({ format: PATCH_FORMAT_ID, version: 1 })
    expect(patch.ops).toEqual([{ op: 'set', ref: b.entries[1].ref, path: ['description'], value: 'x' }])
  })
  it('never throws on odd input', () => {
    expect(() => diffDrafts(null as never, 3 as never)).not.toThrow()
    expect(diffDrafts({}, {}).ops).toEqual([])
  })
})

describe('readPatch', () => {
  const body = JSON.stringify(patchOf({ op: 'remove', ref: 'item:candle' }, { op: 'campaign', set: { name: 'N' } }), null, 2)
  it('reads bare JSON', () => {
    const r = readPatch(body)
    expect(r.patch!.ops).toHaveLength(2)
    expect(r.truncated).toBe(false)
  })
  it('reads prose-wrapped and fenced patches', () => {
    const r = readPatch(`Here is {your} patch:\n\`\`\`json\n${body}\n\`\`\`\nHope it helps!`)
    expect(r.patch!.ops).toHaveLength(2)
    expect(codes(r)).toEqual(expect.arrayContaining(['textBeforeJson', 'textAfterJson']))
  })
  it('repairs trailing commas and comments, strips nulls', () => {
    const r = readPatch('{"ops": [ // gone\n {"op":"add","entry":{"ref":"note:a","type":"note","name":"A","description":null},"after":null,}, ],}')
    expect(r.patch!.ops).toEqual([{ op: 'add', entry: { ref: 'note:a', type: 'note', name: 'A' } }])
    expect(codes(r)).toEqual(expect.arrayContaining(['trailingCommasRemoved', 'commentsRemoved']))
  })
  it('does not validate: a draft read as a patch is refused by applyDraftPatch', () => {
    const r = readPatch(JSON.stringify(small()))
    expect(r.patch).toBeUndefined()
    expect(codes(r)).toEqual(['notAPatch'])
    expect(codes(applyDraftPatch(small(), small()))).toEqual(['notAPatch'])
  })
  it('reads the last object with operations, not an empty example', () => {
    const r = readPatch('Example: {"ops": []}\nReal: {"ops":[{"op":"remove","ref":"npc:priest"}]}')
    expect(r.patch!.ops).toHaveLength(1)
    expect(codes(r)).toContain('severalObjects')
    expect(readPatch('{"ops":[]} {"ops":[]}').patch!.ops).toEqual([])
  })
  it('reads a real empty patch after an example with operations, and an empty patch before a draft', () => {
    expect(readPatch('Example: {"ops":[{"op":"remove","ref":"a:b"}]}\nNothing to change: {"ops":[]}').patch!.ops).toEqual([])
    const r = readPatch('{"ops":[]}\n' + JSON.stringify(small()))
    expect(r.patch!.ops).toEqual([])
    expect(codes(r)).not.toContain('notAPatch')
    expect(readPatch('{"ops":[{"op":"remove","ref":"a:b"}]} ' + JSON.stringify(small())).patch!.ops).toHaveLength(1)
  })
  it('is truncated when a cut-off patch follows a complete example', () => {
    const example = '{"format":"' + PATCH_FORMAT_ID + '","version":1,"ops":[{"op":"remove","ref":"npc:smith"}]}'
    const real = '{"format":"' + PATCH_FORMAT_ID + '","version":1,"ops":[{"op":"set","ref":"npc:smith","path":["name"],"value":"X"'
    const r = readPatch(`Example: ${example}\nAnswer: ${real}`)
    expect(r.truncated).toBe(true)
    expect(r.patch).toBeUndefined()
    // A cut-off piece before a complete object keeps today's reading (the later object sits inside the unclosed one)
    const before = readPatch(`Start: ${real}\nThen: ${example}`)
    expect(before.truncated).toBe(true)
    expect(before.patch).toBeUndefined()
  })
  it('replaceList checks each item like add', () => {
    const run = (list: string, items: unknown[]) => codes(applyDraftPatch(small(), { ops: [{ op: 'replaceList', list, items }] }))
    expect(run('entries', [{ ref: 'session:1', type: 'npc', name: 'X' }])).toEqual(['patchReservedRef'])
    expect(run('entries', [{ ref: 'bad ref', type: 'npc', name: 'X' }])).toEqual(['invalidRef'])
    expect(run('entries', [{ ref: 'enc:a' }])).toEqual(['invalidRef'])
    expect(run('encounters', [{ ref: 'npc:a' }])).toEqual(['invalidRef'])
    expect(run('sessions', [{ number: 1.5 }])).toEqual(['invalidSessionNumber'])
    expect(run('entries', [null])).toEqual(['patchNotAnObject'])
    expect(applyDraftPatch(small(), { ops: [{ op: 'replaceList', list: 'sessions', items: [{ number: 1 }] }] }).draft).toBeDefined()
  })
  it('diffDrafts never writes a null list item into replaceList', () => {
    const before = small() as Loose
    const after = { ...small(), entries: [...(before.entries as Loose[]), null, ...(before.entries as Loose[]).slice(0, 1)] } as Loose
    const p = diffDrafts(before, after)
    expect(p.ops.some(o => o.op === 'replaceList' && o.items.includes(null as unknown as Loose))).toBe(false)
    expect(applyDraftPatch(before, p).draft).toBeDefined()
  })
  it('allows an empty patch (applied 0)', () => {
    const r = applyDraftPatch(small(), { ops: [] })
    expect(r.applied).toBe(0)
    expect(r.draft).toEqual(small())
  })
  it('does not add list keys when an operation fails', () => {
    const d = small() as Loose
    Reflect.deleteProperty(d, 'encounters')
    const r = applyDraftPatch(d, { ops: [{ op: 'remove', ref: 'enc:nope' }] }, { partial: true })
    expect(r.draft && 'encounters' in r.draft).toBe(false)
  })
  it('checks a version given as a string', () => {
    expect(codes(applyDraftPatch(small(), { version: '2', ops: [] }))).toContain('newerVersion')
  })
  it('rejects first together with after, and a reserved session ref', () => {
    const entry = { ref: 'note:z', type: 'note', name: 'Z' }
    expect(codes(applyDraftPatch(small(), { ops: [{ op: 'add', entry, first: true, after: 'npc:priest' }] }))).toContain('patchBadPath')
    expect(codes(applyDraftPatch(small(), { ops: [{ op: 'add', entry: { ref: 'session:x', type: 'session', name: 'Z' } }] }))).toContain('patchReservedRef')
  })
  it('strips nulls from the input draft', () => {
    const d = small() as Loose
    d.entries[0].description = null
    const r = applyDraftPatch(d, { ops: [{ op: 'set', ref: d.entries[0].ref, path: ['description'], value: 'x' }] })
    expect(r.draft!.entries[0]!.description).toBe('x')
  })
  it('diffDrafts: null as unset, own keys only, duplicate refs as replaceList', () => {
    const a = small() as Loose
    const b = small() as Loose
    b.entries[0].name = null
    const p = diffDrafts(a, b)
    expect(applyDraftPatch(a, p).findings.filter(f => f.level === 'error' && f.code.startsWith('patch'))).toEqual([])
    const c = small() as Loose
    c.entries.push({ ...c.entries[0] })
    const p2 = diffDrafts(small(), c)
    expect(p2.ops.map(o => o.op)).toEqual(['replaceList'])
    expect(applyDraftPatch(small(), p2).draft!.entries).toEqual(c.entries)
    const d = small() as Loose
    d.entries[0].toString = 'x'
    expect(applyDraftPatch(small(), diffDrafts(small(), d)).draft!.entries[0]!.toString).toBe('x')
    expect(diffDrafts({ campaign: { name: 'C' } }, { campaign: { name: 'C' } }).ops).toEqual([])
  })
  it('recognises a cut-off patch and gives no patch', () => {
    const r = readPatch(`\`\`\`json\n${body.slice(0, body.length - 20)}`)
    expect(r.truncated).toBe(true)
    expect(r.patch).toBeUndefined()
    expect(codes(r)).toContain('truncated')
  })
  it('joins a cut-off patch with its continuation', () => {
    const cut = body.length - 25
    const r = readPatch(`\`\`\`json\n${body.slice(0, cut)}\n\`\`\`\n\n\`\`\`json\n${body.slice(cut)}\n\`\`\``)
    expect(r.patch!.ops).toHaveLength(2)
    expect(codes(r)).toContain('partsJoined')
  })
  it('never throws; no object is an error', () => {
    expect(codes(readPatch('no json here'))).toEqual(['noJsonObject'])
    expect(() => readPatch('{"ops": [')).not.toThrow()
  })
})

describe('patchSchema', () => {
  it('lenient schema names the format and every op', () => {
    const s = patchSchema() as Loose
    expect(s.properties.format.const).toBe(PATCH_FORMAT_ID)
    expect(s.properties.ops.items.oneOf.map((o: Loose) => o.properties.op.const)).toEqual(['add', 'remove', 'replace', 'set', 'unset', 'campaign', 'replaceList'])
    expect(s.required).toEqual(['ops'])
  })
  it('strict profile does not wrap a nullable node twice', () => {
    const s = patchSchema({ strict: true }) as Loose
    const campaignOp = s.properties.ops.items.anyOf.find((o: Loose) => o.properties.op.enum[0] === 'campaign')
    const props = campaignOp.properties.set.anyOf[0].properties
    for (const node of Object.values(props) as Loose[]) expect(node.anyOf.some((n: Loose) => n.anyOf)).toBe(false)
  })
  it('strict profile: closed objects, all keys required, only allowed keywords', () => {
    const allowed = new Set(['type', 'properties', 'required', 'additionalProperties', 'items', 'anyOf', 'enum', 'pattern', 'minimum', 'description', 'title'])
    const bad: string[] = []
    const walk = (node: unknown, path: string): void => {
      if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`))
      if (!node || typeof node !== 'object') return
      const n = node as Loose
      if (n.type === 'object' && n.properties) {
        if (n.additionalProperties !== false) bad.push(`${path} open`)
        if (JSON.stringify([...n.required].sort()) !== JSON.stringify(Object.keys(n.properties).sort())) bad.push(`${path} required`)
      }
      for (const [k, v] of Object.entries(n)) {
        if (k === 'properties') for (const [pk, pv] of Object.entries(v as object)) walk(pv, `${path}.${pk}`)
        else {
          if (!allowed.has(k)) bad.push(`${path} keyword ${k}`)
          if (k !== 'enum') walk(v, `${path}.${k}`)
        }
      }
    }
    walk(patchSchema({ strict: true }), '')
    expect(bad).toEqual([])
  })
})
