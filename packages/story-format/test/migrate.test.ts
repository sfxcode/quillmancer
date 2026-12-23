import { describe, expect, it } from 'vitest'
import { checkDraft, draftVersion, FORMAT_VERSION, upgradeDraft } from '../src'
import type { Migration } from '../src'

const base = { campaign: { name: 'Glasmarsh' }, entries: [], encounters: [], sessions: [] }

describe('draftVersion', () => {
  it('reads numbers and numeric strings', () => {
    expect(draftVersion({ version: 1 })).toBe(1)
    expect(draftVersion({ version: '1.0' })).toBe(1)
    expect(draftVersion({ version: 'one' })).toBeUndefined()
    expect(draftVersion({})).toBeUndefined()
  })
})

describe('upgradeDraft', () => {
  // A made-up history: version 1 called the entries `items`, version 2 called the campaign `story`
  const migrations: Record<number, Migration> = {
    1: ({ items, ...rest }) => ({ ...rest, story: rest.campaign, entries: items }),
    2: ({ story, ...rest }) => ({ ...rest, campaign: story })
  }

  it('lifts an older draft step by step to the current version', () => {
    const r = upgradeDraft({ version: 1, campaign: { name: 'Osk' }, items: [{ ref: 'npc:a' }] }, migrations, 3)
    expect(r.from).toBe(1)
    expect(r.data).toMatchObject({ version: 3, campaign: { name: 'Osk' }, entries: [{ ref: 'npc:a' }] })
  })

  it('migrates a reactive draft (a Proxy)', () => {
    const r = upgradeDraft(new Proxy({ version: 1, campaign: { name: 'Osk' }, items: [{ ref: 'npc:a' }] }, {}), migrations, 3)
    expect(r.data).toMatchObject({ version: 3, campaign: { name: 'Osk' }, entries: [{ ref: 'npc:a' }] })
  })

  it('leaves current and newer drafts alone and reports a gap', () => {
    expect(upgradeDraft({ version: 3 }, migrations, 3)).toEqual({ data: { version: 3 } })
    expect(upgradeDraft({ version: 0 }, migrations, 3)).toEqual({ data: { version: 0 }, unsupported: 0 })
  })

  it('runs in checkDraft with a hint, or an error without a path', () => {
    const migrations: Record<number, Migration> = { [FORMAT_VERSION - 1]: d => ({ ...d, campaign: { name: String(d.title) } }) }
    const old = { ...base, version: FORMAT_VERSION - 1, campaign: undefined, title: 'Vælmoor' }
    const r = checkDraft(old, { migrations })
    expect(r.draft?.campaign.name).toBe('Vælmoor')
    expect(r.findings.map(f => f.code)).toContain('migrated')
    expect(checkDraft({ ...base, version: FORMAT_VERSION - 1 }, { migrations: {} }).findings.map(f => f.code)).toContain('unsupportedVersion')
    expect(checkDraft({ ...base, version: '1.0' }).findings.map(f => f.code)).not.toContain('newerVersion')
  })
})
