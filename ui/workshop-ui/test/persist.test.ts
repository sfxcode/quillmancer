import 'fake-indexeddb/auto'
import { PiniaColada, useQueryCache } from '@pinia/colada'
import { isCacheReady, resetCacheReady } from '@pinia/colada-plugin-cache-persister'
import type { PiniaColadaStorage } from '@pinia/colada-plugin-cache-persister'
import { createPinia } from 'pinia'
import { normalizeIdea } from '@sfxcode/quillmancer-story-format'
import { createApp } from 'vue'
import { describe, expect, it } from 'vitest'
import { createCacheIdeaStorage } from '../src/cacheStorage'
import { clearWorkshopCache, createWorkshopIdbStorage, isWorkshopEntry, WORKSHOP_CACHE_KEY, workshopCachePersister, workshopCachePersisterInstalled, workshopIdbStorage } from '../src/persist'
import { saveSnapshot } from '../src/snapshotActions'
import { ideaKeys } from '../src/storage'

const memory = (): PiniaColadaStorage & { map: Map<string, string> } => {
  const map = new Map<string, string>()
  return { map, getItem: key => map.get(key) ?? null, setItem: (key, value) => void map.set(key, value) }
}

// One "page load": a fresh app with the workshop persister on the given storage
async function load(storage: PiniaColadaStorage) {
  resetCacheReady()
  const pinia = createPinia()
  createApp({}).use(pinia).use(PiniaColada, { plugins: [workshopCachePersister({ storage, debounce: 0 })] })
  await isCacheReady()
  const queryCache = useQueryCache(pinia)
  return { queryCache, ideas: createCacheIdeaStorage(queryCache) }
}

const idea = (title: string) => normalizeIdea({ title, premise: 'A premise.' })
const until = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise(r => setTimeout(r, 10))
}
const persisted = (storage: ReturnType<typeof memory>) => storage.map.get(WORKSHOP_CACHE_KEY) ?? ''

describe('workshop cache persister', () => {
  it('brings the ideas back after a reload', async () => {
    const storage = memory()
    const first = await load(storage)
    expect(workshopCachePersisterInstalled()).toBe(true)
    await first.ideas.save(idea('Reeds'))
    await first.ideas.save(idea('Salt'))
    await until(() => persisted(storage).includes('Salt'))
    const second = await load(storage)
    expect((await second.ideas.list()).map(r => r.idea.title).sort()).toEqual(['Reeds', 'Salt'])
  })

  it('brings the snapshots back after a reload', async () => {
    const storage = memory()
    const first = await load(storage)
    const saved = await first.ideas.save(idea('Reeds'))
    await saveSnapshot(first.ideas, saved.idea, { name: 'before the twist' })
    await until(() => persisted(storage).includes('before the twist'))
    const second = await load(storage)
    expect((await second.ideas.snapshots.list(saved.id)).map(s => s.name)).toEqual(['before the twist'])
  })

  it('persists a deletion', async () => {
    const storage = memory()
    const first = await load(storage)
    const record = await first.ideas.save(idea('Gone'))
    await first.ideas.save(idea('Stays'))
    await until(() => persisted(storage).includes('Stays'))
    await first.ideas.remove(record.id)
    await until(() => !persisted(storage).includes('Gone'))
    expect((await (await load(storage)).ideas.list()).map(r => r.idea.title)).toEqual(['Stays'])
  })

  it('leaves entries of other queries out', async () => {
    const storage = memory()
    const first = await load(storage)
    first.queryCache.setQueryData(['other', 'data'], { secret: 'not for the workshop store' })
    await first.ideas.save(idea('Mine'))
    await until(() => persisted(storage).includes('Mine'))
    expect(persisted(storage)).toContain('Mine')
    expect(persisted(storage)).not.toContain('not for the workshop store')
  })

  it('starts empty on corrupt stored data', async () => {
    const storage = memory()
    storage.map.set(WORKSHOP_CACHE_KEY, '{not json')
    resetCacheReady()
    const pinia = createPinia()
    createApp({}).use(pinia).use(PiniaColada, { plugins: [workshopCachePersister({ storage, debounce: 0, onParseError: () => {} })] })
    await isCacheReady()
    expect(await createCacheIdeaStorage(useQueryCache(pinia)).list()).toEqual([])
  })
})

describe('isWorkshopEntry', () => {
  it('matches the workshop query keys only', () => {
    expect(isWorkshopEntry({ key: [...ideaKeys.all] })).toBe(true)
    expect(isWorkshopEntry({ key: ['stamm', 'laender'] })).toBe(false)
  })
})

describe('workshopIdbStorage', () => {
  it('keeps a value in IndexedDB until it is cleared', async () => {
    expect(await workshopIdbStorage.getItem('k')).toBeNull()
    await workshopIdbStorage.setItem('k', 'v')
    expect(await workshopIdbStorage.getItem('k')).toBe('v')
    await workshopIdbStorage.removeItem?.('k')
    expect(await workshopIdbStorage.getItem('k')).toBeNull()
    await workshopIdbStorage.setItem('k', 'v2')
    await clearWorkshopCache()
    expect(await workshopIdbStorage.getItem('k')).toBeNull()
  })
})

describe('a database of its own', () => {
  it('keeps the data of two applications apart', async () => {
    const first = createWorkshopIdbStorage('app-one')
    const second = createWorkshopIdbStorage('app-two')
    await first.setItem('k', 'one')
    await second.setItem('k', 'two')
    expect(await first.getItem('k')).toBe('one')
    expect(await second.getItem('k')).toBe('two')
    await clearWorkshopCache('app-one')
    expect(await first.getItem('k')).toBeNull()
    expect(await second.getItem('k')).toBe('two')
    await clearWorkshopCache('app-two')
  })
})

describe('database connection handling', () => {
  it('lets another connection delete or upgrade the database while the workshop one is open', async () => {
    const name = 'quillmancer-blocking-test'
    const storage = createWorkshopIdbStorage(name)
    await storage.setItem!('k', 'v')
    // A deletion from "another tab" does not hang: the open connection closes on `blocking`
    const { deleteDB } = await import('idb')
    await deleteDB(name)
    // The next call reopens a fresh database
    expect(await storage.getItem('k')).toBeNull()
    await clearWorkshopCache(name)
  })
})
