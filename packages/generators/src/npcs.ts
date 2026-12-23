// Non-player characters from a ruleset's tables: a role, a name that fits it, a few distinct traits that do not
// contradict each other, a want, sometimes a secret, an opaque reference to a stat block and a hook. The pipeline and
// the order of its draws are fixed (part of the seed contract); what the roles, traits and wants are comes from the
// ruleset. Entries carry an id and the text a person reads, so the ruleset may word them per language.
import { pickHook, retryWhile } from './composition.ts'
import { defineGenerator } from './generator.ts'
import type { Gender, NameRules, PersonName, SocialRank } from './names.ts'
import { personName } from './names.ts'
import type { Rng } from './random.ts'
import { weightedBy } from './random.ts'

export interface NpcInput {
  // For the name style
  people?: string
  home?: string
  rank?: SocialRank
  gender?: Gender
  // Fixes the role (an entry id of the ruleset's roles)
  role?: string
  // The kind of spot or settlement, in the ruleset's words
  place?: string
  // For a stat block
  level?: number
  // How many traits (default 2, from 1 to 3)
  traitCount?: number
  // Entries must carry all of these tags; when none does, the filter is dropped (reason `tags-ignored`)
  tags?: readonly string[]
}

export interface NpcEntry {
  id: string
  text: string
  // Default 1
  weight?: number
  tags?: readonly string[]
  // Ids or tags this entry cannot go with ("generous" excludes "miserly")
  excludes?: readonly string[]
}

export interface NpcRole extends NpcEntry {
  rank?: SocialRank
  // For epithets in the name rules
  archetype?: string
}

// Capability `npc.rules`
export interface NpcRules {
  // The roles that fit the place and the tags
  roles: (input: NpcInput) => readonly NpcRole[]
  traits: (role: NpcRole, input: NpcInput) => readonly NpcEntry[]
  // At least one for every role
  wants: (role: NpcRole, input: NpcInput) => readonly NpcEntry[]
  secrets?: (role: NpcRole, input: NpcInput) => readonly NpcEntry[]
  // Default 0.4
  secretChance?: number
  // An opaque reference ('creature id', a type name); may draw
  statBlock?: (role: NpcRole, input: NpcInput, rng: Rng) => string | undefined
  hooks?: readonly string[]
}

export interface NpcRef { id: string, text: string }

export interface Npc {
  id: string
  name: string
  gender: Gender
  style: string
  role: NpcRef
  traits: NpcRef[]
  want: NpcRef
  secret?: NpcRef
  hook?: string
  statBlock?: string
  // Why it came out this way: `role-fixed`, `role-unknown`, `tags-ignored`, `traits-short`
  reasons: string[]
}

export interface NpcOptions {
  // The id of the result
  id: string
  // A name that is in this set is drawn again (at most 8 times)
  takenNames?: ReadonlySet<string>
  // Scales a role's weight (a group spreads its roles)
  roleWeight?: (role: NpcRole) => number
}

export type NpcPart = 'name' | 'role' | 'traits' | 'want' | 'secret' | 'hook' | 'statBlock'

const DEFAULT_TRAITS = 2
const MAX_TRAITS = 3
const TRAIT_ATTEMPTS = 20
const NAME_ATTEMPTS = 8
const SECRET_CHANCE = 0.4

const ref = (e: NpcEntry): NpcRef => ({ id: e.id, text: e.text })
const weightOf = (e: NpcEntry): number => Math.max(0, e.weight ?? 1)

/** True when two NPC entries cannot go together: one excludes the id or a tag of the other. */
export function npcConflict(a: NpcEntry, b: NpcEntry): boolean {
  const hits = (x: NpcEntry, y: NpcEntry): boolean => x.excludes?.some(t => t === y.id || y.tags?.includes(t) === true) ?? false
  return hits(a, b) || hits(b, a)
}

// Plain fields, no parameter properties: the package must also load in Node's type stripping
class Context {
  readonly input: NpcInput
  readonly rules: NpcRules
  readonly names: NameRules
  readonly rng: Rng
  readonly reasons: string[] = []
  constructor(input: NpcInput, rules: NpcRules, names: NameRules, rng: Rng) {
    this.input = input
    this.rules = rules
    this.names = names
    this.rng = rng
  }

