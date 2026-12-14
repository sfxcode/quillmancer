// What the runtime files get from `#imports` and `#app` inside a Nuxt application, reduced to what the mount tests need.
// Nothing here is a global: a runtime file that uses a Nuxt API without importing it fails with a ReferenceError, as it
// does in an application that does not auto-import into the module.
import { ref } from 'vue'
import type { Ref } from 'vue'
import { vi } from 'vitest'

const state = new Map<string, Ref<unknown>>()
export function useState<T>(key: string, init?: () => T): Ref<T> {
  if (!state.has(key)) state.set(key, ref(init?.()))
  return state.get(key) as Ref<T>
}
export const resetState = () => state.clear()

export const toast = { add: vi.fn() }
export const useToast = () => toast

// The application of the test sets this (see `mountContext`)
export const nuxtApp: { $workshop?: unknown } = {}
export const useNuxtApp = () => nuxtApp
export const useRuntimeConfig = () => ({ public: { workshopUi: { neutral: true } } })
export const defineNuxtPlugin = <T>(plugin: T): T => plugin

// The auto-imports the module registers (`addImports` in module.ts)
export { useIdeaMutations, useIdeas } from '../../src/runtime/composables/useIdeas'
export { useSnapshots } from '../../src/runtime/composables/useSnapshots'
export { useWorkshop } from '../../src/runtime/composables/useWorkshop'
export { useWorkshopDraft } from '../../src/runtime/composables/useWorkshopDraft'
