// A small neutral ruleset of our own design: two cultures with name styles, a handful of goods, three shop kinds,
// three settlement types with their features, inn signs. It shows what a ruleset provides and lets every generator of
// the package run without a game system; it is no setting and claims no rules of any published game.
import type { Ruleset } from './generator.ts'
import type { NameRules, NameStyle } from './names.ts'
import type { PlaceCapabilities } from './places.ts'
import type { EncounterInput, EncounterRules } from './encounters.ts'
import type { NpcEntry, NpcInput, NpcRole, NpcRules } from './npcs.ts'
import { pickOne } from './random.ts'

const list = (text: string) => text.split(',').map(t => t.trim()).filter(Boolean)

export const NEUTRAL_STYLES: Record<string, NameStyle> = {
  riverland: {
    id: 'riverland',
    given: { m: list('Aldo, Bram, Cass, Dorin, Emmet, Falk, Gil, Hob'), f: list('Della, Edda, Fina, Gwen, Hesper, Ilse, Jory, Kit') },
    family: { parts: [list('Stone, Reed, Mill, Ash, Brook'), list('ford, well, ward, by, hall')] },
    noble: '{given} {family} of {seat}',
    place: { start: list('ash, oak, mill, reed, elm'), end: list('by, mere, ford, stead, wick') }
  },
  highland: {
    id: 'highland',
    given: { m: list('Arn, Brec, Corr, Dael, Eon, Fearg'), f: list('Aine, Brea, Cait, Dara, Eila, Fenna') },
    family: list('Corrach, Dunmore, Glenn, Strathe, Varrow'),
    patronym: { m: '{father}son', f: '{father}dotter' },
    noble: '{given} {family}, warden of {seat}',
    place: { start: list('Glen, Strath, Ben, Loch'), end: list('carra, dhu, more, varr'), separate: true }
  }
}

export const NEUTRAL_NAMES: NameRules = {
  // A home names its style; without one, either
  styleFor: (origin, rng) => NEUTRAL_STYLES[origin.home ?? ''] ?? pickOne(Object.values(NEUTRAL_STYLES), rng),
  epithet: (archetype, _gender, rng) => (archetype === 'warrior' ? `the ${pickOne(['Bold', 'Grim', 'Swift'], rng)}` : undefined),
  feminineNoble: template => template.replace('warden of', 'lady warden of'),
  epithetAfterFamily: epithet => `, called ${epithet}`
}

export const NEUTRAL_DATA: PlaceCapabilities = {
  'names': NEUTRAL_NAMES,
  'catalog.items': [
    { name: 'rope (10 m)', price: 8, chance: 90, soldBy: ['general'] },
    { name: 'lantern', price: 20, chance: 70, soldBy: ['general'] },
    { name: 'travel rations', price: 5, priceTo: 9, chance: 95, soldBy: ['general', 'inn'] },
    { name: 'wool cloak', price: 30, chance: 60, soldBy: ['general', 'tailor'] },
    { name: 'linen shirt', price: 12, chance: 80, soldBy: ['tailor'] },
    { name: 'embroidered gloves', price: 45, chance: 30, soldBy: ['tailor'] },
    { name: 'hatchet', price: 25, chance: 75, soldBy: ['smith', 'general'] },
    { name: 'horseshoes (4)', price: 16, chance: 85, soldBy: ['smith'] },
    { name: 'sword', price: 150, chance: 35, soldBy: ['smith'] },
    { name: 'star-iron blade', price: 1200, chance: 5, soldBy: ['smith'], rare: true },
    { name: 'stew', price: 3, chance: 90, soldBy: ['inn'] },
    { name: 'ale', price: 1, chance: 100, soldBy: ['inn'] },
    { name: 'roast fowl', price: 7, chance: 40, soldBy: ['inn'] },
    { name: 'honey cake', price: 2, chance: 50, soldBy: ['inn'] }
  ],
  'shop.kinds': [
    { key: 'general', label: 'general store', stock: [3, 5] },
    { key: 'tailor', label: 'tailor', stock: [2, 3] },
    { key: 'smith', label: 'smithy', stock: [2, 4] }
  ],
  'settlement.types': [
    { key: 'hamlet', label: 'hamlet', population: [20, 80], features: { well: 0.9, shrine: 0.4, mill: 0.2 } },
    { key: 'village', label: 'village', population: [80, 400], features: { well: 1, shrine: 0.7, mill: 0.6, smithy: 0.6, inn: 0.5 } },
    { key: 'town', label: 'town', population: [400, 3000], features: { well: 1, shrine: 1, mill: 0.8, smithy: 1, inn: 1, market: 0.9 } }
  ],
  'settlement.features': [
    { key: 'well', label: 'well', descriptions: ['A stone well with a creaking winch.', 'A spring that runs into a mossy trough.'] },
    { key: 'shrine', label: 'shrine', descriptions: ['A small roadside shrine with fresh flowers.', 'A painted wayside post under a little roof.'] },
    { key: 'mill', label: 'mill', descriptions: ['A water mill whose wheel has squeaked for years.', 'A windmill on the hill, seen from afar.'] },
    { key: 'smithy', label: 'smithy', descriptions: ['A sooty smithy where the hammer rings from dawn.'] },
    { key: 'inn', label: 'inn', descriptions: ['A low inn with a crooked sign and a warm hearth.'] },
    { key: 'market', label: 'market square', descriptions: ['A cobbled square with covered stalls.'] }
  ],
  'inn.signs': { pattern: 'The {adjective} {noun}', adjectives: list('Golden, Crooked, Sleeping, Red, Laughing'), nouns: list('Stag, Kettle, Lantern, Goose, Anchor') }
}

