// Loot by budget: a hoard is a value laid out over parts (goods, gear, magic, coins …). These are the generic draws;
// how big the budget is, how it is split and which catalogue feeds which part is the ruleset's.
import type { Rng } from './random.ts'
import { pick } from './random.ts'

export interface Priced {
  name: string
  // Price in the smallest coin; a range when `priceTo` is set
  price: number
  priceTo?: number
}

// A price within the item's range (one draw for a range, none for a fixed price)
export function priceOf(item: Priced, rng: Rng): number {
  return item.priceTo ? item.price + Math.floor(rng() * (item.priceTo - item.price + 1)) : item.price
}

export interface BudgetFill<T> {
  item: T
  count: number
  value: number
}

// Fills a budget with pieces: up to `maxFinds` draws of different items, each taking 35–70 % of what is left (the last
// one what fits), as many pieces as fit. `make` turns a fill into the caller's find; it runs before the next draw and
// may draw itself (an id).
export function fillBudget<T extends Priced, F>(candidates: readonly T[], budget: number, maxFinds: number, rng: Rng, make: (fill: BudgetFill<T>) => F): F[] {
  const finds: F[] = []
  const used = new Set<string>()
  let rest = budget
  for (let i = 0; i < maxFinds && rest > 0; i++) {
    const free = candidates.filter(c => !used.has(c.name) && c.price > 0 && c.price <= rest)
    const item = pick(free, rng)
    if (!item) break
    used.add(item.name)
    const piece = Math.max(1, priceOf(item, rng))
    const target = i === maxFinds - 1 ? rest : rest * (0.35 + rng() * 0.35)
    const count = Math.max(1, Math.min(Math.floor(rest / piece), Math.floor(target / piece)))
    const value = piece * count
    if (value > rest) break
    finds.push(make({ item, count, value }))
    rest -= value
  }
  return finds
}

// Single pieces of different items, while one fits what is left of the budget (magic, art objects)
export function drawSingles<T extends Priced, F>(candidates: readonly T[], budget: number, maxFinds: number, rng: Rng, make: (fill: BudgetFill<T>) => F): F[] {
  const finds: F[] = []
  const taken = new Set<string>()
  let rest = budget
  for (let i = 0; i < maxFinds && rest > 0; i++) {
    const free = candidates.filter(c => c.price > 0 && c.price <= rest && !taken.has(c.name))
    const item = pick(free, rng)
    if (!item) break
    const value = priceOf(item, rng)
    if (value > rest) break
    taken.add(item.name)
    finds.push(make({ item, count: 1, value }))
    rest -= value
  }
  return finds
}
