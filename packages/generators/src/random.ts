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

// A whole number from min to max, both included
export function intBetween(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

// Like intBetween, in either order of the bounds and never past the upper one
export function between(min: number, max: number, rng: Rng): number {
  const [low, high] = min <= max ? [min, max] : [max, min]
  return low + Math.min(high - low, Math.floor(rng() * (high - low + 1)))
}

// True with probability p (one draw)
export function chance(p: number, rng: Rng): boolean {
  return rng() < p
}

// One element, every element equally likely; undefined for an empty list
export function pick<T>(list: readonly T[], rng: Rng): T | undefined {
  return list.length ? list[Math.min(list.length - 1, Math.floor(rng() * list.length))] : undefined
}

// One element of a list that must not be empty
export function pickOne<T>(list: readonly T[], rng: Rng): T {
  if (!list.length) throw new Error('pickOne: empty list')
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!
}

export interface WeightedValue<T> {
  value: T
  weight: number
}

// A value by weight; a weight of 0 or less is never drawn, and a list without a positive weight falls back to an even
// pick (one draw either way)
export function drawWeighted<T>(list: readonly WeightedValue<T>[], rng: Rng): T {
  const valid = list.filter(e => e.weight > 0)
  if (!valid.length) return pickOne(list.map(e => e.value), rng)
  return weightedBy(valid, rng, e => e.weight).value
}

// One element by its weight (default 1); the last one when rounding leaves a rest. The list must not be empty.
export function weighted<T extends { weight?: number }>(list: readonly T[], rng: Rng): T {
  return weightedBy(list, rng, item => item.weight ?? 1)
}

// Like weighted, with the weight read by a function (for items whose weight has another name)
export function weightedBy<T>(list: readonly T[], rng: Rng, weightOf: (item: T) => number): T {
  const total = list.reduce((sum, item) => sum + weightOf(item), 0)
  let roll = rng() * total
  for (const item of list) {
    roll -= weightOf(item)
    if (roll < 0) return item
  }
  return list[list.length - 1]!
}

// Up to `n` different values by weight, without putting back: one draw per value, each against the weights still in
// the list (when rounding leaves a rest, or no weight is left, the last one is taken)
export function drawWeightedDistinct<T>(list: readonly WeightedValue<T>[], n: number, rng: Rng): T[] {
  const rest = [...list]
  const drawn: T[] = []
  while (drawn.length < n && rest.length) {
    const total = rest.reduce((sum, e) => sum + Math.max(0, e.weight), 0)
    let roll = rng() * total
    const i = rest.findIndex((e) => {
      roll -= Math.max(0, e.weight)
      return roll < 0
    })
    drawn.push(rest.splice(i < 0 ? rest.length - 1 : i, 1)[0]!.value)
  }
  return drawn
}

// A shuffled copy (Fisher–Yates)
export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

// n different elements (fewer when the list is shorter), in drawing order; one draw per element
export function sample<T>(list: readonly T[], n: number, rng: Rng): T[] {
  const rest = [...list]
  const result: T[] = []
  while (result.length < n && rest.length) result.push(rest.splice(Math.floor(rng() * rest.length), 1)[0]!)
  return result
}
