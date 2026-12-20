// NPC rules for the generator engine's `npc.roll`. The SRD has no roles, traits, wants
// or secrets, so these tables are our own design: language-neutral ids here, the words in locales/en.ts and de.ts. The
// stat block comes from the SRD's NPC creatures (commoner, guard, bandit, noble, scout, priest, mage …): of the ones a
// role lists, the strongest whose XP is not above 1.5 times what one character of the level gets as a moderate share
// (the weakest when none is): a scholar stays a commoner until the party could meet a mage.
import type { NpcEntry, NpcInput, NpcRole, NpcRules, SocialRank } from '@sfxcode/quillmancer-generators'
import { xpBudgetPerCharacter } from './encounterRules.ts'

interface RoleDef {
  id: string
  rank: SocialRank
  archetype?: string
  tags: readonly string[]
  // Where this role is found; a place that no role lists leaves every role
  places: readonly string[]
  // SRD creature ids, weakest to strongest
  stats: readonly string[]
}

export const NPC_ROLES = [
  { id: 'innkeeper', rank: 'middle', tags: ['trade'], places: ['village', 'town', 'city', 'road', 'harbour'], stats: ['commoner', 'warrior-veteran'] },
  { id: 'smith', rank: 'middle', tags: ['trade'], places: ['village', 'town', 'city'], stats: ['commoner', 'warrior-veteran'] },
  { id: 'merchant', rank: 'middle', tags: ['trade'], places: ['town', 'city', 'road', 'harbour'], stats: ['commoner', 'spy'] },
  { id: 'farmer', rank: 'common', tags: [], places: ['hamlet', 'village', 'road'], stats: ['commoner'] },
  { id: 'guard', rank: 'common', archetype: 'warrior', tags: ['arms', 'rule'], places: ['village', 'town', 'city', 'road', 'ruins'], stats: ['guard', 'guard-captain'] },
  { id: 'bandit', rank: 'common', archetype: 'warrior', tags: ['arms', 'crime'], places: ['road', 'wilds', 'ruins'], stats: ['bandit', 'tough', 'bandit-captain', 'assassin'] },
  { id: 'hunter', rank: 'common', tags: ['lore'], places: ['hamlet', 'village', 'wilds', 'road'], stats: ['scout'] },
  { id: 'priest', rank: 'middle', tags: ['faith'], places: ['hamlet', 'village', 'town', 'city'], stats: ['priest-acolyte', 'priest'] },
  { id: 'cultist', rank: 'common', tags: ['faith', 'crime'], places: ['ruins', 'wilds', 'city'], stats: ['cultist', 'cultist-fanatic'] },
  { id: 'noble', rank: 'noble', tags: ['rule'], places: ['village', 'town', 'city'], stats: ['noble', 'knight'] },
  { id: 'scholar', rank: 'middle', tags: ['lore'], places: ['town', 'city', 'ruins'], stats: ['commoner', 'mage', 'archmage'] },
  { id: 'spy', rank: 'middle', tags: ['crime'], places: ['town', 'city', 'harbour'], stats: ['spy', 'assassin'] },
  { id: 'sailor', rank: 'common', tags: ['trade'], places: ['harbour', 'town'], stats: ['pirate', 'pirate-captain'] },
  { id: 'herbalist', rank: 'common', tags: ['lore'], places: ['hamlet', 'village', 'wilds'], stats: ['commoner', 'druid'] }
] as const satisfies readonly RoleDef[]

// Traits come in opposed pairs; a pair never meets in one NPC
export const NPC_TRAITS = [
  { id: 'generous', excludes: ['miserly'] }, { id: 'miserly', excludes: ['generous'] },
  { id: 'bold', excludes: ['timid'] }, { id: 'timid', excludes: ['bold'] },
  { id: 'honest', excludes: ['deceitful'] }, { id: 'deceitful', excludes: ['honest'] },
  { id: 'calm', excludes: ['hot-tempered'] }, { id: 'hot-tempered', excludes: ['calm'] },
  { id: 'curious', excludes: ['incurious'] }, { id: 'incurious', excludes: ['curious'] },
  { id: 'pious', excludes: ['irreverent'] }, { id: 'irreverent', excludes: ['pious'] }
] as const

