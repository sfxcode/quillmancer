// Encounters: who the party meets at a place. The ruleset says what a candidate is, what it weighs, what it costs and
// how many come (a budget of experience points, a group dice, or both); this is only the order of the steps and draws:
// a lead creature by weight, its count, followers for what is left of a budget, an optional hook. Rerolls change one
// part and keep the rest. Results are plain data.
import { defineGenerator } from './generator.ts'
import { drawToBudget, pickHook } from './composition.ts'
import type { Rng } from './random.ts'
import { weightedBy } from './random.ts'

export type EncounterDanger = 'low' | 'moderate' | 'high'

export interface EncounterInput {
  // The party's level (the ruleset's own: a level, a grade)
  level: number
  danger: EncounterDanger
  partySize: number
  // A terrain or kind of spot, in the ruleset's own words
  place?: string
  // Optional filters ('undead', 'aquatic' …), read by the ruleset
  tags?: readonly string[]
}

export type EncounterRole = 'leader' | 'follower' | 'solo'

export interface EncounterRules<C> {
  // Fitting candidates; the ruleset widens its window when too few fit
  candidates: (input: EncounterInput) => readonly C[]
  weight: (c: C, input: EncounterInput) => number
  // The budget unit of a creature (experience points …) and the budget of an encounter; both or neither
  cost?: (c: C) => number
  budget?: (input: EncounterInput) => number
  // How many come. `room` is what is left of the budget (undefined without one); the result is clamped to at least 1
  // and, with a budget, to what fits
  count: (c: C, input: EncounterInput, rng: Rng, room?: number) => number
  // A leader brings followers only; a solo comes alone and never follows; without a role function everything may follow
  role?: (c: C) => EncounterRole | undefined
  describe: (c: C) => { id: string, name: string }
  // Codes for hints and prompts, e.g. 'native', 'level-window'
  reasons?: (c: C, input: EncounterInput) => readonly string[]
  hooks?: readonly string[]
}

export interface EncounterCreature {
  id: string
  name: string
  count: number
  // Cost of one creature, when the rules have costs
  cost?: number
}

export interface Encounter {
  id: string
  creatures: EncounterCreature[]
  budget?: number
  spent?: number
  reasons: string[]
  hook?: string
}

export interface EncounterOptions {
  // The id of the result; default `nextId()` of the run
  id?: string
  // How far a budget may be missed or exceeded, as a fraction (default 0.15)
  tolerance?: number
  // Most kinds of creatures in one encounter (default 4)
  maxKinds?: number
}

export type EncounterPart = 'creature' | 'count' | 'hook'

const TOLERANCE = 0.15
const MAX_KINDS = 4

const clamp = (n: number, min: number, max: number): number => Math.max(min, Math.min(max, n))

interface Chosen<C> { c: C, n: number }

// Plain fields, no parameter properties: the package must also load in Node's type stripping
class Context<C> {
  readonly input: EncounterInput
  readonly rules: EncounterRules<C>
  readonly rng: Rng
  readonly tolerance: number
  readonly maxKinds: number
  readonly cost: ((c: C) => number) | undefined
  readonly budget: number | undefined
  constructor(input: EncounterInput, rules: EncounterRules<C>, rng: Rng, tolerance: number, maxKinds: number) {
    this.input = input
    this.rules = rules
    this.rng = rng
    this.tolerance = tolerance
    this.maxKinds = maxKinds
    this.budget = rules.cost && rules.budget ? rules.budget(input) : undefined
    this.cost = this.budget === undefined ? undefined : rules.cost
  }

  weightOf = (c: C): number => Math.max(0, this.rules.weight(c, this.input))
  idOf = (c: C): string => this.rules.describe(c).id

  // How many of c fit into `room`: the ruleset's count, at least one, at most what fits (a lone creature may go over)
  countFor(c: C, room: number | undefined): number {
    const wanted = Math.max(1, Math.floor(this.rules.count(c, this.input, this.rng, room)))
    if (room === undefined || !this.cost) return wanted
    const fits = Math.floor(room * (1 + this.tolerance) / Math.max(1, this.cost(c)))
    return clamp(wanted, 1, Math.max(1, fits))
  }

  value = (p: Chosen<C>): number => (this.cost ? this.cost(p.c) * p.n : 0)

  // Candidates that may be taken with `room` left: affordable, weighted above zero
  affordable(list: readonly C[], room: number | undefined): C[] {
    return list.filter(c => this.weightOf(c) > 0 && (room === undefined || !this.cost || this.cost(c) <= room * (1 + this.tolerance)))
  }

  // The kinds that may follow a lead
  followersOf(lead: C, all: readonly C[]): C[] {
    const role = this.rules.role
    const leadRole = role?.(lead)
    if (leadRole === 'solo') return []
    const others = all.filter(c => this.idOf(c) !== this.idOf(lead))
    if (leadRole === 'leader' && role) return others.filter(c => role(c) === 'follower')
    // A solo comes alone, so it does not follow either
    return role ? others.filter(c => role(c) !== 'solo') : others
  }

