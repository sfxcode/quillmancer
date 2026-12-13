import { useNuxtApp } from '#app'
import type { WorkshopRegistry } from '../utils/registry'

// The workshop's registered rulesets: `const { rulesets, register } = useWorkshop()`
export function useWorkshop(): WorkshopRegistry {
  return useNuxtApp().$workshop
}
