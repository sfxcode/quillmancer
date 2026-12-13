// Hearsay: what people at a place tell. Told texts come from two pools – sources of the story (secrets, quests, …)
// drawn by weight, and local colour drawn evenly – each used at most once and never a text twice; each one may be
// true, half true or false by shares, and is told by someone who hears a lot, rarely the same person twice. The texts
// themselves (sentences, distortions, wording) are the host's: it builds them in `fromSource` and `fromLocal`.
import type { Rng } from './random.ts'
import { pickOne, weightedBy } from './random.ts'

export type Truth = 'true' | 'half' | 'false'

export interface TruthShares {
  // Shares of true and half-true texts; the rest is false (defaults 0.5 / 0.3)
  true?: number
  half?: number
}

// One draw
export function rollTruth(shares: TruthShares, rng: Rng): Truth {
  const t = shares.true ?? 0.5
  const h = shares.half ?? 0.3
  const r = rng()
  return r < t ? 'true' : r < t + h ? 'half' : 'false'
}

export interface HearsayPools<S, L, R> {
  // Sources of the story, by weight, each at most once
  sources: readonly S[]
  weightOf: (source: S) => number
  // Local colour, evenly, each at most once
  local: readonly L[]
  // How often a source is taken while both pools have some (default 0.75); one draw only when both have some
  sourceShare?: number
  // The told text from a source or a local line (undefined: nothing from this source)
  fromSource: (source: S, rng: Rng) => R | undefined
  fromLocal: (line: L, rng: Rng) => R
  textOf: (told: R) => string
  // Texts already told (never again)
  told?: Iterable<string>
  // Called for each text taken (to pick a teller); not for one dropped as a repeat
  onTake?: (told: R, rng: Rng) => void
  // Tries before giving up (default 4 × count)
  attempts?: number
}

// Up to `count` texts from the two pools
export function gatherHearsay<S, L, R>(count: number, pools: HearsayPools<S, L, R>, rng: Rng): R[] {
  const texts = new Set(pools.told ?? [])
  let sources = [...pools.sources]
  let local = [...pools.local]
  const share = pools.sourceShare ?? 0.75
  const result: R[] = []
  for (let i = 0; i < (pools.attempts ?? count * 4) && result.length < count; i++) {
    let told: R | undefined
    if (sources.length && (!local.length || rng() < share)) {
      const s = weightedBy(sources, rng, pools.weightOf)
      sources = sources.filter(x => x !== s)
      told = pools.fromSource(s, rng)
    } else if (local.length) {
      const l = pickOne(local, rng)
      local = local.filter(x => x !== l)
      told = pools.fromLocal(l, rng)
    } else break
    if (told === undefined || texts.has(pools.textOf(told))) continue
    texts.add(pools.textOf(told))
    pools.onTake?.(told, rng)
    result.push(told)
  }
  return result
}

export interface TellerOptions {
  // Chance that nobody in particular tells it (default 0.2); one draw when there are people
  silence?: number
  // Each earlier telling divides the weight by 1 + penalty × times (default 2)
  penalty?: number
}

// Who tells it: by weight (people who hear a lot), each one rarely twice; sometimes nobody. No draw for nobody.
export function pickTeller<T>(people: readonly T[], weightOf: (person: T) => number, timesTold: (person: T) => number, rng: Rng, options: TellerOptions = {}): T | undefined {
  if (!people.length || rng() < (options.silence ?? 0.2)) return undefined
  const weight = (p: T) => weightOf(p) / (1 + (options.penalty ?? 2) * timesTold(p))
  return people.reduce((sum, p) => sum + weight(p), 0) > 0 ? weightedBy(people, rng, weight) : undefined
}
