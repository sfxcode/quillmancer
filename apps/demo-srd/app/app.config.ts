import { SRD_ATTRIBUTION, SRD_EXTENSION } from '@sfxcode/quillmancer-ruleset-srd'
import { kestrelPassIdea } from './demoIdeas'

export default defineAppConfig({
  shell: {
    title: 'Quillmancer demo: SRD 5.2.1',
    attribution: SRD_ATTRIBUTION,
    navigation: [{ label: 'SRD reference', to: '/reference', icon: 'i-lucide-book-open' }],
    rulesetIds: ['neutral', SRD_EXTENSION],
    demoIdea: {
      id: 'srd',
      story: () => import('./stories/saltmere.json').then(m => m.default),
      patch: {
        title: 'The Drowned Bell of Saltmere',
        premise: 'A fishing village hears a bell tolling under the harbour at low tide. Each night someone walks into the sea. The party must find the sunken chapel before the next tide.',
        tone: ['eerie', 'investigative', 'melancholic'],
        setting: 'Saltmere, a poor harbour village on a fog-bound coast, hemmed in by black cliffs and a tidal reef that swallows boats',
        levelFrom: 3,
        levelTo: 4,
        groupSize: 4,
        sessions: 2,
        hoursFrom: 3,
        hoursTo: 4,
        detail: 'detailed',
        lethality: 'normal',
        reward: 'normal',
        wantedCreatures: [
          { name: 'Zombie', role: 'the drowned sleepwalkers who guard the chapel nave', count: 4 },
          { name: 'Sahuagin Warrior', role: 'raiders who loot the wrecks on the reef', count: 3 },
          { name: 'Giant Crab', role: 'scavengers in the flooded crypt', count: 2 },
          { name: 'Cultist', role: 'villagers who keep the bell\'s vow in secret', count: 3 },
          { name: 'Cultist Fanatic', role: 'Deacon Merrit Vale, leader of the bell-keepers' },
          { name: 'Specter', role: 'a founder\'s restless shade in the bell tower' },
          { name: 'Ghost', role: 'Father Aldous Penn, the drowned priest bound to the bell' }
        ],
        fixedNames: [
          'Saltmere',
          'Warden Ilsa Orrow',
          'The Drowned Bell',
          'Father Aldous Penn',
          'Deacon Merrit Vale',
          'Old Tam Kettering',
          'Wenna Kettering',
          'The Gull and Lantern',
          'Chapel of the Low Tide',
          'The Teeth',
          'Founders\' Stone'
        ],
        extensions: {
          [SRD_EXTENSION]: { settlement: 'village', danger: 'moderate', magicItems: true }
        }
      },
      blocks: [
        {
          key: 'plot',
          title: 'Plot',
          text: [
            '1. Warden Ilsa Orrow, the harbourmaster, hires the party after a third fisher walks into the sea in a trance. She pays from the village chest and cannot afford to wait for help from the city.',
            '2. The party follows the trail in the village: the sleepwalkers\' homes, the empty chapel on the cliff, the tavern gossip and the Founders\' Stone, whose last line has been chiselled away.',
            '3. At night they watch a sleepwalker and learn that the bell only rings at the lowest tide, when the reef called the Teeth rises from the water.',
            '4. They uncover the bell-keepers, a small circle of villagers who believe feeding the sea keeps the fish coming, and confront or win over Deacon Merrit Vale.',
            '5. At the next spring tide they cross the reef to the sunken Chapel of the Low Tide, fight through the drowned and the reef raiders, and face Father Aldous Penn in the flooded bell tower.',
            '6. The ending depends on the vow: silence the bell by force, lay the priest to rest by keeping the broken promise, or strike a new bargain with a price of its own.'
          ].join('\n')
        },
        {
          key: 'places',
          title: 'Key places',
          text: [
            '- Saltmere harbour: tarred boats, drying racks, gulls and the smell of brine. The warden\'s hut overlooks the slipway.',
            '- The Gull and Lantern: the only tavern, run by Wenna Kettering. Fishers drink here and talk too much after the third cup.',
            '- The cliff chapel: small, whitewashed, its bell tower empty for sixty years. Its records are kept in a locked chest under the altar.',
            '- The Founders\' Stone: a weathered marker in the square naming the six founding families and an oath that ends mid-sentence.',
            '- The Teeth: a reef of black rock that rises at low tide and forms a slippery path to the wreck of the old church.',
            '- The Chapel of the Low Tide: the first chapel, which slid into the sea in a storm. Its nave is half flooded, its crypt is full of crabs and its tower still holds the bell.'
          ].join('\n')
        },
        {
          key: 'background',
          title: 'Background',
          gmOnly: true,
          text: 'Sixty years ago the founders of Saltmere swore to the sea that each generation would give one of its own to tend the bell of the Low Tide chapel. Father Aldous Penn took the first turn and tended it alone for thirty years. When he died, no one replaced him; the founders chiselled the oath off their stone and built a new chapel on the cliff. A winter storm took the old chapel and Penn\'s body with it. The catch has dwindled ever since. Last autumn a fisher hauled up a tarnished bell-clapper in his net and hung it in his house for luck. That night the bell beneath the water rang for the first time in a lifetime.'
        },
        {
          key: 'opponents',
          title: 'Opponents',
          text: [
            '- Father Aldous Penn: the drowned priest, now a ghost bound to the bell. He is not cruel; he is lonely and furious that his flock forgot him. He calls the living to keep him company in the deep.',
            '- Deacon Merrit Vale and the bell-keepers: a handful of villagers who found the old records and believe the sea must be paid. They hide the sleepwalkers\' disappearances and will sabotage the party\'s boat.',
            '- Reef raiders: sahuagin who strip the wrecks on the Teeth and treat the sunken chapel as their hunting ground. They have no stake in the curse and can be bargained with or driven off.',
            '- The drowned: the bodies of earlier sleepwalkers, risen to guard the bell.'
          ].join('\n')
        },
        {
          key: 'goal',
          title: 'Goal',
          text: 'Stop the sleepwalking before the spring tide in three nights. The party succeeds when the bell falls silent and no one else walks into the sea. A full success also returns the bodies of the drowned to their families and leaves Saltmere with a way to live with its past.'
        },
        {
          key: 'people',
          title: 'Key people',
          text: [
            '- Warden Ilsa Orrow: blunt, tired harbourmaster. Wants her village safe and wants no outsiders poking into founders\' business. Her grandmother\'s name is on the stone.',
            '- Wenna Kettering: tavern keeper, sharp-eyed and kind. Wants her father back; he was the second sleepwalker.',
            '- Old Tam Kettering: the fisher who hauled up the clapper. He still hears the bell when he is awake and is ashamed to say so.',
            '- Deacon Merrit Vale: soft-spoken lay preacher of the cliff chapel. Wants the fish back and thinks a few lives are a fair price. Can be turned if shown the priest\'s true wish.',
            '- Pip Orrow: the warden\'s son, ten years old, who has been sketching the bell in his sleep. The next to walk if nothing changes.'
          ].join('\n')
        },
        {
          key: 'rewards',
          title: 'Rewards',
          text: 'Besides payment, the party can earn the lasting friendship of Saltmere: free lodging, a boat and crew on call, and Wenna\'s network of coastal gossip. Laying the priest to rest earns his blessing, a dream that answers one question later in the campaign. The founders\' records reveal a hidden debt owed to the village by a noble family in the city, a hook for the next adventure.'
        },
        {
          key: 'secrets',
          title: 'Secrets',
          gmOnly: true,
          text: [
            '- The bell is bound to the drowned priest, who wants the village to finish the vow its founders broke. Clues: the chiselled stone, the chapel records, the priest\'s journal in the crypt.',
            '- The sleepwalkers are all descended from the founding families. Clues: the parish register, the names on the stone, Wenna\'s family tree.',
            '- Old Tam\'s clapper woke the bell. Clues: the clapper over his door, the date the walking began, the tavern gossip.',
            '- Deacon Vale has been ringing a hand bell at night to steer sleepwalkers away from his own family. Clues: wax and rope fibres in his vestry, a witness at the slipway.',
            '- Putting the clapper back in the bell and ringing it once with a living hand lets the priest rest. Clues: the journal, a carving in the bell tower, the priest himself if spoken to calmly.'
          ].join('\n')
        },
        {
          key: 'twists',
          title: 'Twists',
          gmOnly: true,
          text: [
            '- The warden\'s own son starts sleepwalking on the second night, raising the stakes and her trust in the party.',
            '- The sahuagin are also hunting the bell: they want its bronze and will fight the drowned if the party plays them against each other.',
            '- The priest offers a bargain: he will release the village if one of the party swears to tend the bell for a year and a day.'
          ].join('\n')
        },
        {
          key: 'season',
          title: 'Season',
          text: 'Late autumn. The herring run has failed again, the nights are long and fog rolls in every evening. The spring tide on the third night is the lowest of the year, the only time the reef path is open long enough to reach the sunken chapel. The Lantern Night festival, when lamps are set on the water for the drowned, falls on the same night.'
        },
        {
          key: 'timeline',
          title: 'Timeline',
          text: [
            '- Sixty years ago: the vow, the death of Father Penn, the storm that sank the first chapel.',
            '- Last autumn: Old Tam nets the clapper. The bell rings for the first time.',
            '- Three weeks ago: the first fisher walks into the sea.',
            '- Day 1: the party arrives after the third disappearance.',
            '- Night 2: Pip Orrow walks unless someone stops him; the bell-keepers move against the party.',
            '- Night 3: spring tide and Lantern Night. The reef opens for two hours. If the bell is not silenced, four villagers walk at once.'
          ].join('\n')
        },
        {
          key: 'playerKnowledge',
          title: 'What the group knows',
          text: 'Saltmere is a poor fishing village two days\' ride along the coast road. Three fishers have vanished in a month, all seen walking into the sea at night with their eyes open. Locals speak of a bell under the water but there has been no church bell in Saltmere for sixty years. The harbourmaster has posted a reward of 150 gold pieces.'
        },
        {
          key: 'srd-encounters',
          title: 'Key encounters',
          text: [
            '- Night watch on the slipway: stop a sleepwalker without hurting them while two cultists try to drive the party off. A social and chase scene more than a fight.',
            '- The bell-keepers\' ambush: three cultists and Deacon Vale, a cultist fanatic, in the cliff chapel. Can end in surrender or a confession.',
            '- The reef crossing: three sahuagin warriors on the Teeth with the tide coming in. Slippery rock, falls into the water, a chance to parley.',
            '- The flooded crypt: two giant crabs in waist-deep water among the founders\' coffins.',
            '- The nave of the drowned: four zombies rise from the pews; the specter of a founder haunts the stair.',
            '- The bell tower: Father Aldous Penn, a ghost, tries to possess one character and ring the bell with their hands. A fight the party can end by talking or by returning the clapper.'
          ].join('\n')
        },
        {
          key: 'srd-rewards',
          title: 'Rewards',
          text: [
            '- The warden\'s reward: 150 gp, paid from the village chest.',
            '- The bell-keepers\' tithe box in the cliff chapel: 80 gp in mixed coin and a silver censer worth 25 gp.',
            '- Wreck salvage on the Teeth: a sea chest with 120 sp, a spyglass and a potion of water breathing.',
            '- The crypt: the founders\' signet rings, five of them, worth 10 gp each to a jeweller and far more to their descendants.',
            '- The priest\'s reliquary in the bell tower: a +1 shield, or a pearl of power if a caster is in the group, and a potion of healing.'
          ].join('\n')
        }
      ]
    },
    demoIdeas: [{ ...kestrelPassIdea, story: () => import('./stories/kestrel.json').then(m => m.default) }]
  }
})
