// Persists the workshop's part of the Pinia Colada query cache in IndexedDB. Add it to the application's
// `colada.options.ts`; the application's own persister should skip these keys with `isWorkshopEntry`.
// No Nuxt in here: `colada.options.ts` is loaded outside of the module.
import { PiniaColadaCachePersister } from '@pinia/colada-plugin-cache-persister'
import type { CachePersisterOptions, PiniaColadaStorage } from '@pinia/colada-plugin-cache-persister'
import { deleteDB, openDB } from 'idb'
import type { IDBPDatabase } from 'idb'
import { WORKSHOP_QUERY_PREFIX } from './storage'

export const WORKSHOP_DATABASE = 'rpg-ai-workshop'
export const WORKSHOP_CACHE_KEY = 'rpg-ai-workshop-cache'
const STORE = 'kv'
let connection: Promise<IDBPDatabase> | undefined

function open(): Promise<IDBPDatabase> {
  connection ??= openDB(WORKSHOP_DATABASE, 1, { upgrade: db => void db.createObjectStore(STORE) }).catch((error) => {
    connection = undefined
    throw error
  })
  return connection
}

// One key/value store in IndexedDB, opened on first use; without IndexedDB (server, blocked storage) it stores nothing
export const workshopIdbStorage: PiniaColadaStorage = {
  async getItem(key) {
    if (typeof indexedDB === 'undefined') return null
    return ((await (await open()).get(STORE, key)) as string | undefined) ?? null
  },
  async setItem(key, value) {
    if (typeof indexedDB === 'undefined') return
    await (await open()).put(STORE, value, key)
  },
  async removeItem(key) {
    if (typeof indexedDB === 'undefined') return
    await (await open()).delete(STORE, key)
  }
}

// Drops the stored workshop cache and its database
export async function clearWorkshopCache(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    if (connection) (await connection).close()
  } catch { /* already closed */ }
  connection = undefined
  await deleteDB(WORKSHOP_DATABASE)
}

// For a filter of the application's own persister: true for a cache entry that belongs to the workshop
export const isWorkshopEntry = (entry: { key: readonly unknown[] }): boolean => entry.key[0] === WORKSHOP_QUERY_PREFIX

let installed = false

// Whether a workshop persister is part of the Colada setup (the module then waits for the restore before it starts)
export const workshopCachePersisterInstalled = (): boolean => installed

export type WorkshopPersisterOptions = Pick<CachePersisterOptions, 'storage' | 'key' | 'debounce' | 'onStringifyError' | 'onParseError'>

// Colada plugin: `plugins: [workshopCachePersister()]`. The default debounce is short because the cache is the store
// of the default workshop storage, not just a copy.
export function workshopCachePersister(options: WorkshopPersisterOptions = {}) {
  const persister = PiniaColadaCachePersister({
    key: WORKSHOP_CACHE_KEY,
    storage: workshopIdbStorage,
    debounce: 50,
    ...options,
    filter: { predicate: isWorkshopEntry }
  })
  return (context: Parameters<typeof persister>[0]) => {
    installed = true
    persister(context)
  }
}
