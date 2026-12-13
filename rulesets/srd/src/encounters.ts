// Encounter tables by challenge rating: creatures of the SRD within a few steps of the wanted rating, the nearer the
// likelier (drawWeightedDistinct), laid out as d100 rows in proportion to their weight (rangesByWeight). The weighting
// is our own design; the creatures and ratings are the SRD's.
import { defineGenerator, drawWeightedDistinct, intBetween, rangesByWeight, rowFor } from '@sfxcode/rpg-ai-generators'
import type { GeneratorContext, Rng } from '@sfxcode/rpg-ai-generators'
import type { SrdCreature } from './data.ts'

// The challenge ratings in order
export const CHALLENGE_RATINGS: readonly string[] = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))]

// "1/4", 0.25 or "5" -> the rating as the SRD writes it
export function challengeRating(value: string | number): string {
  const n = typeof value === 'number' ? value : value.includes('/') ? Number(value.split('/')[0]) / Number(value.split('/')[1]) : Number(value)
  const found = CHALLENGE_RATINGS.find(cr => Math.abs(numericRating(cr) - n) < 1e-9)
  if (!found) throw new Error(`Unknown challenge rating "${value}"; known: ${CHALLENGE_RATINGS.join(', ')}.`)
  return found
}

export const numericRating = (cr: string): number => (cr.includes('/') ? Number(cr.split('/')[0]) / Number(cr.split('/')[1]) : Number(cr))

export interface EncounterInput {
  cr: string | number
  // How many rating steps up and down are allowed (default 1)
  spread?: number
  // Rows of the table at most (default 8)
  rows?: number
  // Only creatures of this type ("undead", "beast" …)
  type?: string
}

export interface EncounterRow {
  from: number
  to: number
  id: string
  name: string
  cr: string
  xp: number
}

export interface EncounterTable {
  dice: '1d100'
  rows: EncounterRow[]
}

// A named creature as the ruleset provides it
export type NamedCreature = SrdCreature & { name: string }

export function encounterTable(creatures: readonly NamedCreature[], input: EncounterInput, rng: Rng): EncounterTable {
  const target = CHALLENGE_RATINGS.indexOf(challengeRating(input.cr))
  const spread = input.spread ?? 1
  const candidates = creatures
    .filter(c => !input.type || c.type === input.type)
    .map(c => ({ value: c, weight: spread + 1 - Math.abs(CHALLENGE_RATINGS.indexOf(c.cr) - target) }))
    .filter(c => c.weight > 0)
  if (!candidates.length) throw new Error(`No creature of challenge rating ${input.cr}${input.type ? ` and type "${input.type}"` : ''} (within ${spread} steps).`)
  const drawn = drawWeightedDistinct(candidates, input.rows ?? 8, rng)
  const weights = drawn.map(c => candidates.find(x => x.value === c)!.weight)
  const ranges = rangesByWeight(weights)
  return { dice: '1d100', rows: drawn.map((c, i) => ({ ...ranges[i]!, id: c.id, name: c.name, cr: c.cr, xp: c.xp })) }
}

type Context = GeneratorContext<Record<string, unknown>>
const creaturesOf = (c: Context) => c.use('creatures') as readonly NamedCreature[]

export const encounterTableGenerator = defineGenerator<EncounterInput, EncounterTable>({
  id: 'srd.encounter-table',
  needs: ['creatures'],
  generate: (input, c) => encounterTable(creaturesOf(c), input, c.rng)
})

export interface Encounter {
  roll: number
  creature: EncounterRow
  table: EncounterTable
}

// A table for the rating, then one roll on it
export const encounterGenerator = defineGenerator<EncounterInput, Encounter>({
  id: 'srd.encounter',
  needs: ['creatures'],
  generate: (input, c) => {
    const table = encounterTable(creaturesOf(c), input, c.rng)
    const roll = intBetween(c.rng, 1, 100)
    return { roll, creature: rowFor(table.rows, roll)!, table }
  }
})
