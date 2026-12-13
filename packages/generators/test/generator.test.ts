import { describe, expect, it, vi } from 'vitest'
import { nextId, defineGenerator, MissingCapabilityError, missingCapabilities, runGenerator, seededIds, createRng } from '../src'
import type { Ruleset } from '../src'

// A tiny own-design ruleset: a few goods with prices and a price rule
const ruleset: Ruleset = {
  id: 'test',
  version: '1',
  provides: {
    'catalog.items': [{ name: 'rope', price: 2, weight: 3 }, { name: 'lantern', price: 10, weight: 1 }],
    'price': (base: number, market: 'village' | 'town') => (market === 'village' ? base * 1.5 : base)
  }
}

const stall = defineGenerator<{ market: 'village' | 'town', size: number }, Array<{ id: string, name: string, price: number }>>({
  id: 'stall',
  needs: ['catalog.items', 'price'],
  generate: (input, { rng, ids, use }) => {
    const items = use('catalog.items') as Array<{ name: string, price: number, weight: number }>
    const price = use('price') as (base: number, market: string) => number
    return Array.from({ length: input.size }, () => {
      const item = items[Math.floor(rng() * items.length)]!
      return { id: ids(), name: item.name, price: price(item.price, input.market) }
    })
  }
})

describe('generators and rulesets', () => {
  it('runs with a seed: same seed, same result, ids included when seeded', () => {
    const run = () => runGenerator(stall, { market: 'village', size: 4 }, { ruleset, seed: 'Glasmarsh', ids: seededIds(createRng('ids')) })
    expect(run()).toEqual(run())
    expect(run().every(i => (i.name === 'rope' ? i.price === 3 : i.price === 15))).toBe(true)
  })

  it('is reproducible with only an injected rng: ids follow it', () => {
    const run = () => runGenerator(stall, { market: 'town', size: 4 }, { ruleset, rng: createRng('only-rng') })
    expect(run()).toEqual(run())
    expect(new Set(run().map(i => i.id)).size).toBe(4)
  })

  it('refuses a ruleset that lacks a capability', () => {
    const thin: Ruleset = { id: 'thin', version: '1', provides: { 'catalog.items': [] } }
    expect(missingCapabilities(stall, thin)).toEqual(['price'])
    expect(() => runGenerator(stall, { market: 'town', size: 1 }, { ruleset: thin })).toThrow(MissingCapabilityError)
    expect(() => runGenerator(stall, { market: 'town', size: 1 }, { ruleset: thin })).toThrow('needs "price"')
  })

  it('refuses a capability the generator did not declare', () => {
    const sneaky = defineGenerator<null, unknown>({ id: 'sneaky', needs: [], generate: (_, { use }) => use('price') })
    expect(() => runGenerator(sneaky, null, { ruleset })).toThrow('without declaring it')
  })
})

describe('nextId outside a run', () => {
  it('is always 8 characters, even for a short random fraction', () => {
    for (const value of [0, 0.5, 0.25, 0.123456789]) {
      const spy = vi.spyOn(Math, 'random').mockReturnValue(value)
      expect(nextId()).toHaveLength(8)
      spy.mockRestore()
    }
  })
})
