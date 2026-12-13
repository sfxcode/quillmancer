import { describe, expect, it } from 'vitest'
import * as root from '../src'
import * as workshop from '../src/workshopEntry'

describe('workshop entry', () => {
  it('exports the workshop layer, which the root exports too', () => {
    for (const name of ['workshopCompleteness', 'checkCatalogueRefs', 'NEUTRAL_WORKSHOP', 'normalizeIdea']) {
      expect(workshop).toHaveProperty(name)
      expect((root as Record<string, unknown>)[name]).toBe((workshop as Record<string, unknown>)[name])
    }
  })
})
