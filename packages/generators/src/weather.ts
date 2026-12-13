// Weather by percentile bands: one d100 per aspect (temperature, precipitation, wind, clouds … as the ruleset names
// them), in the ruleset's order. Yesterday may shift a roll (a modifier) and the aspects rolled so far may correct a
// result (an adjustment), so days follow each other plausibly. Bands, modifiers and adjustments come from the ruleset.
import type { Rng } from './random.ts'

// Value and the highest d100 result that gives it, ascending: [['cold', 30], ['mild', 80], ['warm', 100]]
export type PercentBand<V extends string = string> = ReadonlyArray<readonly [V, number]>

// The value for a d100 result, the result first held to 1–100
export function lookupPercent<V extends string>(band: PercentBand<V>, roll: number): V {
  const r = Math.min(100, Math.max(1, roll))
  return (band.find(([, upTo]) => r <= upTo) ?? band[band.length - 1]!)[0]
}

export function d100(rng: Rng): number {
  return Math.floor(rng() * 100) + 1
}

export interface WeatherContext<W, Z> {
  zone: Z
  yesterday?: W
  // The aspects rolled so far today
  today: Partial<W>
}

export interface WeatherRules<W extends Record<string, string>, Z, S> {
  // Rolled in this order
  aspects: ReadonlyArray<keyof W & string>
  band: (zone: Z, season: S, aspect: keyof W & string) => PercentBand
  modifier?: (aspect: keyof W & string, context: WeatherContext<W, Z>) => number
  adjust?: (aspect: keyof W & string, value: string, context: WeatherContext<W, Z>) => string
}

export function rollWeather<W extends Record<string, string>, Z, S>(zone: Z, season: S, yesterday: W | undefined, rules: WeatherRules<W, Z, S>, rng: Rng): W {
  const today: Partial<W> = {}
  for (const aspect of rules.aspects) {
    const context = { zone, yesterday, today }
    const value = lookupPercent(rules.band(zone, season, aspect), d100(rng) + (rules.modifier?.(aspect, context) ?? 0))
    today[aspect] = (rules.adjust ? rules.adjust(aspect, value, context) : value) as W[keyof W & string]
  }
  return today as W
}