// Encounters of the neutral ruleset: invented creatures and an invented unit (threat points: ten times the level; a
// party's budget is its size times its level times ten, by danger half, one or one and a half of that).
export interface NeutralCreature {
  id: string
  name: string
  level: number
  places: readonly string[]
  // How many come: from, to
  group: readonly [number, number]
  role?: 'leader' | 'follower' | 'solo'
}

export const NEUTRAL_CREATURES: readonly NeutralCreature[] = [
  { id: 'reed-sprite', name: 'reed sprite', level: 1, places: ['marsh', 'woods'], group: [2, 5], role: 'follower' },
  { id: 'road-wolf', name: 'road wolf', level: 1, places: ['road', 'woods', 'hills'], group: [2, 4], role: 'follower' },
  { id: 'bramble-thief', name: 'bramble thief', level: 2, places: ['road', 'woods'], group: [1, 3] },
  { id: 'hill-brute', name: 'hill brute', level: 3, places: ['hills', 'ruins'], group: [1, 2] },
  { id: 'gloam-hound', name: 'gloam hound', level: 3, places: ['ruins', 'woods'], group: [1, 3], role: 'follower' },
  { id: 'bog-warden', name: 'bog warden', level: 4, places: ['marsh'], group: [1, 1], role: 'leader' },
  { id: 'ash-wight', name: 'ash wight', level: 5, places: ['ruins'], group: [1, 2], role: 'leader' },
  { id: 'stone-troll', name: 'stone troll', level: 7, places: ['hills', 'ruins'], group: [1, 1], role: 'solo' },
  { id: 'crag-wyrm', name: 'crag wyrm', level: 9, places: ['hills'], group: [1, 1], role: 'solo' }
]

const DANGER_SHARE = { low: 0.5, moderate: 1, high: 1.5 } as const
const NEUTRAL_COST_UNIT = 10

export const NEUTRAL_ENCOUNTERS: EncounterRules<NeutralCreature> = {
  // Of the place, at most one level above the party's; when fewer than three fit, any level up to that
  candidates: (input: EncounterInput) => {
    const here = NEUTRAL_CREATURES.filter(c => !input.place || c.places.includes(input.place))
    const near = here.filter(c => c.level <= input.level + 1 && c.level >= input.level - 3)
    return near.length >= 3 ? near : here.filter(c => c.level <= input.level + 1)
  },
  weight: (c, input) => 1 / (1 + Math.abs(c.level - input.level)),
  cost: c => c.level * NEUTRAL_COST_UNIT,
  budget: (input) => {
    const share = DANGER_SHARE[input.danger]
    if (share === undefined) throw new Error(`Unknown danger "${String(input.danger)}"; known: ${Object.keys(DANGER_SHARE).join(', ')}.`)
    return Math.round(input.partySize * input.level * NEUTRAL_COST_UNIT * share)
  },
  count: (c, _input, rng) => c.group[0] + Math.floor(rng() * (c.group[1] - c.group[0] + 1)),
  role: c => c.role,
  describe: c => ({ id: c.id, name: c.name }),
  reasons: (c, input) => [c.level === input.level ? 'level-match' : 'level-window'],
  hooks: ['They are fleeing something worse.', 'They guard a thing they will not name.', 'They are hungry and have not seen travellers in weeks.', 'They have been paid to stop anyone on this path.']
}

