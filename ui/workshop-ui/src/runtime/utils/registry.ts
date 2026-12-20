// What the workshop works with: the registered rulesets and the idea store. Plain Vue refs, no Nuxt, so it can be
// tested on its own.
import type { Ref, ShallowRef } from 'vue'
import { shallowRef } from 'vue'
import type { WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import type { IdeaStorage } from '../../storage'

export interface WorkshopRegistry {
  rulesets: Readonly<Ref<readonly WorkshopRuleset[]>>
  // Adds a ruleset, or replaces the one with the same id (keeps its place)
  register: (ruleset: WorkshopRuleset) => void
  // The store of the ideas; the module starts with the cache-backed one, an application sets its own
  storage: Readonly<ShallowRef<IdeaStorage | undefined>>
  setStorage: (storage: IdeaStorage) => void
}

export function createWorkshopRegistry(initial: readonly WorkshopRuleset[] = [], initialStorage?: IdeaStorage): WorkshopRegistry {
  const rulesets = shallowRef<readonly WorkshopRuleset[]>([])
  const storage = shallowRef<IdeaStorage | undefined>(initialStorage)
  const register = (ruleset: WorkshopRuleset) => {
    const list = rulesets.value
    const at = list.findIndex(r => r.id === ruleset.id)
    rulesets.value = at < 0 ? [...list, ruleset] : list.map((r, i) => i === at ? ruleset : r)
  }
  initial.forEach(register)
  const setStorage = (next: IdeaStorage) => {
    storage.value = next
  }
  return { rulesets, register, storage, setStorage }
}
