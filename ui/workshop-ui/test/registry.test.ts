import { describe, expect, it } from 'vitest'
import { NEUTRAL_WORKSHOP } from '@sfxcode/quillmancer-story-format'
import type { WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { createWorkshopRegistry } from '../src/runtime/utils/registry'

const glass: WorkshopRuleset = { id: 'glass', label: 'Glass Coast' }

describe('createWorkshopRegistry', () => {
  it('starts with the given rulesets and appends new ones', () => {
    const registry = createWorkshopRegistry([NEUTRAL_WORKSHOP])
    registry.register(glass)
    expect(registry.rulesets.value.map(r => r.id)).toEqual(['neutral', 'glass'])
  })

  it('replaces a ruleset with the same id and keeps its place', () => {
    const registry = createWorkshopRegistry([NEUTRAL_WORKSHOP, glass])
    registry.register({ id: 'neutral', label: 'Changed' })
    expect(registry.rulesets.value.map(r => r.label)).toEqual(['Changed', 'Glass Coast'])
  })

  it('is empty without rulesets', () => {
    expect(createWorkshopRegistry().rulesets.value).toEqual([])
  })
})

describe('storage of the registry', () => {
  it('has none by default and takes the one it is given', () => {
    expect(createWorkshopRegistry().storage.value).toBeUndefined()
    const storage = { list: async () => [], get: async () => undefined, save: async () => {
      throw new Error('x')
    },
    remove: async () => {}
    }
    const registry = createWorkshopRegistry([], storage)
    expect(registry.storage.value).toBe(storage)
    const other = { ...storage }
    registry.setStorage(other)
    expect(registry.storage.value).toBe(other)
  })
})