  note(code: string): void {
    if (!this.reasons.includes(code)) this.reasons.push(code)
  }

  // Entries that carry every tag of the input; all of them when none does
  filtered<T extends NpcEntry>(list: readonly T[]): T[] {
    const need = this.input.tags ?? []
    if (!need.length) return [...list]
    const kept = list.filter(e => need.every(t => e.tags?.includes(t)))
    if (kept.length) return kept
    this.note('tags-ignored')
    return [...list]
  }

  roleList(): NpcRole[] {
    const roles = this.rules.roles(this.input)
    if (!roles.length) throw new Error('npc.rules: roles() gave no role')
    return this.filtered(roles)
  }

  // One draw, also when the role is fixed
  role(scale: ((role: NpcRole) => number) | undefined): NpcRole {
    const list = this.roleList()
    const drawn = weightedBy(list, e => weightOf(e) * (scale?.(e) ?? 1), this.rng)
    const wanted = this.input.role
    if (wanted === undefined) return drawn
    const fixed = this.rules.roles(this.input).find(e => e.id === wanted)
    this.note(fixed ? 'role-fixed' : 'role-unknown')
    return fixed ?? drawn
  }

  name(role: NpcRole, gender: Gender, taken: ReadonlySet<string> | undefined): PersonName {
    const make = (): PersonName => personName({ people: this.input.people, home: this.input.home, archetype: role.archetype, rank: this.input.rank ?? role.rank, gender }, this.names, this.rng)
    return taken ? retryWhile(make(), n => taken.has(n.name), make, NAME_ATTEMPTS) : make()
  }

  // Distinct entries by weight; one that contradicts a taken one is set aside, fewer traits rather than a contradiction
  traits(role: NpcRole, count: number): NpcEntry[] {
    const pool = this.rules.traits(role, this.input).filter(e => weightOf(e) > 0)
    const taken: NpcEntry[] = []
    const rejected = new Set<NpcEntry>()
    for (let slot = 0; slot < count; slot++) {
      let found: NpcEntry | undefined
      for (let attempt = 0; attempt < TRAIT_ATTEMPTS && !found; attempt++) {
        const rest = pool.filter(e => !taken.includes(e) && !rejected.has(e))
        if (!rest.length) break
        const entry = weightedBy(rest, weightOf, this.rng)
        if (taken.some(t => npcConflict(t, entry))) rejected.add(entry)
        else found = entry
      }
      if (!found) break
      taken.push(found)
    }
    if (taken.length < count) this.note('traits-short')
    return taken
  }

  want(role: NpcRole, not?: string): NpcEntry {
    const all = this.filtered(this.rules.wants(role, this.input))
    const list = all.filter(e => e.id !== not && weightOf(e) > 0)
    const use = list.length ? list : all.filter(e => weightOf(e) > 0)
    if (!use.length) throw new Error(`npc.rules: wants() gave nothing for ${role.id}`)
    return weightedBy(use, weightOf, this.rng)
  }

  secretFor(role: NpcRole): NpcEntry | undefined {
    const list = (this.rules.secrets?.(role, this.input) ?? []).filter(e => weightOf(e) > 0)
    return list.length ? weightedBy(list, weightOf, this.rng) : undefined
  }

  // One draw also without hooks: a ruleset without hooks keeps the stream of the others
  hook(): string | undefined {
    return pickHook(this.rules.hooks, this.rng)
  }

  traitCount(): number {
    const wanted = Math.floor(this.input.traitCount ?? DEFAULT_TRAITS)
    return Math.max(1, Math.min(MAX_TRAITS, Number.isFinite(wanted) ? wanted : DEFAULT_TRAITS))
  }
}

export function rollNpc(input: NpcInput, rules: NpcRules, names: NameRules, rng: Rng, options: NpcOptions): Npc {
  const x = new Context(input, rules, names, rng)
  const gender: Gender = input.gender ?? (rng() < 0.5 ? 'm' : 'f')
  const role = x.role(options.roleWeight)
  const person = x.name(role, gender, options.takenNames)
  const traits = x.traits(role, x.traitCount())
  const want = x.want(role)
  // The chance is drawn every time, so a ruleset without secrets keeps the stream of the others
  const hit = rng() < (rules.secretChance ?? SECRET_CHANCE)
  const secret = hit ? x.secretFor(role) : undefined
  const statBlock = rules.statBlock?.(role, input, rng)
  const hook = x.hook()
  const npc: Npc = { id: options.id, name: person.name, gender: person.gender, style: person.style, role: ref(role), traits: traits.map(ref), want: ref(want), reasons: x.reasons }
  if (secret) npc.secret = ref(secret)
  if (statBlock !== undefined) npc.statBlock = statBlock
  if (hook !== undefined) npc.hook = hook
  return npc
}

