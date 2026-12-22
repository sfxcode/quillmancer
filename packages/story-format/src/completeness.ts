import type { StoryIdea } from './idea'
import type { WorkshopRuleset } from './workshop'
import { workshopBlockOffered, workshopBlocks } from './workshop'

/**
 * How complete an idea is, in four steps. Pure; the numbers are the thresholds below.
 *  minimum: title, premise and every `minimum` block are filled
 *  medium:  minimum, and at least 3 of 4 `medium` blocks
 *  optimum: medium, and at least half of the extra blocks (the ones without a tier)
 * A tier without any block is skipped (see below).
 */
export type CompletenessLevel = 'none' | 'minimum' | 'medium' | 'optimum'

/** The completeness levels of an idea, from the lowest to the highest. */
export const COMPLETENESS_LEVELS: readonly CompletenessLevel[] = ['none', 'minimum', 'medium', 'optimum']
/** Share of the wanted blocks an idea needs to reach the medium level. */
export const MEDIUM_SHARE = 0.75
/** Share of the wanted blocks an idea needs to reach the optimum level. */
export const OPTIMUM_SHARE = 0.5

/** One level of completeness with the blocks it asks for. */
export interface CompletenessTier {
  // Blocks (or `title`, `premise`) of the tier, how many are filled, how many are needed for the step
  keys: string[]
  filled: number
  needed: number
  missing: string[]
}

/** How complete an idea is: its level and the blocks still missing. */
export interface IdeaCompleteness {
  level: CompletenessLevel
  tiers: { minimum: CompletenessTier, medium: CompletenessTier, optimum: CompletenessTier }
  // The step after the reached one and what still has to be filled for it (keys); none at the top
  next?: { level: Exclude<CompletenessLevel, 'none'>, missing: string[] }
}

const tier = (keys: string[], filledKeys: Set<string>, share: number): CompletenessTier => {
  const filled = keys.filter(k => filledKeys.has(k))
  return { keys, filled: filled.length, needed: Math.ceil(keys.length * share), missing: keys.filter(k => !filledKeys.has(k)) }
}

/** Rates how complete an idea is for the workshop, from its filled blocks. */
export function workshopCompleteness(idea: StoryIdea, rulesets: readonly WorkshopRuleset[]): IdeaCompleteness {
  const offered = workshopBlocks(rulesets).filter(b => workshopBlockOffered(b, idea, rulesets))
  const filledKeys = new Set(idea.blocks.filter(b => b.text.trim()).map(b => b.key))
  if (idea.title.trim()) filledKeys.add('title')
  if (idea.premise.trim()) filledKeys.add('premise')
  const keysOf = (t: 'minimum' | 'medium' | undefined) => offered.filter(b => b.tier === t).map(b => b.key)
  const minimum = tier(['title', 'premise', ...keysOf('minimum')], filledKeys, 1)
  const medium = tier(keysOf('medium'), filledKeys, MEDIUM_SHARE)
  const optimum = tier(keysOf(undefined), filledKeys, OPTIMUM_SHARE)
  // A tier without blocks is skipped: it neither names a step nor holds the idea back. Once every tier that exists is
  // reached, the idea is at the optimum.
  const order = [['minimum', minimum], ['medium', medium], ['optimum', optimum]] as const
  let level: CompletenessLevel = 'none'
  let open: (typeof order)[number] | undefined
  for (const entry of order) {
    if (!entry[1].keys.length) continue
    if (entry[1].filled < entry[1].needed) {
      open = entry
      break
    }
    level = entry[0]
  }
  if (!open) level = 'optimum'
  return {
    level,
    tiers: { minimum, medium, optimum },
    ...(open ? { next: { level: open[0], missing: open[1].missing } } : {})
  }
}
