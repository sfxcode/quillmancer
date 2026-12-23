import { PiniaColada, useQueryCache } from '@pinia/colada'
import { createPinia } from 'pinia'
import { normalizeIdea } from '@sfxcode/quillmancer-story-format'
import { createApp } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCacheIdeaStorage, randomId } from '../src/cacheStorage'

function setup() {
  const pinia = createPinia()
  createApp({}).use(pinia).use(PiniaColada)
  let time = 1000
  let n = 0
  return createCacheIdeaStorage(useQueryCache(pinia), { now: () => time++, newId: () => `id-${++n}` })
}

const idea = (title: string) => normalizeIdea({ title, premise: 'A premise.' })

describe('createCacheIdeaStorage', () => {
  it('starts empty and never loses the list from the cache', async () => {
    const storage = setup()
    expect(await storage.list()).toEqual([])
    expect(await storage.get('x')).toBeUndefined()
    expect(storage.queryOptions).toEqual({ staleTime: Infinity, gcTime: Infinity })
  })

  it('creates an idea with a new id, stored as the idea id', async () => {
    const storage = setup()
    const record = await storage.save(idea('Reeds'))
    expect(record).toMatchObject({ id: 'id-1', createdAt: 1000, updatedAt: 1000, idea: { title: 'Reeds', id: 'id-1' } })
    expect(await storage.get('id-1')).toEqual(record)
  })

  it('replaces an idea by id, keeps its creation time and puts it first', async () => {
    const storage = setup()
    await storage.save(idea('First'))
    await storage.save(idea('Second'))
    const updated = await storage.save(idea('First, changed'), 'id-1')
    expect(updated).toMatchObject({ id: 'id-1', createdAt: 1000, updatedAt: 1002 })
    expect((await storage.list()).map(r => r.idea.title)).toEqual(['First, changed', 'Second'])
  })

  it('takes the idea\'s own id when no id is given', async () => {
    const storage = setup()
    const record = await storage.save({ ...idea('Own'), id: 'mine' })
    expect(record.id).toBe('mine')
  })

  it('removes an idea', async () => {
    const storage = setup()
    await storage.save(idea('A'))
    await storage.save(idea('B'))
    await storage.remove('id-1')
    expect((await storage.list()).map(r => r.id)).toEqual(['id-2'])
    await storage.remove('missing')
    expect(await storage.list()).toHaveLength(1)
  })

  it('keeps the application\'s meta: given meta replaces it, a later save without it keeps it', async () => {
    const storage = setup()
    const first = await storage.save(idea('Reeds'), undefined, { status: 'draft' })
    expect(first.meta).toEqual({ status: 'draft' })
    const second = await storage.save(idea('Reeds, changed'), first.id)
    expect(second.meta).toEqual({ status: 'draft' })
    const third = await storage.save(idea('Reeds, again'), first.id, { status: 'ready', campaign: 'c1' })
    expect(third.meta).toEqual({ status: 'ready', campaign: 'c1' })
    expect((await storage.save(idea('No meta ever'))).meta).toBeUndefined()
  })
})

describe('randomId', () => {
  afterEach(() => vi.unstubAllGlobals())
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

  it('builds a UUID from getRandomValues when randomUUID is missing', () => {
    const getRandomValues = vi.fn(<T extends ArrayBufferView>(array: T) => {
      new Uint8Array(array.buffer).forEach((_, i) => (array as unknown as Uint8Array)[i] = i * 17)
      return array
    })
    vi.stubGlobal('crypto', { getRandomValues })
    const id = randomId()
    expect(id).toMatch(uuid)
    expect(getRandomValues).toHaveBeenCalledOnce()
  })

  it('saves an idea without randomUUID', async () => {
    vi.stubGlobal('crypto', { getRandomValues: <T extends ArrayBufferView>(a: T) => a })
    const pinia = createPinia()
    createApp({}).use(pinia).use(PiniaColada)
    const record = await createCacheIdeaStorage(useQueryCache(pinia)).save(idea('Insecure'))
    expect(record.id).toMatch(uuid)
  })

  it('uses randomUUID when there is one', () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'fixed' })
    expect(randomId()).toBe('fixed')
  })
})
