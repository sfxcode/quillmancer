// Persists the workshop's part of the Pinia Colada query cache in IndexedDB. Add it to the application's
// `colada.options.ts`; the application's own persister should skip these keys with `isWorkshopEntry`.
// No Nuxt in here: `colada.options.ts` is loaded outside of the module.
import { PiniaColadaCachePersister } from '@pinia/colada-plugin-cache-persister'
import type { CachePersisterOptions, PiniaColadaStorage } from '@pinia/colada-plugin-cache-persister'
import { deleteDB, openDB } from 'idb'
import type { IDBPDatabase } from 'idb'
import { WORKSHOP_QUERY_PREFIX } from './storage'

export const WORKSHOP_DATABASE = 'quillmancer-workshop'
export const WORKSHOP_CACHE_KEY = 'quillmancer-workshop-cache'
const STORE = 'kv'
// One connection per database name, opened on first use
const connections = new Map<string, Promise<IDBPDatabase>>()

function open(database: string): Promise<IDBPDatabase> {
  let connection = connections.get(database)
  if (!connection) {
    // Another tab that upgrades or deletes the database must not wait for this connection: close it, a later call reopens
    const release = () => {
      connections.delete(database)
      void opened.then(db => db.close(), () => {})
    }
    const opened: Promise<IDBPDatabase> = openDB(database, 1, {
      upgrade: db => void db.createObjectStore(STORE),
      blocking: release,
      terminated: () => void connections.delete(database)
    })
    connection = opened.catch((error) => {
      connections.delete(database)
      throw error
    })
    connections.set(database, connection)
  }
  return connection
}

// A call that meets a connection which is closing (another tab upgraded the database) throws an InvalidStateError:
// it reopens once and tries again
async function withDb<T>(database: string, fn: (db: IDBPDatabase) => Promise<T>): Promise<T> {
  try {
    return await fn(await open(database))
  } catch (error) {
    if (!(error instanceof Error) || error.name !== 'InvalidStateError') throw error
    connections.delete(database)
    return await fn(await open(database))
  }
}

// One key/value store in an IndexedDB database (default: the workshop's own), opened on first use; without IndexedDB
// (server, blocked storage) it stores nothing. Applications that share an origin give each its own database name.
export function createWorkshopIdbStorage(database: string = WORKSHOP_DATABASE): PiniaColadaStorage {
  return {
    async getItem(key) {
      if (typeof indexedDB === 'undefined') return null
      return ((await withDb(database, db => db.get(STORE, key))) as string | undefined) ?? null
    },
    async setItem(key, value) {
      if (typeof indexedDB === 'undefined') return
      await withDb(database, db => db.put(STORE, value, key))
    },
    async removeItem(key) {
      if (typeof indexedDB === 'undefined') return
      await withDb(database, db => db.delete(STORE, key))
    }
  }
}

export const workshopIdbStorage: PiniaColadaStorage = createWorkshopIdbStorage()

// Drops the stored workshop cache and its database (the default one, or the one given)
export async function clearWorkshopCache(database: string = WORKSHOP_DATABASE): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    const connection = connections.get(database)
    if (connection) (await connection).close()
  } catch { /* already closed */ }
  connections.delete(database)
  // `blocked` only fires while another connection is open; the delete then waits and settles once it closes
  await deleteDB(database, { blocked: () => {} })
}

// For a filter of the application's own persister: true for a cache entry that belongs to the workshop
export const isWorkshopEntry = (entry: { key: readonly unknown[] }): boolean => entry.key[0] === WORKSHOP_QUERY_PREFIX

let installed = false

// Whether a workshop persister is part of the Colada setup (the module then waits for the restore before it starts)
export const workshopCachePersisterInstalled = (): boolean => installed

export type WorkshopPersisterOptions = Pick<CachePersisterOptions, 'storage' | 'key' | 'debounce' | 'onStringifyError' | 'onParseError'> & {
  // The IndexedDB database of the default storage; give each application its own when they share an origin
  database?: string
}

// Colada plugin: `plugins: [workshopCachePersister()]`. The default debounce is short because the cache is the store
// of the default workshop storage, not just a copy.
export function workshopCachePersister({ database, ...options }: WorkshopPersisterOptions = {}) {
  const persister = PiniaColadaCachePersister({
    key: WORKSHOP_CACHE_KEY,
    storage: database ? createWorkshopIdbStorage(database) : workshopIdbStorage,
    debounce: 50,
    ...options,
    filter: { predicate: isWorkshopEntry }
  })
  return (context: Parameters<typeof persister>[0]) => {
    installed = true
    persister(context)
  }
}