// NPCs of the neutral ruleset: six roles (some only at certain places), ten traits in five opposed pairs, wants that
// belong to a kind of role, and a few secrets. Plain English text; a real ruleset words its entries per language.
interface NeutralRole extends NpcRole { places?: readonly string[] }
interface NeutralWant extends NpcEntry { forTags?: readonly string[] }

const NEUTRAL_ROLES: readonly NeutralRole[] = [
  { id: 'innkeeper', text: 'innkeeper', rank: 'middle', tags: ['trade'], places: ['town', 'village', 'road'] },
  { id: 'smith', text: 'smith', rank: 'middle', tags: ['trade'], places: ['town', 'village'] },
  { id: 'guard', text: 'guard', rank: 'common', archetype: 'warrior', tags: ['arms'], places: ['town', 'road', 'ruins'] },
  { id: 'pedlar', text: 'pedlar', rank: 'common', tags: ['trade'], places: ['road', 'village', 'town'] },
  { id: 'herbalist', text: 'herbalist', rank: 'common', tags: ['lore'], places: ['village', 'woods', 'marsh'] },
  { id: 'reeve', text: 'reeve', rank: 'noble', tags: ['rule'], places: ['town', 'village'] }
]

const NEUTRAL_TRAITS: readonly NpcEntry[] = [
  { id: 'generous', text: 'generous', excludes: ['miserly'], tags: ['open-handed'] },
  { id: 'miserly', text: 'miserly', excludes: ['open-handed'], tags: ['miserly'] },
  { id: 'bold', text: 'bold', excludes: ['timid'], tags: ['bold'] },
  { id: 'timid', text: 'timid', excludes: ['bold'], tags: ['timid'] },
  { id: 'honest', text: 'honest', excludes: ['deceitful'], tags: ['honest'] },
  { id: 'deceitful', text: 'deceitful', excludes: ['honest'], tags: ['deceitful'] },
  { id: 'calm', text: 'calm', excludes: ['hot-tempered'], tags: ['calm'] },
  { id: 'hot-tempered', text: 'hot-tempered', excludes: ['calm'], tags: ['hot-tempered'] },
  { id: 'curious', text: 'curious', excludes: ['incurious'], tags: ['curious'] },
  { id: 'incurious', text: 'incurious', excludes: ['curious'], tags: ['incurious'] }
]

const NEUTRAL_WANTS: readonly NeutralWant[] = [
  { id: 'pay-debt', text: 'to pay off an old debt', forTags: ['trade', 'rule'] },
  { id: 'bigger-shop', text: 'to move to a bigger place', forTags: ['trade'] },
  { id: 'find-heir', text: 'to find someone to take over', forTags: ['trade', 'lore'] },
  { id: 'keep-peace', text: 'to keep the peace at any price', forTags: ['arms', 'rule'] },
  { id: 'earn-name', text: 'to earn a name that is remembered', forTags: ['arms'] },
  { id: 'rare-plant', text: 'to find a plant that is said to be gone', forTags: ['lore'] },
  { id: 'see-the-sea', text: 'to see the sea before the end' }
]

const NEUTRAL_SECRETS: readonly NpcEntry[] = [
  { id: 'owes-someone', text: 'owes a dangerous person more than can be paid' },
  { id: 'saw-something', text: 'saw something on the road that they never reported' },
  { id: 'false-name', text: 'is not who they say they are' },
  { id: 'hides-someone', text: 'hides a person who is being looked for' }
]

export const NEUTRAL_NPCS: NpcRules = {
  roles: (input: NpcInput) => {
    const here = NEUTRAL_ROLES.filter(r => !input.place || r.places?.includes(input.place))
    return here.length ? here : NEUTRAL_ROLES
  },
  traits: () => NEUTRAL_TRAITS,
  wants: (role) => {
    const fit = NEUTRAL_WANTS.filter(w => !w.forTags || w.forTags.some(t => role.tags?.includes(t)))
    return fit.length ? fit : NEUTRAL_WANTS
  },
  secrets: () => NEUTRAL_SECRETS,
  hooks: ['They know more than they say.', 'They are waiting for someone who is late.', 'They would trade a favour for a favour.']
}

export const NEUTRAL: Ruleset = {
  id: 'neutral',
  version: '1',
  provides: { ...NEUTRAL_DATA, 'encounter.rules': NEUTRAL_ENCOUNTERS, 'npc.rules': NEUTRAL_NPCS } as unknown as Record<string, unknown>
}
