// Saving and restoring snapshots on any IdeaStorage. No Nuxt, so it is tested on its own.
import type { IdeaOptions, StoryIdea } from '@sfxcode/quillmancer-story-format'
import type { IdeaSnapshot } from './snapshot'
import { AUTO_SNAPSHOT_MAX, ideaFromSnapshot, newSnapshot, surplusAutomatic } from './snapshot'
import type { IdeaRecord, IdeaStorage } from './storage'

export interface SaveSnapshotOptions {
  name?: string
  automatic?: boolean
  // Automatic snapshots kept per idea
  max?: number
}

// Saves the idea's state as given (the caller saves unsaved changes first). Old automatic snapshots beyond the limit go.
export async function saveSnapshot(storage: IdeaStorage, idea: StoryIdea, options: SaveSnapshotOptions = {}): Promise<IdeaSnapshot> {
  const snapshot = await storage.snapshots.add(newSnapshot(idea, options))
  if (options.automatic) {
    const all = await storage.snapshots.list(snapshot.ideaId)
    for (const old of surplusAutomatic(all, options.max ?? AUTO_SNAPSHOT_MAX)) {
      if (old.id !== snapshot.id) await storage.snapshots.remove(old.ideaId, old.id)
    }
  }
  return snapshot
}

// The idea at the snapshot; the current state is saved automatically first, so a restore can be undone
export async function restoreSnapshot(storage: IdeaStorage, snapshot: IdeaSnapshot, current: IdeaRecord, ideaOptions?: IdeaOptions): Promise<IdeaRecord> {
  await saveSnapshot(storage, current.idea, { automatic: true })
  return storage.save(ideaFromSnapshot(snapshot, current.id, ideaOptions), current.id)
}
