import { PiniaColada, useQueryCache } from '@pinia/colada'
import { createPinia } from 'pinia'
import { normalizeIdea } from '@sfxcode/quillmancer-story-format'
import { createApp } from 'vue'
import { describe, expect, it } from 'vitest'
import { createCacheIdeaStorage } from '../src/cacheStorage'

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
