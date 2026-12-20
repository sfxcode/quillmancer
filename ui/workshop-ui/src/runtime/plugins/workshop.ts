import { isCacheReady } from '@pinia/colada-plugin-cache-persister'
import { NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import { useQueryCache } from '@pinia/colada'
import { defineNuxtPlugin, useRuntimeConfig } from '#app'
import { createCacheIdeaStorage } from '../../cacheStorage'
import { workshopCachePersisterInstalled } from '../../persist'
import type { WorkshopRegistry } from '../utils/registry'
import { createWorkshopRegistry } from '../utils/registry'

declare module '#app' {
  interface NuxtApp {
    $workshop: WorkshopRegistry
  }
}

// Provides the registry with the cache-backed idea store; an application plugin (listed after this one) calls
// `useWorkshop().register(...)`, and `setStorage(...)` for a store of its own.
export default defineNuxtPlugin({
  name: 'quillmancer-workshop',
  dependsOn: ['Pinia Colada'],
  async setup() {
    const { neutral } = useRuntimeConfig().public.workshopUi as { neutral: boolean }
    // The persister replaces cache entries when it restores them, so nothing may read the cache before that
    if (workshopCachePersisterInstalled()) await isCacheReady()
    return { provide: { workshop: createWorkshopRegistry(neutral ? [NEUTRAL_WORKSHOP] : [], createCacheIdeaStorage(useQueryCache())) } }
  }
})