  // Followers for what is left: one kind per draw, none twice, until the budget is nearly spent
  follow(lead: Chosen<C>, pool: readonly C[], taken: Set<string>): Chosen<C>[] {
    if (this.budget === undefined || !this.cost) {
      // No budget: only a leader brings followers, one kind
      if (this.rules.role?.(lead.c) !== 'leader') return []
      const kinds = pool.filter(c => !taken.has(this.idOf(c)) && this.weightOf(c) > 0)
      if (!kinds.length) return []
      const c = weightedBy(kinds, this.weightOf, this.rng)
      return [{ c, n: this.countFor(c, undefined) }]
    }
    let left = this.budget - this.value(lead)
    const sources = [{
      weight: 1,
      draw: (): Chosen<C> | undefined => {
        const kinds = this.affordable(pool, left).filter(c => !taken.has(this.idOf(c)))
        if (!kinds.length) return undefined
        const c = weightedBy(kinds, this.weightOf, this.rng)
        return { c, n: this.countFor(c, left) }
      }
    }]
    return drawToBudget(sources, {
      budget: Math.max(0, left),
      tolerance: this.tolerance,
      maxItems: this.maxKinds - 1,
      valueOf: this.value,
      accept: p => !taken.has(this.idOf(p.c)),
      onTake: (p) => {
        taken.add(this.idOf(p.c))
        left -= this.value(p)
      }
    }, this.rng)
  }

  creature(p: Chosen<C>): EncounterCreature {
    const { id, name } = this.rules.describe(p.c)
    return this.cost ? { id, name, count: p.n, cost: this.cost(p.c) } : { id, name, count: p.n }
  }

  reasonsOf(picks: readonly Chosen<C>[]): string[] {
    const codes: string[] = []
    for (const p of picks) for (const code of this.rules.reasons?.(p.c, this.input) ?? []) if (!codes.includes(code)) codes.push(code)
    return codes
  }

  // One draw even without hooks: a ruleset without hooks keeps the stream of the others
  hook(): string | undefined {
    return pickHook(this.rules.hooks, this.rng)
  }

  build(id: string, picks: readonly Chosen<C>[], hook: string | undefined, extra: string[] = []): Encounter {
    const encounter: Encounter = { id, creatures: picks.map(p => this.creature(p)), reasons: [...extra, ...this.reasonsOf(picks)] }
    if (this.budget !== undefined) {
      encounter.budget = this.budget
      encounter.spent = picks.reduce((sum, p) => sum + this.value(p), 0)
    }
    if (hook !== undefined) encounter.hook = hook
    return encounter
  }
}

const setup = <C>(input: EncounterInput, rules: EncounterRules<C>, rng: Rng, options: EncounterOptions): Context<C> =>
  new Context(input, rules, rng, options.tolerance ?? TOLERANCE, options.maxKinds ?? MAX_KINDS)

export function rollEncounter<C>(input: EncounterInput, rules: EncounterRules<C>, rng: Rng, options: EncounterOptions & { id: string }): Encounter {
  const x = setup(input, rules, rng, options)
  const all = rules.candidates(input)
  const pool = x.affordable(all, x.budget)
  if (!pool.length) {
    const hook = x.hook()
    return x.build(options.id, [], hook, [all.length ? 'over-budget' : 'none-fit'])
  }
  const lead = weightedBy(pool, x.weightOf, rng)
  const first: Chosen<C> = { c: lead, n: x.countFor(lead, x.budget) }
  const taken = new Set([x.idOf(lead)])
  const followers = x.follow(first, x.followersOf(lead, all), taken)
  return x.build(options.id, [first, ...followers], x.hook())
}

// One part rolled again, the rest kept. The input and rules must be the ones the encounter came from: a creature that
// is not among the candidates any more leaves the encounter as it is.
export function rerollEncounterPart<C>(encounter: Encounter, part: EncounterPart, input: EncounterInput, rules: EncounterRules<C>, rng: Rng, options: EncounterOptions = {}): Encounter {
  const x = setup(input, rules, rng, options)
  const all = rules.candidates(input)
  const byId = (id: string): C | undefined => all.find(c => x.idOf(c) === id)
  const picks: Chosen<C>[] = []
  for (const k of encounter.creatures) {
    const c = byId(k.id)
    if (!c) return encounter
    picks.push({ c, n: k.count })
  }
  const lead = picks[0]
  if (!lead) return encounter
  const rest = picks.slice(1)
  const room = x.budget === undefined ? undefined : x.budget - rest.reduce((sum, p) => sum + x.value(p), 0)
  if (part === 'hook') return x.build(encounter.id, picks, x.hook())
  if (part === 'count') return x.build(encounter.id, [{ c: lead.c, n: x.countFor(lead.c, room) }, ...rest], encounter.hook)
  const taken = new Set(picks.map(p => x.idOf(p.c)))
  const options2 = x.affordable(all, room).filter(c => !taken.has(x.idOf(c)))
  if (!options2.length) return encounter
  const c = weightedBy(options2, x.weightOf, rng)
  // The followers were chosen for the old lead: they stay when the new lead takes them too, else they are drawn again
  const allowed = new Set(x.followersOf(c, all).map(x.idOf))
  if (rest.every(p => allowed.has(x.idOf(p.c)))) return x.build(encounter.id, [{ c, n: x.countFor(c, room) }, ...rest], encounter.hook)
  const lead2: Chosen<C> = { c, n: x.countFor(c, x.budget) }
  return x.build(encounter.id, [lead2, ...x.follow(lead2, x.followersOf(c, all), new Set([x.idOf(c)]))], encounter.hook)
}

// The generator over a ruleset that provides `encounter.rules`
export const encounterGenerator = defineGenerator<EncounterInput, Encounter>({
  id: 'encounter.roll',
  needs: ['encounter.rules'],
  generate: (input, context) => rollEncounter(input, context.use('encounter.rules') as EncounterRules<unknown>, context.rng, { id: context.ids() })
})