// `forTags`: the wants that suit roles with one of these tags; without, every role
export const NPC_WANTS = [
  { id: 'pay-debt', forTags: ['trade', 'rule', 'crime'] },
  { id: 'bigger-shop', forTags: ['trade'] },
  { id: 'find-heir', forTags: ['trade', 'lore', 'rule'] },
  { id: 'keep-peace', forTags: ['arms', 'rule', 'faith'] },
  { id: 'earn-name', forTags: ['arms', 'crime'] },
  { id: 'rare-plant', forTags: ['lore'] },
  { id: 'revenge', forTags: ['arms', 'crime', 'faith'] },
  { id: 'forbidden-knowledge', forTags: ['lore', 'faith', 'crime'] },
  { id: 'climb-higher', forTags: ['rule', 'trade', 'crime'] },
  { id: 'atone', forTags: ['faith', 'arms', 'crime'] },
  { id: 'protect-family' },
  { id: 'see-the-sea' }
] as const

export const NPC_SECRETS = ['owes-someone', 'saw-something', 'false-name', 'hides-someone', 'serves-another', 'stole-something'] as const

export type NpcRoleKey = typeof NPC_ROLES[number]['id']
export type NpcTraitKey = typeof NPC_TRAITS[number]['id']
export type NpcWantKey = typeof NPC_WANTS[number]['id']
export type NpcSecretKey = typeof NPC_SECRETS[number]

// The words of the NPC entries in one language
export interface SrdNpcWords {
  roles: Record<NpcRoleKey, string>
  traits: Record<NpcTraitKey, string>
  wants: Record<NpcWantKey, string>
  secrets: Record<NpcSecretKey, string>
  hooks: readonly string[]
}

// The prefix of a stat block reference: `creature:<SRD id>`
export const NPC_STAT_PREFIX = 'creature:'

// Of the creatures a role lists (weakest to strongest), the strongest that does not exceed the share at `level`
const STAT_LIMIT = 1.5

export function npcStatBlockId(stats: readonly string[], xpOf: (id: string) => number | undefined, level: number): string | undefined {
  const limit = xpBudgetPerCharacter(level, 'moderate') * STAT_LIMIT
  const known = stats.filter(id => (xpOf(id) ?? 0) > 0)
  const fitting = known.filter(id => xpOf(id)! <= limit)
  return fitting.length ? fitting[fitting.length - 1] : known[0]
}

export function srdNpcRules(creatures: readonly { id: string, xp: number }[], words: SrdNpcWords): NpcRules {
  const xp = new Map(creatures.map(c => [c.id, c.xp]))
  const defs: readonly RoleDef[] = NPC_ROLES
  const roles: NpcRole[] = defs.map(d => ({ id: d.id, text: words.roles[d.id as NpcRoleKey], rank: d.rank, archetype: d.archetype, tags: d.tags }))
  const byId = new Map(defs.map(d => [d.id, d]))
  const traits: NpcEntry[] = NPC_TRAITS.map(t => ({ id: t.id, text: words.traits[t.id], excludes: t.excludes }))
  const secrets: NpcEntry[] = NPC_SECRETS.map(id => ({ id, text: words.secrets[id] }))
  return {
    roles: (input: NpcInput) => {
      const here = roles.filter(r => !input.place || byId.get(r.id)!.places.includes(input.place))
      return here.length ? here : roles
    },
    traits: () => traits,
    wants: (role) => {
      const fit = NPC_WANTS.filter(w => !('forTags' in w) || w.forTags.some(t => role.tags?.includes(t)))
      return fit.map(w => ({ id: w.id, text: words.wants[w.id] }))
    },
    secrets: () => secrets,
    statBlock: (role, input) => {
      const id = npcStatBlockId(byId.get(role.id)?.stats ?? [], i => xp.get(i), input.level ?? 1)
      return id === undefined ? undefined : `${NPC_STAT_PREFIX}${id}`
    },
    hooks: words.hooks
  }
}
