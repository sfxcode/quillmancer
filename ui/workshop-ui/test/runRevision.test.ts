import { checkDraft, ideaSkeleton, NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import type { StoryDraft } from '@sfxcode/quillmancer-story-format'
import { describe, expect, it } from 'vitest'
import { blankIdea } from '../src/editor'
import { describePatch } from '../src/describePatch'
import { draftExcerpt, draftRefs, runRevision } from '../src/runRevision'

const idea = { ...blankIdea([NEUTRAL_WORKSHOP]), id: 'idea-1', title: 'Reeds', sessions: 1 }
const base = checkDraft({
  ...ideaSkeleton(idea),
  sessions: [{ number: 1, title: 'Arrival', adventure: 'adventure:main', sections: {} }],
  campaign: { name: 'Reeds', description: 'GM text', playerDescription: 'Player text' },
  entries: [
    { ref: 'adventure:main', type: 'adventure', name: 'Reeds', fields: {}, description: 'A marsh near @[npc:priest].' },
    { ref: 'npc:priest', type: 'npc', name: 'Orin', fields: {}, description: 'A tired priest.' },
    { ref: 'npc:smith', type: 'npc', name: 'Garrick', fields: {}, description: 'A loud smith with a hammer.' }
  ]
}).draft as StoryDraft

const patch = (...ops: unknown[]) => JSON.stringify({ format: 'quillmancer/story-patch', version: 1, ops })
const setOp = { op: 'set', ref: 'npc:priest', path: ['description'], value: 'A cheerful priest.' }
// A runner that answers from a list and records what it was sent
function runner(...answers: string[]) {
  const prompts: string[] = []
  const fn = async (prompt: string) => {
    prompts.push(prompt)
    return answers[Math.min(prompts.length - 1, answers.length - 1)]!
  }
  return Object.assign(fn, { prompts })
}

describe('runRevision', () => {
  it('base draft is valid', () => {
    expect(base).toBeDefined()
  })

  it('applies a valid patch in the first round', async () => {
    const r = runner(patch(setOp))
    const result = await runRevision({ draft: base, request: 'Make the priest cheerful', runner: r })
    expect(result.ok).toBe(true)
    expect(result.reason).toBe('valid')
    expect(result.rounds).toHaveLength(1)
    expect(result.draft!.entries.find(e => e.ref === 'npc:priest')!.description).toBe('A cheerful priest.')
    expect(base.entries.find(e => e.ref === 'npc:priest')!.description).toBe('A tired priest.')
    expect(result.diff).toEqual([expect.objectContaining({ kind: 'changed', op: 'set', ref: 'npc:priest', before: 'A tired priest.', after: 'A cheerful priest.' })])
    expect(r.prompts[0]).toContain('Make the priest cheerful')
    expect(r.prompts[0]).toContain('`npc:smith`')
  })

  it('sends the unknown ref back and is fixed in round 2', async () => {
    const r = runner(patch({ ...setOp, ref: 'npc:nobody' }), patch(setOp))
    const result = await runRevision({ draft: base, request: 'x', runner: r })
    expect(result.ok).toBe(true)
    expect(result.rounds).toHaveLength(2)
    expect(result.rounds[0]!.findings.length).toBeGreaterThan(0)
    expect(r.prompts[1]).toContain('npc:nobody')
  })

  it('continues a truncated answer', async () => {
    const full = patch(setOp)
    const r = runner(full.slice(0, 40), full.slice(40))
    const result = await runRevision({ draft: base, request: 'x', runner: r })
    expect(result.ok).toBe(true)
    expect(result.rounds[0]!.truncated).toBe(true)
    expect(result.rounds).toHaveLength(2)
  })

  it('stops at maxRounds with the findings', async () => {
    const result = await runRevision({ draft: base, request: 'x', runner: runner('no patch here'), maxRounds: 2 })
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('maxRounds')
    expect(result.rounds).toHaveLength(2)
    expect(result.draft).toBeUndefined()
  })

  it('aborts', async () => {
    const controller = new AbortController()
    const result = await runRevision({ draft: base, request: 'x', runner: async () => {
      controller.abort()
      return patch(setOp)
    }, signal: controller.signal })
    expect(result.reason).toBe('aborted')
    expect(result.ok).toBe(false)
  })

  it('reports a runner that throws', async () => {
    const result = await runRevision({ draft: base, request: 'x', runner: async () => {
      throw new Error('offline')
    } })
    expect(result.reason).toBe('error')
    expect((result.error as Error).message).toBe('offline')
  })

  it('is not ok when the patch leaves a dangling mention', async () => {
    const result = await runRevision({ draft: base, request: 'x', runner: runner(patch({ op: 'remove', ref: 'npc:priest' })), maxRounds: 1 })
    expect(result.ok).toBe(false)
    expect(result.findings.some(f => f.level === 'error')).toBe(true)
    expect(result.draft).toBeUndefined()
  })

  it('sends only the focused entries', async () => {
    const r = runner(patch(setOp))
    await runRevision({ draft: base, request: 'x', focus: ['npc:priest'], runner: r })
    expect(r.prompts[0]).toContain('A tired priest.')
    expect(r.prompts[0]).not.toContain('A loud smith')
    expect(r.prompts[0]).toContain('Reeds')
    expect(r.prompts[0]).toContain('`npc:smith`')
  })

  it('repeats the context for a stateless runner', async () => {
    const r = runner('nothing', patch(setOp))
    await runRevision({ draft: base, request: 'x', runner: r, stateless: true })
    expect(r.prompts[1]).toContain('A tired priest.')
    expect(r.prompts[1]).toContain('nothing')
  })

  it('does not fail a patch for an error the story already had', async () => {
    const broken = { ...base, entries: base.entries.map(e => e.ref === 'npc:priest' ? { ...e, description: 'See @[npc:ghost].' } : e) } as StoryDraft
    const r = runner(patch({ op: 'set', ref: 'npc:smith', path: ['description'], value: 'A quiet smith.' }))
    const result = await runRevision({ draft: broken, request: 'x', runner: r })
    expect(result.ok).toBe(true)
    expect(r.prompts).toHaveLength(1)
    expect(result.findings.some(f => f.level === 'error' && f.preexisting)).toBe(true)
  })

  it('a patch without changes is not ok', async () => {
    const result = await runRevision({ draft: base, request: 'x', runner: runner(patch()), maxRounds: 1 })
    expect(result.ok).toBe(false)
    expect(result.findings.map(f => f.text)).toContain('The patch contains no changes.')
  })

  it('resets a runner per run unless keepConversation', async () => {
    let resets = 0
    const r = Object.assign(runner(patch(setOp)), { reset: () => void resets++ })
    await runRevision({ draft: base, request: 'x', runner: r })
    await runRevision({ draft: base, request: 'x', runner: r, keepConversation: true })
    expect(resets).toBe(1)
  })

  it('joins a fenced continuation', async () => {
    const full = patch(setOp)
    const r = runner('```json\n' + full.slice(0, 40), '```json\n' + full.slice(40) + '\n```')
    const result = await runRevision({ draft: base, request: 'x', runner: r })
    expect(result.ok).toBe(true)
  })

  it('lists refs and excerpts', () => {
    expect(draftRefs(base)).toEqual(['adventure:main', 'npc:priest', 'npc:smith', 'session:1'])
    expect(JSON.parse(draftExcerpt(base)).entries).toHaveLength(3)
  })
})

describe('describePatch', () => {
  const p = (...ops: unknown[]) => ({ ops }) as never
  it('describes every operation', () => {
    const changes = describePatch(base, p(
      { op: 'add', entry: { ref: 'npc:new', type: 'npc', name: 'Newcomer' } },
      { op: 'remove', ref: 'npc:smith' },
      { op: 'replace', ref: 'npc:priest', entry: { ref: 'npc:priest', type: 'npc', name: 'Orin II' } },
      setOp,
      { op: 'set', ref: 'npc:priest', path: ['summary'], value: 'new key' },
      { op: 'unset', ref: 'npc:smith', path: ['description'] },
      { op: 'campaign', set: { name: 'Marsh', tagline: 'Wet' }, unset: ['description'] }
    ))
    expect(changes.map(c => [c.kind, c.op, c.ref, c.path.join('.')])).toEqual([
      ['added', 'add', 'npc:new', ''],
      ['removed', 'remove', 'npc:smith', ''],
      ['changed', 'replace', 'npc:priest', ''],
      ['changed', 'set', 'npc:priest', 'description'],
      ['added', 'set', 'npc:priest', 'summary'],
      ['removed', 'unset', 'npc:smith', 'description'],
      ['changed', 'campaign', 'campaign', 'name'],
      ['added', 'campaign', 'campaign', 'tagline'],
      ['removed', 'campaign', 'campaign', 'description']
    ])
    expect(changes[3]).toMatchObject({ before: 'A tired priest.', after: 'A cheerful priest.' })
    expect(changes[1]!.before).toBe('Garrick')
  })

  it('tracks renames made by replace', () => {
    const changes = describePatch(base, p(
      { op: 'replace', ref: 'npc:priest', entry: { ref: 'npc:abbot', type: 'npc', name: 'Abbot' } },
      { op: 'set', ref: 'npc:abbot', path: ['description'], value: 'x' }
    ))
    expect(changes[1]).toMatchObject({ kind: 'changed', before: 'A tired priest.' })
  })

  it('shortens long values and ignores unreadable operations', () => {
    const long = 'x'.repeat(300)
    const [c] = describePatch(base, p({ op: 'set', ref: 'npc:priest', path: ['description'], value: long }))
    expect(c!.after!.length).toBeLessThanOrEqual(80)
    expect(describePatch(base, p(null, 5, { op: 'add' }))).toEqual([])
    expect(describePatch(base, undefined)).toEqual([])
  })
})
