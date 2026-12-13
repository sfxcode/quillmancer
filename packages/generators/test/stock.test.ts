import { describe, expect, it } from 'vitest'
import { assignByPriority, bestOf, createRng, meetBounds, rollStock } from '../src'

describe('stock', () => {
  const goods = [{ name: 'bread', chance: 100 }, { name: 'salt', chance: 90 }, { name: 'silk', chance: 5 }, { name: 'phoenix egg', chance: 100, rare: true }, { name: 'star map', chance: 100, rare: true }]
  it('rolls, caps the rare class and keeps the target', () => {
    const stock = rollStock(goods, { chanceOf: g => g.chance, target: 3, minimum: 1, capped: g => Boolean(g.rare), cap: 1 }, createRng(4))
    expect(stock.length).toBeLessThanOrEqual(3)
    expect(stock.filter(g => g.rare).length).toBeLessThanOrEqual(1)
  })
  it('fills an empty shop with the likeliest, never with the rare class', () => {
    // a roll of 100 misses everything under 100 %
    const goods = [{ name: 'bread', chance: 99 }, { name: 'salt', chance: 90 }, { name: 'silk', chance: 5 }, { name: 'phoenix egg', chance: 99, rare: true }]
    const stock = rollStock(goods, { chanceOf: g => g.chance, target: 3, minimum: 2, capped: g => Boolean(g.rare) }, () => 0.999)
    expect(stock.map(g => g.name)).toEqual(['bread', 'salt'])
    expect(rollStock(goods, { chanceOf: g => g.chance, target: 3, minimum: 2, locked: 2 }, () => 0.999)).toEqual([])
  })
})

describe('attributes', () => {
  it('takes the best roll', () => {
    const rolls = [12, 80, 45]
    expect(bestOf(() => rolls.shift()!, 3, Math.random)).toBe(80)
  })
  it('hands out the best values in priority order under each maximum', () => {
    expect(assignByPriority([30, 95, 60], ['agility', 'strength', 'wits'], k => (k === 'agility' ? 70 : 100))).toEqual({ agility: 60, strength: 95, wits: 30 })
  })
  it('rolls again below the minimum, then lifts and cuts', () => {
    const r = meetBounds({ strength: 10, agility: 99, wits: 40 }, ['strength', 'agility', 'wits'], k => (k === 'strength' ? { min: 95, max: 100 } : k === 'agility' ? { min: 1, max: 70 } : { min: 1, max: 100 }), () => 20, createRng(1),
      { attempts: 3, locked: ['wits'] })
    expect(r.values).toEqual({ strength: 95, agility: 70, wits: 40 })
    expect(r.adjusted).toEqual(['strength', 'agility'])
  })
})
