// Rolled attributes: a roll (d100, or the best of two), rolls handed out best first in a priority order under each
// attribute's maximum, and values below their minimum rolled again a few times before they are lifted. Which
// attributes, their order, the bounds and the roll are the ruleset's.
import type { Rng } from './random.ts'

// The best of `n` rolls, rolled in order
export function bestOf(roll: (rng: Rng) => number, n: number, rng: Rng): number {
  if (!(n >= 1)) throw new RangeError('bestOf: n must be at least 1')
  let best = -Infinity
  for (let i = 0; i < n; i++) best = Math.max(best, roll(rng))
  return best
}

// The values, best first, onto the keys in priority order: each key takes the best remaining value under its maximum;
// when none fits, the smallest (to be cut later)
export function assignByPriority<K extends string>(values: readonly number[], priority: readonly K[], maxOf: (key: K) => number = () => Infinity): Partial<Record<K, number>> {
  const rest = [...values].sort((a, b) => b - a)
  const result: Partial<Record<K, number>> = {}
  for (const key of priority) {
    if (!rest.length) break
    const index = rest.findIndex(v => v <= maxOf(key))
    result[key] = rest.splice(index >= 0 ? index : rest.length - 1, 1)[0]
  }
  return result
}

export interface Bounds {
  min: number
  max: number
}

// Every key within its bounds: a missing value is rolled, one below the minimum rolled again (keeping the best) up to
// `attempts` times, then lifted; one above the maximum cut. Locked keys stay as they are. `adjusted` lists the keys
// that were lifted or cut.
export function meetBounds<K extends string>(values: Partial<Record<K, number>>, keys: readonly K[], boundsOf: (key: K) => Bounds, roll: (rng: Rng) => number, rng: Rng,
  options: { attempts?: number, locked?: readonly K[] } = {}): { values: Record<K, number>, adjusted: K[] } {
  const result = { ...values } as Record<K, number>
  const adjusted: K[] = []
  for (const key of keys) {
    if (options.locked?.includes(key)) {
      if (result[key] === undefined) throw new Error(`meetBounds: locked key "${key}" has no value`)
      continue
    }
    const { min, max } = boundsOf(key)
    let value = result[key] ?? roll(rng)
    for (let i = 0; value < min && i < (options.attempts ?? 20); i++) value = Math.max(value, roll(rng))
    if (value < min || value > max) adjusted.push(key)
    result[key] = Math.min(max, Math.max(min, value))
  }
  return { values: result, adjusted }
}
