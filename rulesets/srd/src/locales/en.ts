// The ruleset's own English words (the SRD's names are in data/en.json)
import type { SrdLocale } from '../locale.ts'

export const EN: SrdLocale = {
  noble: { riverland: '{given} {family} of {seat}', highland: '{given} {family}, warden of {seat}' },
  feminineNoble: template => template.replace('warden of', 'lady warden of'),
  epithets: { m: ['the Bold', 'the Grim', 'the Swift'], f: ['the Bold', 'the Grim', 'the Swift'] },
  epithetAfterFamily: ', called {epithet}',
  shopKinds: { general: 'general store', weaponsmith: 'weaponsmith', armorer: 'armorer', alchemist: 'alchemist', stable: 'stable', artisan: 'artisan’s workshop' },
  settlementTypes: { hamlet: 'hamlet', village: 'village', town: 'town', city: 'city' },
  features: {
    well: { label: 'well', descriptions: ['A stone well with a creaking winch.', 'A spring that runs into a mossy trough.'] },
    shrine: { label: 'shrine', descriptions: ['A small roadside shrine with fresh flowers.', 'A painted wayside post under a little roof.'] },
    temple: { label: 'temple', descriptions: ['A temple of grey stone with a bronze door.', 'A tall temple whose bells are heard across the town.'] },
    mill: { label: 'mill', descriptions: ['A water mill whose wheel has squeaked for years.', 'A windmill on the hill, seen from afar.'] },
    smithy: { label: 'smithy', descriptions: ['A sooty smithy where the hammer rings from dawn.'] },
    inn: { label: 'inn', descriptions: ['A low inn with a crooked sign and a warm hearth.'] },
    market: { label: 'market square', descriptions: ['A cobbled square with covered stalls.'] },
    walls: { label: 'walls', descriptions: ['A ring of walls with two gatehouses.', 'An old palisade, mended in many places.'] },
    harbour: { label: 'harbour', descriptions: ['A harbour of wooden piers that smells of tar and fish.'] }
  },
  innSigns: { pattern: 'The {adjective} {noun}', adjectives: ['Golden', 'Crooked', 'Sleeping', 'Red', 'Laughing', 'Silver', 'Wandering'], nouns: ['Stag', 'Kettle', 'Lantern', 'Goose', 'Anchor', 'Griffon', 'Boar'] },
  encounterHooks: ['They are fleeing something worse.', 'They guard a thing they will not name.', 'They have not seen travellers in weeks and are hungry.', 'They were paid to stop anyone on this path.', 'They follow a scent the party carries.'],
  npc: {
    roles: { innkeeper: 'innkeeper', smith: 'smith', merchant: 'merchant', farmer: 'farmer', guard: 'guard', bandit: 'bandit', hunter: 'hunter', priest: 'priest', cultist: 'cultist', noble: 'noble', scholar: 'scholar', spy: 'spy', sailor: 'sailor', herbalist: 'herbalist' },
    traits: { 'generous': 'generous', 'miserly': 'miserly', 'bold': 'bold', 'timid': 'timid', 'honest': 'honest', 'deceitful': 'deceitful', 'calm': 'calm', 'hot-tempered': 'hot-tempered', 'curious': 'curious', 'incurious': 'incurious', 'pious': 'pious', 'irreverent': 'irreverent' },
    wants: {
      'pay-debt': 'to pay off an old debt', 'bigger-shop': 'to move to a bigger place', 'find-heir': 'to find someone to take over', 'keep-peace': 'to keep the peace at any price',
      'earn-name': 'to earn a name that is remembered', 'rare-plant': 'to find a plant that is said to be gone', 'revenge': 'to settle an old score', 'forbidden-knowledge': 'to learn what is not meant to be known',
      'climb-higher': 'to rise above their station', 'atone': 'to make up for something they did', 'protect-family': 'to keep their family safe', 'see-the-sea': 'to see the sea before the end'
    },
    secrets: {
      'owes-someone': 'owes a dangerous person more than can be paid', 'saw-something': 'saw something on the road that they never reported', 'false-name': 'is not who they say they are',
      'hides-someone': 'hides a person who is being looked for', 'serves-another': 'secretly serves someone else', 'stole-something': 'took something that was not theirs and still has it'
    },
    hooks: ['They know more than they say.', 'They are waiting for someone who is late.', 'They would trade a favour for a favour.', 'They were here long before the others came.']
  },
  npcDescription: p => `${p.role.charAt(0).toUpperCase()}${p.role.slice(1)} (${p.traits}). Wants ${p.want}.${p.secret ? ` Secret: ${p.secret}.` : ''}${p.hook ? ` ${p.hook}` : ''}`,
  dangers: { low: 'low', moderate: 'moderate', high: 'high' },
  encounterFact: p => `Encounter (${p.danger}${p.budget === undefined ? '' : `, ${p.budget} XP`}): ${p.creatures}${p.hook ? `. ${p.hook}` : ''}`,
  creatureLabel: 'creature',
  workshop: {
    label: 'SRD 5.2.1',
    settlement: { label: 'Main settlement', hint: 'The size of the settlement the story starts in.' },
    danger: { label: 'Typical danger of encounters', hint: 'Sets the XP budget the prompt names for each level.' },
    magicItems: 'Magic items as rewards',
    encountersBlock: { title: 'Key encounters', hint: 'Fights and tense scenes the story must have, with the creatures you want.' },
    rewardsBlock: { title: 'Rewards', hint: 'Treasure, coins and magic items, and where the group finds them.' },
    section: 'Rules facts (SRD 5.2.1)',
    rules: p => `The characters are ${p.from === p.to ? `level ${p.from}` : `level ${p.from} to ${p.to}`}; use the rules and the creatures of the SRD 5.2.1.`,
    mainSettlement: p => `The main settlement is a ${p.type}.`,
    budget: p => `Encounter budget (danger: ${p.danger}), level ${p.level}: ${p.perCharacter} XP per character, ${p.total} XP for ${p.size} characters.`,
    creatures: 'Write creatures as creature:Name with the exact SRD name (English or German) and pick creatures whose XP values fit the budget.',
    magic: p => (p.allowed ? 'Magic items may appear as rewards; give each one a rarity (common, uncommon, rare, very-rare, legendary, artifact).' : 'Do not give magic items as rewards.')
  },
  story: {
    unknownCreature: p => `"${p.name}" is not an SRD creature (closest: ${p.candidates}).`,
    creatureMatched: p => `"${p.name}" read as the SRD creature "${p.match}".`,
    creatureRefFixed: p => `"${p.value}" read as "${p.fixed}".`,
    notACreature: p => `"${p.value}" is not a creature ref; write creature:Name.`,
    unknownValue: p => `Unknown value "${p.value}" (allowed: ${p.allowed}).`
  }
}
