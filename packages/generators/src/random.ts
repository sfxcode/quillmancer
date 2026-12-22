// Seeded randomness: the same seed gives the same numbers everywhere (browser, server, scripts), so a preview and the
// result it previews are the same. An Rng returns numbers in [0, 1) like Math.random.

export type Rng = () => number

// FNV-1a over a text: a stable 32-bit seed for a name, an id or any other text
export function seedFrom(text: string): number {
  let h = 0x811C9DC5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

// mulberry32: small, fast and good enough for tables and names (not for cryptography). A text seed goes through seedFrom.
export function createRng(seed: number | string): Rng {
  let a = (typeof seed === 'string' ? seedFrom(seed) : seed) >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A whole number from min to max, both included, in either order of the bounds and never past the upper one
export function between(min: number, max: number, rng: Rng): number {
  const [low, high] = min <= max ? [min, max] : [max, min]
  return low + Math.min(high - low, Math.floor(rng() * (high - low + 1)))
}

// A die: 1 to 100
export function d100(rng: Rng): number {
  return between(1, 100, rng)
}

// True with probability p (one draw)
export function chance(p: number, rng: Rng): boolean {
  return rng() < p
}

// One element, every element equally likely; undefined for an empty list (use pickOne when the list can't be empty)
export function pick<T>(list: readonly T[], rng: Rng): T | undefined {
  return list.length ? list[Math.min(list.length - 1, Math.floor(rng() * list.length))] : undefined
}

// One element of a list that must not be empty
export function pickOne<T>(list: readonly T[], rng: Rng): T {
  if (!list.length) throw new Error('pickOne: empty list')
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!
}

// A weight as it counts in a draw: anything that isn't a positive finite number is 0
const effective = (weight: number): number => (Number.isFinite(weight) && weight > 0 ? weight : 0)

// One element by the weight the function reads; a weight of 0 (or negative, or not a number) is never drawn unless no
// element has a weight left: then the last one is taken. The list must not be empty.
export function weightedBy<T>(list: readonly T[], weightOf: (item: T) => number, rng: Rng): T {
  const total = list.reduce((sum, item) => sum + effective(weightOf(item)), 0)
  let roll = rng() * total
  for (const item of list) {
    roll -= effective(weightOf(item))
    if (roll < 0) return item
  }
  return list[list.length - 1]!
}

// Like weightedBy (same draw, same rng use), typed for a list that can be empty: undefined then, without a draw
export function weightedByOrUndefined<T>(list: readonly T[], weightOf: (item: T) => number, rng: Rng): T | undefined {
  return list.length ? weightedBy(list, weightOf, rng) : undefined
}

// One element by its `weight` (default 1). The list must not be empty.
export function weighted<T extends { weight?: number }>(list: readonly T[], rng: Rng): T {
  return weightedBy(list, item => item.weight ?? 1, rng)
}

export interface WeightedValue<T> {
  value: T
  weight: number
}

// A value by weight; a weight of 0 or less is never drawn, and a list without a positive weight falls back to an even
// pick (one draw either way)
export function weightedValue<T>(list: readonly WeightedValue<T>[], rng: Rng): T {
  const valid = list.filter(e => effective(e.weight) > 0)
  if (!valid.length) return pickOne(list.map(e => e.value), rng)
  return weightedBy(valid, e => e.weight, rng).value
}

// Up to `n` different values by weight, without putting back: one draw per value, each against the weights still in
// the list (when no weight is left, the last one is taken)
export function weightedDistinct<T>(list: readonly WeightedValue<T>[], n: number, rng: Rng): T[] {
  const rest = [...list]
  const drawn: T[] = []
  while (drawn.length < n && rest.length) {
    const item = weightedBy(rest, e => e.weight, rng)
    rest.splice(rest.indexOf(item), 1)
    drawn.push(item.value)
  }
  return drawn
}

// A shuffled copy (Fisher–Yates)
export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

// n different elements (fewer when the list is shorter), in drawing order; one draw per element
export function sample<T>(list: readonly T[], n: number, rng: Rng): T[] {
  const rest = [...list]
  const result: T[] = []
  while (result.length < n && rest.length) result.push(rest.splice(Math.min(rest.length - 1, Math.floor(rng() * rest.length)), 1)[0]!)
  return result
}
