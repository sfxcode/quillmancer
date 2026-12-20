import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import type { StoryIdea } from '@sfxcode/quillmancer-story-format'
import type { MaybeRefOrGetter } from 'vue'
import { toValue } from 'vue'
import type { IdeaSnapshot } from '../../snapshot'
import { restoreSnapshot, saveSnapshot } from '../../snapshotActions'
import { ideaKeys, WORKSHOP_QUERY_PREFIX } from '../../storage'
import type { IdeaRecord, IdeaStorage } from '../../storage'
import { useWorkshop } from './useWorkshop'

function currentStorage(): IdeaStorage {
  const storage = useWorkshop().storage.value
  if (!storage) throw new Error('quillmancer-workshop: no idea storage is set, call useWorkshop().setStorage(...)')
  return storage
}

// The snapshots of one idea (newest first) with create, restore and remove. A restore takes an automatic snapshot of
// the current state first. Unsaved changes are saved by the caller before it creates or restores.
export function useSnapshots(ideaId: MaybeRefOrGetter<string | undefined>) {
  const storage = currentStorage()
  const queryCache = useQueryCache()
  const list = useQuery({
    key: () => [...ideaKeys.snapshots(toValue(ideaId) ?? '')],
    query: () => (toValue(ideaId) ? storage.snapshots.list(toValue(ideaId)!) : Promise.resolve([] as IdeaSnapshot[])),
    ...storage.queryOptions,
    enabled: () => import.meta.client
  })
  const refresh = () => queryCache.invalidateQueries({ key: [WORKSHOP_QUERY_PREFIX] })
  const create = useMutation({
    mutation: (input: { idea: StoryIdea, name?: string }) => saveSnapshot(storage, input.idea, { name: input.name }),
    onSettled: refresh
  })
  const restore = useMutation({
    mutation: (input: { snapshot: IdeaSnapshot, current: IdeaRecord }) => restoreSnapshot(storage, input.snapshot, input.current),
    onSettled: refresh
  })
  const remove = useMutation({
    mutation: (id: string) => storage.snapshots.remove(toValue(ideaId) ?? '', id),
    onSettled: refresh
  })
  return { list, create, restore, remove }
}
