// Foraging: what a search of some hours finds among the candidates of a place (herbs, mushrooms, anything gathered).
// One draw per hour; a critical success searches twice per hour and doubles the yield; a fumble may bring home a
// poisonous look-alike; the top tier is never found by the hourly draws, only by one extra draw after a great or
// critical success. Which candidates grow where, their weights and chances, and every text come from the ruleset.
import type { Rng } from './random.ts'
import { between, chance, weightedValue } from './random.ts'

export type SearchOutcome = 'fumble' | 'failure' | 'success' | 'great' | 'critical'

export interface ForageCandidate<T> {
  item: T
  // Weight among the candidates of its tier
  weight: number
  // Chance per hourly draw to find it once drawn (0–1); unused for the top tier
  chance: number
  // Only found by the extra draw of a great or critical success
  topTier: boolean
}

export interface ForageFind<T> {
  item: T
  // Portions
  amount: number
  // Fumble: the item the searcher believes it is
  mistakenFor?: T
}

export interface ForageRules<T> {
  // Die size for the portions of one find
  yieldDie: (item: T) => number
  poisonous: (item: T) => boolean
  // Chance of the one top-tier draw by outcome
  topChance: { great: number, critical: number }
  // At most this many hours (default 12)
  maxHours?: number
}

export type ForageResult<T>
  = | { kind: 'nothingHere', hours: number, finds: [] }
    | { kind: 'failure', hours: number, finds: [] }
    | { kind: 'fumbled', hours: number, finds: ForageFind<T>[] }
    | { kind: 'found', hours: number, finds: ForageFind<T>[] }

export function forage<T>(candidates: readonly ForageCandidate<T>[], outcome: SearchOutcome, hoursWanted: number | undefined, rules: ForageRules<T>, rng: Rng): ForageResult<T> {
  const hourly = candidates.filter(c => !c.topTier)
  const top = outcome === 'great' || outcome === 'critical' ? candidates.filter(c => c.topTier) : []
  const hours = Math.min(rules.maxHours ?? 12, Math.max(1, Math.round(Number.isFinite(hoursWanted) ? hoursWanted! : 1)))
  if (!hourly.length && !top.length) return { kind: 'nothingHere', hours, finds: [] }
  if (outcome === 'failure') return { kind: 'failure', hours, finds: [] }

  if (outcome === 'fumble') {
    // half the time a poisonous candidate taken for a harmless one, else nothing
    const poisonous = hourly.filter(c => rules.poisonous(c.item))
    const harmless = hourly.filter(c => !rules.poisonous(c.item))
    if (poisonous.length && harmless.length && chance(0.5, rng)) {
      const real = weightedValue(poisonous.map(c => ({ value: c, weight: c.weight })), rng)
      const believed = weightedValue(harmless.map(c => ({ value: c, weight: c.weight })), rng)
      return { kind: 'fumbled', hours, finds: [{ item: real.item, amount: between(1, rules.yieldDie(real.item), rng), mistakenFor: believed.item }] }
    }
    return { kind: 'fumbled', hours, finds: [] }
  }

  const draws = hourly.length ? hours * (outcome === 'critical' ? 2 : 1) : 0
  const found = new Map<T, ForageFind<T>>()
  if (top.length && chance(rules.topChance[outcome as 'great' | 'critical'], rng)) {
    const c = weightedValue(top.map(x => ({ value: x, weight: x.weight })), rng)
    found.set(c.item, { item: c.item, amount: 1 })
  }
  for (let i = 0; i < draws; i++) {
    const c = weightedValue(hourly.map(x => ({ value: x, weight: x.weight })), rng)
    if (!chance(c.chance, rng)) continue
    const amount = between(1, rules.yieldDie(c.item), rng) * (outcome === 'critical' ? 2 : 1)
    found.set(c.item, { item: c.item, amount: (found.get(c.item)?.amount ?? 0) + amount })
  }
  return { kind: 'found', hours, finds: [...found.values()] }
}
