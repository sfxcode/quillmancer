// A shop's stock for the day: every candidate is rolled against its chance (d100 at or under it), the hits are
// shuffled, a capped class (the rarest goods) keeps at most `cap` pieces, the shop shows up to its target, and a shop
// below its minimum is filled with the likeliest of the rest. Candidates, chances and sizes come from the ruleset.
import type { Rng } from './random.ts'
import { shuffle } from './random.ts'
import { d100 } from './weather.ts'

export interface StockOptions<C> {
  // Chance in percent (1–100) of a candidate to be there today
  chanceOf: (candidate: C) => number
  // How many the shop shows, and at least
  target: number
  minimum: number
  // Places already taken by locked goods
  locked?: number
  // A class of which at most `cap` pieces are shown, and never as filling
  capped?: (candidate: C) => boolean
  cap?: number
}

// The chosen candidates (the same objects), hits first, then the filling
export function rollStock<C>(candidates: readonly C[], options: StockOptions<C>, rng: Rng): C[] {
  const locked = options.locked ?? 0
  const cap = options.cap ?? 1
  let hits = shuffle(candidates.filter(c => d100(rng) <= options.chanceOf(c)), rng)
  if (options.capped) {
    let capped = 0
    hits = hits.filter(c => !options.capped!(c) || ++capped <= cap)
  }
  let chosen = hits.slice(0, Math.max(0, options.target - locked))
  if (chosen.length + locked < options.minimum) {
    const already = new Set(chosen)
    const reserve = candidates.filter(c => !already.has(c) && !options.capped?.(c)).sort((a, b) => options.chanceOf(b) - options.chanceOf(a))
    chosen = [...chosen, ...reserve.slice(0, options.minimum - chosen.length - locked)]
  }
  return chosen
}
