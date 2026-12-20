// Loot by budget: a hoard worth about the budget, laid out over magic items (single pieces, drawSingles), gear and
// arms (fillBudget) and coins for the rest (fillBudget). Prices and the value of magic items by rarity are the SRD's;
// the split of the budget is our own design.
import { defineGenerator, drawSingles, fillBudget } from '@sfxcode/quillmancer-generators'
import type { BudgetFill, GeneratorContext, Priced } from '@sfxcode/quillmancer-generators'
import type { SrdCatalogItem } from './catalog.ts'
import type { Rarity, SrdCoin, SrdMagicItem } from './data.ts'

export interface LootInput {
  // The hoard's worth in gold pieces
  budgetGp: number
  // Include magic items (default true)
  magic?: boolean
  // Different items at most, per part (default 3)
  maxFinds?: number
}

export interface LootFind {
  id: string
  name: string
  count: number
  // in copper
  value: number
}

export interface Loot {
  magic: LootFind[]
  items: LootFind[]
  coins: LootFind[]
  // in copper, at most the budget
  value: number
}

// Shares of the budget: magic first, then gear; coins take what is left
export const LOOT_SHARES = { magic: 0.3, items: 0.3 }

export type NamedCoin = SrdCoin & { name: string }
export type NamedMagicItem = SrdMagicItem & { name: string }

const RANK: Rarity[] = ['common', 'uncommon', 'rare', 'very-rare', 'legendary']

// The price of a magic item from its rarity (the lowest one when the item comes in several); a consumable (a potion)
// is worth half. Spell scrolls (their value depends on the spell), artifacts and items of varying rarity have none.
export function magicItemPrice(item: SrdMagicItem, values: Partial<Record<Rarity, number | null>>): number | undefined {
  if (item.kind === 'scroll') return undefined
  const rarity = RANK.find(r => item.rarities.includes(r))
  const value = rarity && values[rarity]
  if (!value) return undefined
  return item.kind === 'potion' ? value / 2 : value
}

export type LootContext = GeneratorContext<Record<string, unknown>>
const total = (finds: readonly LootFind[]) => finds.reduce((sum, f) => sum + f.value, 0)
const find = <T extends Priced & { id: string }>(fill: BudgetFill<T>): LootFind => ({ id: fill.item.id, name: fill.item.name, count: fill.count, value: fill.value })

export function lootFor(input: LootInput, c: LootContext): Loot {
  const budget = Math.round(input.budgetGp * 100)
  const maxFinds = input.maxFinds ?? 3
  const values = c.use('magic.values') as Partial<Record<Rarity, number | null>>
  const magicItems = (c.use('magic.items') as readonly NamedMagicItem[])
    .map(m => ({ id: m.id, name: m.name, price: magicItemPrice(m, values) }))
    .filter((m): m is { id: string, name: string, price: number } => m.price !== undefined)
  const magic = input.magic === false ? [] : drawSingles(magicItems, Math.floor(budget * LOOT_SHARES.magic), maxFinds, c.rng, find)
  // gear and arms, not food or animals; with what the magic left of its share
  const goods = (c.use('catalog.items') as readonly SrdCatalogItem[]).filter(i => i.source !== 'gear' || i.soldBy.some(s => s !== 'inn' && s !== 'stable'))
  const items = fillBudget(goods, Math.floor(budget * (LOOT_SHARES.magic + LOOT_SHARES.items)) - total(magic), maxFinds, c.rng, find)
  const coins = fillBudget((c.use('coins') as readonly NamedCoin[]).map(x => ({ id: x.id, name: x.name, price: x.valueCp })), budget - total(magic) - total(items), maxFinds, c.rng, find)
  return { magic, items, coins, value: total(magic) + total(items) + total(coins) }
}

export const lootGenerator = defineGenerator<LootInput, Loot>({
  id: 'srd.loot',
  needs: ['magic.items', 'magic.values', 'catalog.items', 'coins'],
  generate: lootFor
})
