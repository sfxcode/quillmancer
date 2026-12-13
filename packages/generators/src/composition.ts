// Composing places and people: which features of a catalogue a place has (one chance each), how a total splits into
// units by shares, filling a person's or a place's things up to a budget, and trying again until a name is free.
// The catalogues, chances, shares and budgets are the ruleset's; these are only the draws, in a fixed order.
import type { Rng } from './random.ts'
import { weightedBy } from './random.ts'

export interface FeatureOptions<K> {
  // Exactly these features (a choice of the user) instead of the chances
  only?: readonly K[]
  // Features that are out (the place has them already)
  skip?: (key: K) => boolean
  // Draw for every key even when `only` or `skip` decides it, so the draws stay the same whatever is chosen or present
  drawAlways?: boolean
}

// The features that stand, in catalogue order: each key with its own chance
export function rollFeatures<K>(keys: readonly K[], chanceOf: (key: K) => number, rng: Rng, options: FeatureOptions<K> = {}): K[] {
  return keys.filter((key) => {
    if (options.drawAlways) {
      const roll = rng()
      if (options.skip?.(key)) return false
      return options.only ? options.only.includes(key) : roll < chanceOf(key)
    }
    if (options.skip?.(key)) return false
    return options.only ? options.only.includes(key) : rng() < chanceOf(key)
  })
}

export interface ShareOptions {
  // Each share varies by up to this fraction either way (default 0.2: 80–120 %)
  jitter?: number
  // Units below this size join the largest (default 2)
  minUnit?: number
}

// A total split into units by shares, largest first: each share varied once (one draw per part, in the given order),
// the rest of the rounding and every unit below the minimum go to the largest. Units of 0 stay in the list.
export function splitByShares<T extends { share: number }>(total: number, parts: readonly T[], rng: Rng, options: ShareOptions = {}): Array<T & { count: number }> {
  const jitter = options.jitter ?? 0.2
  const minUnit = options.minUnit ?? 2
  const units = parts.map(part => ({ ...part, count: Math.floor(total * part.share * (1 - jitter + rng() * 2 * jitter)) }))
  const sum = units.reduce((s, u) => s + u.count, 0)
  units.sort((a, b) => b.count - a.count)
  if (!units.length) return units
  units[0]!.count = Math.max(0, units[0]!.count + total - sum)
  for (const unit of units.slice(1)) {
    if (unit.count >= minUnit) continue
    units[0]!.count += unit.count
    unit.count = 0
  }
  return units
}

export interface BudgetSource<D> {
  weight: number
  // A candidate, or undefined when the source has nothing that fits
  draw: () => D | undefined
}

export interface BudgetOptions<D> {
  budget: number
  // Stop once within this fraction below the budget, never go more than this fraction above it (e.g. 0.15)
  tolerance: number
  maxItems: number
  // Draws at most (default 40)
  attempts?: number
  // Value and number of things there already
  startValue?: number
  startCount?: number
  valueOf: (drawn: D) => number
  // False for a candidate that must not be taken (a duplicate, an excluded thing)
  accept: (drawn: D) => boolean
  // Runs for each taken candidate before the next draw (to mark it used)
  onTake?: (drawn: D) => void
}

// Draws from weighted sources until the budget is nearly reached, the list is full or the attempts are used up
export function drawToBudget<D>(sources: readonly BudgetSource<D>[], options: BudgetOptions<D>, rng: Rng): D[] {
  const taken: D[] = []
  let sum = options.startValue ?? 0
  const upper = options.budget * (1 + options.tolerance)
  const attempts = options.attempts ?? 40
  for (let attempt = 0; attempt < attempts && taken.length + (options.startCount ?? 0) < options.maxItems && sum < options.budget * (1 - options.tolerance); attempt++) {
    const drawn = (weightedBy(sources, s => s.weight, rng) as BudgetSource<D> | undefined)?.draw()
    if (drawn === undefined || sum + options.valueOf(drawn) > upper) continue
    if (!options.accept(drawn)) continue
    sum += options.valueOf(drawn)
    taken.push(drawn)
    options.onTake?.(drawn)
  }
  return taken
}

// One of the hooks, or undefined for none. One draw even without hooks, so a ruleset without hooks keeps the stream of
// the others.
export function pickHook(hooks: readonly string[] | undefined, rng: Rng): string | undefined {
  const u = rng()
  return hooks?.length ? hooks[Math.min(hooks.length - 1, Math.floor(u * hooks.length))] : undefined
}

// A value tried again while it is taken (a name already used at the place), at most `attempts` times
export function retryWhile<T>(value: T, taken: (value: T) => boolean, again: (value: T) => T, attempts: number): T {
  let current = value
  for (let attempt = 0; taken(current) && attempt < attempts; attempt++) current = again(current)
  return current
}
