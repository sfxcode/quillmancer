// The default store: the ideas are one entry of the Pinia Colada query cache, and the cache persister (persist.ts)
// writes that entry to IndexedDB. Reads and writes are synchronous inside the cache, so a save cannot interleave
// with another one. Meant for a workshop without a backend; a durable server store replaces it through IdeaStorage.
import type { QueryCache } from '@pinia/colada'
import type { IdeaSnapshot } from './snapshot'
import { newestSnapshotsFirst } from './snapshot'
import type { IdeaRecord, IdeaStorage } from './storage'
import { ideaKeys, newestFirst } from './storage'

export interface CacheStorageOptions {
  now?: () => number
  newId?: () => string
}

export function createCacheIdeaStorage(queryCache: QueryCache, options: CacheStorageOptions = {}): IdeaStorage {
  const now = options.now ?? Date.now
  const newId = options.newId ?? (() => crypto.randomUUID())
  const read = () => queryCache.getQueryData<IdeaRecord[]>([...ideaKeys.all]) ?? []
  const snapshotKey = (ideaId: string) => [...ideaKeys.snapshots(ideaId)]
  const readSnapshots = (ideaId: string) => queryCache.getQueryData<IdeaSnapshot[]>(snapshotKey(ideaId)) ?? []
  const writeSnapshots = (ideaId: string, list: IdeaSnapshot[]) => queryCache.setQueryData<IdeaSnapshot[]>(snapshotKey(ideaId), newestSnapshotsFirst(list))
  const write = (records: IdeaRecord[]) => queryCache.setQueryData<IdeaRecord[]>([...ideaKeys.all], newestFirst(records))
  return {
    queryOptions: { staleTime: Infinity, gcTime: Infinity },
    async list() {
      return newestFirst(read())
    },
    async get(id) {
      return read().find(r => r.id === id)
    },
    async save(idea, id = idea.id ?? newId(), meta) {
      const records = read()
      const before = records.find(r => r.id === id)
      const time = now()
      const kept = meta ?? before?.meta
      const record: IdeaRecord = { id, idea: { ...idea, id }, createdAt: before?.createdAt ?? time, updatedAt: time, ...(kept ? { meta: kept } : {}) }
      write([...records.filter(r => r.id !== id), record])
      return record
    },
    async remove(id) {
      write(read().filter(r => r.id !== id))
      // The snapshots go with the idea: their cache entry is dropped, not left empty
      for (const entry of queryCache.getEntries({ key: snapshotKey(id), exact: true })) queryCache.remove(entry)
    },
    snapshots: {
      async list(ideaId) {
        return newestSnapshotsFirst(readSnapshots(ideaId))
      },
      async add(snapshot) {
        const added: IdeaSnapshot = { ...snapshot, id: newId(), createdAt: now() }
        writeSnapshots(snapshot.ideaId, [...readSnapshots(snapshot.ideaId), added])
        return added
      },
      async remove(ideaId, id) {
        writeSnapshots(ideaId, readSnapshots(ideaId).filter(s => s.id !== id))
      }
    }
  }
}
