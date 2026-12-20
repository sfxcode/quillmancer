// NPC rules for the generator engine's `npc.roll`: the role, goal and descriptor
// oracles of Ironsworn as entries. A d100 row weighs its range width, so the engine's pipeline rolls them with the odds
// of the dice. The goal oracle's "Roll twice" row is left out (an NPC has one want). There are no secrets, no hooks and
// no stat block: the oracles have nothing of that kind. Descriptors that say the opposite of each other (our own list
// over the table's words) never meet in one NPC. The people for the name style come from the input (`people`).
import type { NpcEntry, NpcRole, NpcRules, SocialRank } from '@sfxcode/quillmancer-generators'
import { ORACLE_TABLES } from './data.ts'

export const npcSlug = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// Roles that are not of the common sort, by the role's id; the oracles give no rank
const RANKS: Record<string, SocialRank> = {
  leader: 'noble',
  trader: 'middle',
  artisan: 'middle',
  priest: 'middle',
  healer: 'middle',
  vagrant: 'unfree',
  outcast: 'unfree'
}

// Pairs of descriptors in the table that contradict each other
export const OPPOSED_DESCRIPTORS: readonly (readonly [string, string])[] = [
  ['Passive', 'Active'], ['Passive', 'Aggressive'], ['Generous', 'Stingy'], ['Brave', 'Cowardly'], ['Brave', 'Timid'], ['Brave', 'Anxious'],
  ['Bold', 'Timid'], ['Honest', 'Deceitful'], ['Honest', 'Manipulative'], ['Kind', 'Cruel'], ['Kind', 'Hostile'], ['Kind', 'Insensitive'],
  ['Friendly', 'Hostile'], ['Sociable', 'Reclusive'], ['Strong', 'Weak'], ['Powerful', 'Weak'], ['Athletic', 'Weak'], ['Cautious', 'Careless'],
  ['Cautious', 'Adventurous'], ['Relaxed', 'Anxious'], ['Relaxed', 'Angry'], ['Relaxed', 'Hot-tempered'], ['Cheery', 'Bitter'], ['Cheery', 'Angry'],
  ['Young', 'Old'], ['Loyal', 'Selfish'], ['Agreeable', 'Stubborn'], ['Cooperative', 'Stubborn'], ['Violent', 'Cooperative'], ['Skilled', 'Incompetent'],
  ['Talented', 'Incompetent'], ['Experienced', 'Incompetent'], ['Affectionate', 'Aloof'], ['Affectionate', 'Insensitive'], ['Determined', 'Apathetic'],
  ['Driven', 'Apathetic'], ['Attractive', 'Ugly'], ['Attractive', 'Disfigured'], ['Confident', 'Timid'], ['Dependent', 'Resourceful'], ['Wary', 'Oblivious'],
  ['Athletic', 'Dying'], ['Strong', 'Dying']
]

function entries(key: string, skip: (text: string) => boolean = () => false): NpcEntry[] {
  const table = ORACLE_TABLES[key]
  if (!table) throw new Error(`Unknown oracle table "${key}"`)
  return table.rows.filter(r => !r.twice && !skip(r.text)).map(r => ({ id: npcSlug(r.text), text: r.text, weight: r.to - r.from + 1 }))
}

const ROLES: NpcRole[] = entries('character-role').map(e => ({ ...e, rank: RANKS[e.id] ?? 'common' }))
const WANTS: NpcEntry[] = entries('character-goal')

const opposites = new Map<string, string[]>()
for (const [a, b] of OPPOSED_DESCRIPTORS) {
  const [x, y] = [npcSlug(a), npcSlug(b)]
  opposites.set(x, [...(opposites.get(x) ?? []), y])
  opposites.set(y, [...(opposites.get(y) ?? []), x])
}
const TRAITS: NpcEntry[] = entries('character-descriptor').map(e => ({ ...e, excludes: opposites.get(e.id) }))

export const ORACLE_NPCS: NpcRules = {
  roles: () => ROLES,
  traits: () => TRAITS,
  wants: () => WANTS
}
