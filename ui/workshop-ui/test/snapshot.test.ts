import { PiniaColada, useQueryCache } from '@pinia/colada'
import { normalizeIdea } from '@sfxcode/quillmancer-story-format'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { describe, expect, it } from 'vitest'
import { createCacheIdeaStorage } from '../src/cacheStorage'
import { ideaFromSnapshot, newSnapshot, snapshotName, summarizeIdea, surplusAutomatic } from '../src/snapshot'
import { restoreSnapshot, saveSnapshot } from '../src/snapshotActions'
import { ideaKeys } from '../src/storage'

const idea = (title: string, extra: Record<string, unknown> = {}) => normalizeIdea({ id: 'i1', title, premise: 'A premise.', sessions: 4, levelFrom: 2, levelTo: 5, ...extra })

function setup() {
  const pinia = createPinia()
  createApp({}).use(pinia).use(PiniaColada)
  let time = 1000
  let n = 0
  const queryCache = useQueryCache(pinia)
  return { queryCache, storage: createCacheIdeaStorage(queryCache, { now: () => time++, newId: () => `id-${++n}` }) }
}

describe('snapshotName', () => {
  it('trims, collapses spaces and cuts at 80 characters', () => {
    expect(snapshotName('  Before   the twist ')).toBe('Before the twist')
    expect(snapshotName('x'.repeat(100))).toHaveLength(80)
    expect(snapshotName('   ')).toBeUndefined()
    expect(snapshotName(3)).toBeUndefined()
  })
})

describe('summarizeIdea', () => {
  it('does not throw for a block without text', () => {
    const i = { ...idea('T'), blocks: [{ id: 'b1' }, { id: 'b2', text: ' a  b ' }] } as unknown as Parameters<typeof summarizeIdea>[0]
    expect(summarizeIdea(i).blocks).toBe(1)
    expect(summarizeIdea(i).characters).toBe(3)
  })
  it('counts only blocks with text', () => {
    const i = idea('Reeds', { blocks: [{ key: 'a', title: 'A', text: 'Two  words' }, { key: 'b', title: 'B', text: '   ' }, { key: 'c', title: 'C', text: 'More' }] })
    expect(summarizeIdea(i)).toEqual({ sessions: 4, levelFrom: 2, levelTo: 5, blocks: 2, characters: 13 })
  })
})

describe('newSnapshot and ideaFromSnapshot', () => {
  it('round-trips the idea and does not share state with it', () => {
    const i = idea('Reeds', { tone: ['eerie'] })
    const snap = newSnapshot(i, { name: ' Start ' })
    expect(snap).toMatchObject({ ideaId: 'i1', ideaTitle: 'Reeds', name: 'Start', automatic: false })
    i.tone.push('changed')
    expect(snap.idea.tone).toEqual(['eerie'])
    expect(ideaFromSnapshot({ idea: snap.idea }, 'i1')).toEqual(idea('Reeds', { tone: ['eerie'] }))
  })

  it('copies an idea behind a proxy (Vue reactive state), which structuredClone refuses', () => {
    const i = idea('Reeds', { tone: ['eerie'] })
    expect(() => structuredClone(new Proxy(i, {}))).toThrow()
    const snap = newSnapshot(new Proxy(i, {}), { name: 'Start' })
    expect(snap.idea).toEqual(i)
  })

  it('refuses an idea without id and restores onto the current id', () => {
    expect(() => newSnapshot(normalizeIdea({ title: 'x' }))).toThrow('Idea without id')
    expect(ideaFromSnapshot({ idea: idea('Old') }, 'other').id).toBe('other')
  })
})

describe('surplusAutomatic', () => {
  it('lists automatic snapshots beyond the newest max and never named ones', () => {
    const list = [1, 2, 3, 4].map(createdAt => ({ createdAt, automatic: true }))
    list.push({ createdAt: 0, automatic: false })
    expect(surplusAutomatic(list, 2).map(s => s.createdAt)).toEqual([2, 1])
  })
})

describe('snapshots on the cache storage', () => {
  it('saves, lists newest first and removes', async () => {
    const { storage } = setup()
    await saveSnapshot(storage, idea('One'), { name: 'first' })
    const second = await saveSnapshot(storage, idea('Two'))
    expect((await storage.snapshots.list('i1')).map(s => s.ideaTitle)).toEqual(['Two', 'One'])
    await storage.snapshots.remove('i1', second.id)
    expect((await storage.snapshots.list('i1')).map(s => s.ideaTitle)).toEqual(['One'])
    expect(await storage.snapshots.list('nobody')).toEqual([])
  })

  it('keeps only the newest automatic snapshots and all named ones', async () => {
    const { storage } = setup()
    await saveSnapshot(storage, idea('Named'), { name: 'keep' })
    for (let n = 1; n <= 4; n++) await saveSnapshot(storage, idea(`Auto ${n}`), { automatic: true, max: 2 })
    const list = await storage.snapshots.list('i1')
    expect(list.map(s => s.ideaTitle)).toEqual(['Auto 4', 'Auto 3', 'Named'])
  })

  it('restores an older state after saving the current one automatically, keeping the id', async () => {
    const { storage } = setup()
    const saved = await storage.save(idea('Old title'), 'i1')
    const point = await saveSnapshot(storage, saved.idea, { name: 'old' })
    const changed = await storage.save({ ...saved.idea, title: 'New title' }, 'i1')
    const restored = await restoreSnapshot(storage, point, changed)
    expect(restored.id).toBe('i1')
    expect(restored.idea.title).toBe('Old title')
    expect((await storage.get('i1'))?.idea.title).toBe('Old title')
    const list = await storage.snapshots.list('i1')
    expect(list.find(s => s.automatic)?.idea.title).toBe('New title')
    expect(list.find(s => s.name === 'old')).toBeDefined()
  })

  it('removes the snapshots with the idea', async () => {
    const { storage, queryCache } = setup()
    await storage.save(idea('Gone'), 'i1')
    await saveSnapshot(storage, idea('Gone'))
    await storage.remove('i1')
    expect(await storage.snapshots.list('i1')).toEqual([])
    expect(queryCache.getEntries({ key: [...ideaKeys.snapshots('i1')], exact: true })).toHaveLength(0)
  })
})
