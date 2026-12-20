// Where the workshop keeps its ideas. The application chooses the store through this interface; the default keeps
// them in the Pinia Colada query cache (cacheStorage.ts), another store (a server, a database) implements the same
// four methods. No Nuxt in here: it is imported by `colada.options.ts` too.
import type { StoryIdea } from '@sfxcode/quillmancer-story-format'
import type { IdeaSnapshot, NewSnapshot } from './snapshot'

export type { IdeaSnapshot, NewSnapshot }

// First part of every query key of the workshop; an application's own cache persister leaves these keys out
export const WORKSHOP_QUERY_PREFIX = 'quillmancer-workshop'

export const ideaKeys = {
  all: [WORKSHOP_QUERY_PREFIX, 'ideas'] as const,
  snapshots: (ideaId: string) => [WORKSHOP_QUERY_PREFIX, 'snapshots', ideaId] as const
}

export interface IdeaRecord {
  id: string
  idea: StoryIdea
  createdAt: number
  updatedAt: number
  // Data of the application that belongs to the idea but not to the story (a status, a link to what was made of it);
  // kept as it is, never read by the workshop
  meta?: Record<string, unknown>
}

export interface SnapshotStorage {
  // The snapshots of one idea, newest first
  list: (ideaId: string) => Promise<IdeaSnapshot[]>
  add: (snapshot: NewSnapshot) => Promise<IdeaSnapshot>
  remove: (ideaId: string, id: string) => Promise<void>
}

export interface IdeaStorage {
  // Newest change first
  list: () => Promise<IdeaRecord[]>
  get: (id: string) => Promise<IdeaRecord | undefined>
  // Creates the idea, or replaces the one with this id (default: the idea's own id, else a new one); the stored idea
  // carries the record id as `idea.id`. `meta` replaces the record's meta; without it the earlier meta stays.
  save: (idea: StoryIdea, id?: string, meta?: Record<string, unknown>) => Promise<IdeaRecord>
  // Also removes the idea's snapshots
  remove: (id: string) => Promise<void>
  snapshots: SnapshotStorage
  // How long the query cache may keep the list (milliseconds, `Infinity` allowed); the cache-backed store must
  // never lose it, a server store can leave this out and take the application's defaults
  queryOptions?: { staleTime?: number, gcTime?: number }
}

export function newestFirst(records: readonly IdeaRecord[]): IdeaRecord[] {
  return [...records].sort((a, b) => b.updatedAt - a.updatedAt)
}