// A group: names are distinct and a role that was used weighs 1 / (1 + times used)
export function rollNpcs(input: NpcInput, rules: NpcRules, names: NameRules, rng: Rng, count: number, nextId: () => string): Npc[] {
  const usedRoles = new Map<string, number>()
  const usedNames = new Set<string>()
  const group: Npc[] = []
  for (let i = 0; i < count; i++) {
    const npc = rollNpc(input, rules, names, rng, { id: nextId(), takenNames: usedNames, roleWeight: r => 1 / (1 + (usedRoles.get(r.id) ?? 0)) })
    usedNames.add(npc.name)
    usedRoles.set(npc.role.id, (usedRoles.get(npc.role.id) ?? 0) + 1)
    group.push(npc)
  }
  return group
}

// One part rolled again, the rest kept. The input and rules must be the ones the NPC came from; a role that is not
// among the roles any more leaves the NPC as it is. A new role redraws the want and the stat block (they belong to the
// role) and keeps name, traits and secret.
export function rerollNpcPart(npc: Npc, part: NpcPart, input: NpcInput, rules: NpcRules, names: NameRules, rng: Rng): Npc {
  const x = new Context(input, rules, names, rng)
  const current = rules.roles(input).find(e => e.id === npc.role.id)
  if (!current) return npc
  const next: Npc = { ...npc, traits: [...npc.traits], reasons: [...npc.reasons] }
  if (part === 'name') {
    const person = x.name(current, npc.gender, undefined)
    next.name = person.name
    next.style = person.style
  } else if (part === 'role') {
    const others = x.roleList().filter(e => e.id !== current.id)
    if (!others.length) return npc
    const role = weightedBy(others, weightOf, rng)
    // The person stays the same where the new role allows it: traits and a secret stay when the role offers them too,
    // else they are drawn again from what the new role offers (a ruleset may tie them to the role)
    next.role = ref(role)
    const offered = (list: readonly NpcEntry[]) => new Set(list.map(e => e.id))
    const traitPool = offered(rules.traits(role, input))
    if (!npc.traits.every(t => traitPool.has(t.id))) next.traits = x.traits(role, Math.max(1, npc.traits.length)).map(ref)
    next.want = ref(x.want(role))
    if (npc.secret && !offered(rules.secrets?.(role, input) ?? []).has(npc.secret.id)) {
      const secret = x.secretFor(role)
      if (secret) next.secret = ref(secret)
      else delete next.secret
    }
    const statBlock = rules.statBlock?.(role, input, rng)
    if (statBlock === undefined) delete next.statBlock
    else next.statBlock = statBlock
  } else if (part === 'traits') {
    next.traits = x.traits(current, Math.max(1, npc.traits.length)).map(ref)
  } else if (part === 'want') {
    next.want = ref(x.want(current, npc.want.id))
  } else if (part === 'secret') {
    const secret = x.secretFor(current)
    if (!secret) return npc
    next.secret = ref(secret)
  } else if (part === 'hook') {
    const hook = x.hook()
    if (hook === undefined) delete next.hook
    else next.hook = hook
  } else {
    const statBlock = rules.statBlock?.(current, input, rng)
    if (statBlock === undefined) delete next.statBlock
    else next.statBlock = statBlock
  }
  for (const code of x.reasons) if (!next.reasons.includes(code)) next.reasons.push(code)
  return next
}

// The generator over a ruleset that provides `npc.rules` and `names`
export const npcGenerator = defineGenerator<NpcInput, Npc>({
  id: 'npc.roll',
  needs: ['npc.rules', 'names'],
  generate: (input, context) => rollNpc(input, context.use('npc.rules') as NpcRules, context.use('names') as NameRules, context.rng, { id: context.ids() })
})
