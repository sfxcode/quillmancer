// Encounter rules for the generator engine's `encounter.roll`: the SRD's XP budget per
// character by level and difficulty (SRD 5.2.1, "Combat Encounters", p. 201) and its creatures with their XP values.
// The SRD gives no habitat for a creature, so the place is ignored; `tags` filter by what the data has: the creature's
// type, its size and its own tags (goblinoid, devil, dinosaur …). Which creature leads, how the budget is split and
// which creatures are solos is our own design.
import type { EncounterDanger, EncounterInput, EncounterRules } from '@sfxcode/quillmancer-generators'
import type { NamedCreature } from './encounters.ts'

// XP budget per character: low, moderate, high, for levels 1 to 20 (SRD 5.2.1, p. 201)
export const XP_BUDGET: readonly (readonly [number, number, number])[] = [
  [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100],
  [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100],
  [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800],
  [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000]
]

const DANGER_COLUMN: Record<EncounterDanger, 0 | 1 | 2> = { low: 0, moderate: 1, high: 2 }

// The XP budget of one character; a level outside 1 to 20 counts as the nearest one, a non-finite one as 1
export function xpBudgetPerCharacter(level: number, danger: EncounterDanger): number {
  const clamped = Number.isFinite(level) ? Math.min(20, Math.max(1, Math.round(level))) : 1
  const row = XP_BUDGET[clamped - 1]!
  return row[DANGER_COLUMN[danger]]
}

export const srdEncounterBudget = (input: EncounterInput): number => xpBudgetPerCharacter(input.level, input.danger) * Math.max(1, Math.round(input.partySize))

// Creatures cheaper than this share of the budget are no candidates (a level 20 party does not meet rats)
const MIN_SHARE = 1 / 30
// The most of one kind in an encounter
const MAX_GROUP = 20

// What a tag can match: the type, the sizes and the creature's own tags
const tagsOf = (c: NamedCreature): string[] => [c.type, ...c.size, ...(c.tags ?? [])]

// Huge creatures and swarms come alone
const isSolo = (c: NamedCreature): boolean => c.size.includes('huge') || c.size.includes('gargantuan') || c.swarmOf !== undefined

export function srdEncounterRules(creatures: readonly NamedCreature[], hooks: readonly string[] = []): EncounterRules<NamedCreature> {
  return {
    candidates: (input) => {
      const budget = srdEncounterBudget(input)
      const wanted = (input.tags ?? []).map(t => t.toLowerCase())
      return creatures.filter((c) => {
        if (c.xp < 10 || c.xp > budget * 1.15 || c.xp < budget * MIN_SHARE) return false
        const own = tagsOf(c)
        return wanted.every(t => own.includes(t))
      })
    },
    // The nearer a creature's XP is to half the budget, the likelier it leads
    weight: (c, input) => 1 / (1 + Math.abs(Math.log2(c.xp / (srdEncounterBudget(input) / 2)))),
    cost: c => c.xp,
    budget: srdEncounterBudget,
    // A share of the room of 35 to 70 %, as many as that buys
    count: (c, _input, rng, room) => {
      const share = 0.35 + 0.35 * rng()
      return Math.min(MAX_GROUP, Math.max(1, Math.round(share * (room ?? c.xp) / c.xp)))
    },
    role: c => (isSolo(c) ? 'solo' : undefined),
    describe: c => ({ id: c.id, name: c.name }),
    reasons: (c, input) => (input.tags ?? []).filter(t => tagsOf(c).includes(t.toLowerCase())).map(t => `tag:${t.toLowerCase()}`),
    hooks
  }
}
