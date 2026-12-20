import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import type { StoryIdea } from '@sfxcode/quillmancer-story-format'
import { ideaKeys, WORKSHOP_QUERY_PREFIX } from '../../storage'
import type { IdeaStorage } from '../../storage'
import { useWorkshop } from './useWorkshop'

function currentStorage(): IdeaStorage {
  const storage = useWorkshop().storage.value
  if (!storage) throw new Error('quillmancer-workshop: no idea storage is set, call useWorkshop().setStorage(...)')
  return storage
}

// The saved ideas, newest change first
export function useIdeas() {
  const storage = currentStorage()
  return useQuery({
    key: [...ideaKeys.all],
    query: () => storage.list(),
    ...storage.queryOptions,
    enabled: () => import.meta.client
  })
}

// Save and delete; both refresh the workshop's queries (a delete takes the idea's snapshots with it)
export function useIdeaMutations() {
  const queryCache = useQueryCache()
  const storage = currentStorage()
  const refresh = () => queryCache.invalidateQueries({ key: [WORKSHOP_QUERY_PREFIX] })
  const save = useMutation({
    mutation: (input: { idea: StoryIdea, id?: string, meta?: Record<string, unknown> }) => storage.save(input.idea, input.id, input.meta),
    onSettled: refresh
  })
  const remove = useMutation({
    mutation: (id: string) => storage.remove(id),
    onSettled: refresh
  })
  return { save, remove }
}
