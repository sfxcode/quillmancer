import { describe, expect, it } from 'vitest'
import { createRng, gatherHearsay, layersFrom, pickTeller, placeInRows, rollTruth } from '../src'

describe('hearsay', () => {
  it('rolls the truth by shares', () => {
    expect(rollTruth({}, () => 0.4)).toBe('true')
    expect(rollTruth({}, () => 0.7)).toBe('half')
    expect(rollTruth({}, () => 0.9)).toBe('false')
    expect(rollTruth({ true: 0, half: 0 }, () => 0)).toBe('false')
  })

  it('takes each source and local line at most once and never a text twice', () => {
    const told = gatherHearsay(10, {
      sources: ['secret', 'quest', 'clock'],
      weightOf: s => (s === 'secret' ? 3 : 1),
      local: ['weather', 'prices', 'secret'],
      fromSource: s => s,
      fromLocal: l => l,
      textOf: t => t,
      told: ['prices']
    }, createRng(1))
    expect([...told].sort()).toEqual(['clock', 'quest', 'secret', 'weather'])
    expect(gatherHearsay(2, { sources: [], weightOf: () => 1, local: [], fromSource: s => s, fromLocal: l => l, textOf: t => t }, createRng(1))).toEqual([])
  })

  it('picks tellers who hear a lot, rarely twice, sometimes nobody', () => {
    const used = new Map<string, number>()
    const tellers: (string | undefined)[] = []
    const rng = createRng('tellers')
    for (let i = 0; i < 40; i++) {
      const t = pickTeller(['innkeeper', 'farmer'], p => (p === 'innkeeper' ? 3 : 1), p => used.get(p) ?? 0, rng)
      if (t) used.set(t, (used.get(t) ?? 0) + 1)
      tellers.push(t)
    }
    expect(tellers.filter(t => t === undefined).length).toBeGreaterThan(0)
    expect(used.get('farmer')).toBeGreaterThan(5)
    expect(pickTeller([], () => 1, () => 0, () => 0.9)).toBeUndefined()
  })
})

describe('graph layers', () => {
  it('layers breadth-first from the starts, unreached nodes below the deepest', () => {
    const edges: Record<string, string[]> = { a: ['b', 'c'], b: ['d', 'outside'], c: ['d'], d: [], e: [] }
    const layers = layersFrom(['a', 'b', 'c', 'd', 'e'], ['a'], n => edges[n] ?? [])
    expect(Object.fromEntries(layers)).toEqual({ a: 0, b: 1, c: 1, d: 2, e: 3 })
    expect(layersFrom(['x', 'y'], [], () => [])).toEqual(new Map([['x', 0], ['y', 1]]))
    expect(layersFrom([], ['a'], () => []).size).toBe(0)
  })

  it('places items in rows by list order', () => {
    expect(placeInRows([0, 1, 1, 2, 1], r => r)).toEqual({ columns: [0, 0, 1, 0, 2], rows: 3, width: 3 })
    expect(placeInRows([], () => 0)).toEqual({ columns: [], rows: 0, width: 0 })
  })
})
