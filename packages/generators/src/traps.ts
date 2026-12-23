// Traps: a type that fits the spot (by weight), its trigger, values scaled to the input, a warning or a way out
// (always for a deadly trap, else at a share), then a last touch (an old trap that may fail). The trap's own shape,
// its types, triggers, numbers and texts come from the ruleset; this is only the order of the steps and draws.
import { weightedBy } from './random.ts'
import type { Rng, WeightedValue } from './random.ts'

export interface TrapRules<T, I, K, G> {
  // Types that fit the input, with their weights (only positive ones)
  candidates: (input: I) => WeightedValue<K>[]
  create: (type: K) => T
  typeOf: (trap: T) => K | undefined
  triggers: (type: K, input: I) => readonly G[]
  withTrigger: (trap: T, trigger: G) => T
  // Values for the input: depth, attack, poison …; may draw
  scale: (trap: T, input: I, rng: Rng) => T
  deadly: (trap: T) => boolean
  warnings: (trap: T) => readonly string[]
  wayOuts: (trap: T) => readonly string[]
  // The trap with this hint and without the other kind
  withHint: (trap: T, hint: { warning?: string, wayOut?: string }) => T
  // Last step, e.g. a failure chance for old traps; may draw
  finish?: (trap: T, input: I, rng: Rng) => T
  // Share of non-deadly traps with a hint (default 0.5) and of hints that are warnings (default 0.6)
  hintShare?: number
  warningShare?: number
}

// One draw even for an empty list (then undefined): a ruleset without hints or triggers for a type keeps the stream
const choose = <T>(list: readonly T[], rng: Rng): T | undefined => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]

/** One trap type from the weighted candidates. Throws when there are none. */
export function pickTrapType<K>(candidates: readonly WeightedValue<K>[], rng: Rng): K {
  if (!candidates.length) throw new Error('pickTrapType: no trap type to choose from')
  return weightedBy(candidates, c => c.weight, rng).value
}

/**
 * Adds a warning or a way out to the trap: forced (`force`), for a deadly trap, or at the hint share. Otherwise the trap
 * goes through `withHint` with no hint.
 */
export function addTrapHint<T>(trap: T, rules: Pick<TrapRules<T, unknown, unknown, unknown>, 'deadly' | 'warnings' | 'wayOuts' | 'withHint' | 'hintShare' | 'warningShare'>, rng: Rng, force: boolean): T {
  if (force || rules.deadly(trap) || rng() < (rules.hintShare ?? 0.5)) {
    return rng() < (rules.warningShare ?? 0.6)
      ? rules.withHint(trap, { warning: choose(rules.warnings(trap), rng) })
      : rules.withHint(trap, { wayOut: choose(rules.wayOuts(trap), rng) })
  }
  return rules.withHint(trap, {})
}

export function createTrap<T, I, K, G>(input: I, rules: TrapRules<T, I, K, G>, rng: Rng, type?: K): T {
  const k = type ?? pickTrapType(rules.candidates(input), rng)
  let trap = rules.create(k)
  const trigger = choose(rules.triggers(k, input), rng)
  if (trigger !== undefined) trap = rules.withTrigger(trap, trigger)
  trap = rules.scale(trap, input, rng)
  trap = addTrapHint(trap, rules as TrapRules<T, unknown, unknown, unknown>, rng, false)
  return rules.finish ? rules.finish(trap, input, rng) : trap
}

// Several traps, each of another type while the spot has enough types
export function createTraps<T, I, K, G>(input: I, rules: TrapRules<T, I, K, G>, rng: Rng, count: number): T[] {
  const traps: T[] = []
  for (let i = 0; i < count; i++) {
    const free = rules.candidates(input).filter(c => !traps.some(t => rules.typeOf(t) === c.value))
    traps.push(createTrap(input, rules, rng, free.length ? pickTrapType(free, rng) : undefined))
  }
  return traps
}
