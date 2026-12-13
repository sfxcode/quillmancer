import { createOraclesRuleset, ORACLES_ATTRIBUTION } from '@sfxcode/rpg-ai-ruleset-oracles'

const ORACLES_ID = createOraclesRuleset().id

export default defineAppConfig({
  shell: {
    title: 'rpg-ai demo: Ironsworn oracles',
    attribution: ORACLES_ATTRIBUTION,
    navigation: [
      { label: 'Tables', to: '/tables', icon: 'i-lucide-table' },
      { label: 'Generators', to: '/generators', icon: 'i-lucide-dices' },
      { label: 'Story only', to: '/story-only', icon: 'i-lucide-scroll-text' }
    ],
    rulesetIds: ['neutral', ORACLES_ID],
    demoIdea: {
      id: 'oracles',
      patch: {
        title: 'The Last Lantern of Hollowmere',
        premise: 'A lone wanderer follows a failing lantern light across a frozen marsh to learn who keeps it burning and what the keeper owes the dead.',
        tone: ['bleak', 'hopeful', 'lonely'],
        setting: 'Hollowmere, a frozen marsh of abandoned stilt villages at the edge of the Ironlands, where the reeds whisper and the ice remembers',
        levelFrom: 1,
        levelTo: 2,
        groupSize: 1,
        sessions: 3,
        hoursFrom: 2,
        hoursTo: 3,
        detail: 'detailed',
        lethality: 'hard',
        reward: 'sparse',
        fixedNames: [
          'Hollowmere',
          'The Last Lantern',
          'Brina',
          'Keeper Osric Fenn',
          'Reedhollow',
          'Greywater Stilts',
          'The Sunken Hall',
          'The Pale Choir',
          'Marrow Ferry'
        ],
        extensions: {
          [ORACLES_ID]: { peoples: ['ironlander', 'elf'] }
        }
      },
      blocks: [
        {
          key: 'plot',
          title: 'Plot',
          text: [
            '1. At the marsh edge, a child named Brina presses a cold lantern key into your hand and begs you to follow the light. Her grandfather went after it and did not return. Swear an iron vow to find him.',
            '2. Cross the frozen marsh from one abandoned stilt village to the next, each one emptier and older than the last. The lantern light moves ahead of you, always just out of reach.',
            '3. At Greywater Stilts, meet the last folk who stayed and learn of the old vow: the marsh-folk promised to light the way for their dead each winter, and stopped.',
            '4. Reach the Sunken Hall, where Keeper Osric Fenn tends the Last Lantern alone, and learn that its oil is running out and the Pale Choir is gathering at the edge of its light.',
            '5. Decide what the lantern is worth: refill it at a terrible cost, carry it to the dead yourself, or let it go dark and face what comes out of the ice.'
          ].join('\n')
        },
        {
          key: 'places',
          title: 'Key places',
          text: [
            '- Marrow Ferry: the last inhabited hamlet at the marsh edge, a ferry post with no ferry since the water froze.',
            '- Reedhollow: a stilt village abandoned in a single night. Doors open, tables set, everything under a skin of frost.',
            '- Greywater Stilts: three families who refused to leave, wary and half-starved, gathered round one fire.',
            '- The Frozen Causeway: an old plank road sunk beneath the ice, safe only where the lantern light falls.',
            '- The Sunken Hall: a moot hall that sank to its roof beams. The Last Lantern hangs from its highest gable.'
          ].join('\n')
        },
        {
          key: 'background',
          title: 'Background',
          gmOnly: true,
          text: 'Generations ago the marsh-folk of Hollowmere made a bargain with the dead who lie beneath the water: each winter the living would light a lantern to guide them home across the ice, and in return the dead would keep the marsh fertile and the waters full of eel and fowl. As the young moved to the hill settlements, the lighting fell to fewer hands. Osric Fenn, Brina\'s grandfather\'s brother, has kept it alone for twenty winters. Now he is dying, the oil, rendered from a fish that no longer runs, is nearly gone, and the dead who cannot find their way have begun to gather as the Pale Choir.'
        },
        {
          key: 'opponents',
          title: 'Opponents',
          text: [
            '- The Pale Choir: the lost dead of the marsh, drawn to warmth and voices. They are not evil, only cold and lost, but their touch steals breath and memory.',
            '- The Marsh Wyrm: a long, pale beast under the ice that hunts by sound and breaks through where the ice is thin.',
            '- Hask the Scavenger: an Ironlander who strips the abandoned villages and wants the lantern\'s silver frame. He will lie, follow and steal.',
            '- The cold itself: frostbite, hunger and failing light are as deadly as any foe.'
          ].join('\n')
        },
        {
          key: 'goal',
          title: 'Goal',
          text: 'Fulfil the vow to Brina: find her grandfather or learn his fate. The deeper goal is to decide the fate of the Last Lantern so that the dead of Hollowmere are guided home or released, and the living can stay in the marsh without fear.'
        },
        {
          key: 'people',
          title: 'Key people',
          text: [
            '- Brina: a stubborn child of nine. Wants her grandfather back and does not believe he is dead.',
            '- Keeper Osric Fenn: old, half-blind, devoted. Wants someone to take up the lantern before he dies and will test the wanderer to see if they are worthy.',
            '- Edda Greywater: head of the last families, practical and suspicious. Wants the lantern to go out so the marsh can be abandoned for good.',
            '- Saelith: an elf who walks the marsh at dusk and speaks to the dead. Wants the old bargain kept and knows what the oil truly is.',
            '- Hask the Scavenger: a lean, cheerful thief. Wants silver, warmth and to survive the winter.'
          ].join('\n')
        },
        {
          key: 'rewards',
          title: 'Rewards',
          text: 'Few coins: the marsh is poor. The wanderer can earn a bond with Greywater Stilts, an ally in Saelith, and the gratitude of the dead, who may lend a whisper of warning at a dark moment later on. Osric can teach the old paths through the marsh. Taking up the lantern is itself a reward and a burden, a new vow that can drive the next campaign.'
        },
        {
          key: 'secrets',
          title: 'Secrets',
          gmOnly: true,
          text: [
            '- Brina\'s grandfather reached the Sunken Hall and joined the Pale Choir when he gave his breath to refill the lantern. Clues: his scarf on the causeway, his voice among the choir, Osric\'s guilt.',
            '- The lantern oil is no longer fish oil but the memories of those who tend it. Osric has forgotten his own name more than once. Clues: Osric\'s gaps, Saelith\'s warnings, the empty journal.',
            '- Edda Greywater broke the lantern\'s glass three winters ago, hoping the dead would leave. Clues: a shard in her hearth, her fear of the light, the children\'s rhyme.'
          ].join('\n')
        },
        {
          key: 'twists',
          title: 'Twists',
          gmOnly: true,
          text: [
            '- The light the wanderer follows on the first night is not the Last Lantern but a lure of the Pale Choir.',
            '- Hask is the grandfather\'s estranged son and Brina\'s father, come back to find the old man for reasons of his own.',
            '- Osric dies before the wanderer can refuse, and the lantern passes to whoever holds it last.'
          ].join('\n')
        },
        {
          key: 'season',
          title: 'Season',
          text: 'Deep winter, the darkest weeks of the year. Daylight lasts barely six hours, the ice is thick enough to walk but cracks without warning, and storms blow in from the north for days at a time. The Long Night, when the dead walk furthest, arrives at the end of the third session.'
        },
        {
          key: 'timeline',
          title: 'Timeline',
          text: [
            '- Twenty winters ago: Osric becomes the last keeper.',
            '- Three winters ago: the lantern glass breaks; the Pale Choir first appears.',
            '- Ten days ago: Brina\'s grandfather follows the light.',
            '- Session 1: the vow, the crossing to Reedhollow.',
            '- Session 2: Greywater Stilts and the Frozen Causeway.',
            '- Session 3: the Sunken Hall on the eve of the Long Night.'
          ].join('\n')
        },
        {
          key: 'playerKnowledge',
          title: 'What the group knows',
          text: 'Hollowmere was once a thriving marsh country, abandoned over the last generation. Folk in the hills say a light still burns there in winter and that it is bad luck to follow it. The wanderer has come to Marrow Ferry with little food and a hard winter ahead.'
        },
        {
          key: 'oracle-questions',
          title: 'Questions for the oracles',
          text: [
            '- Who keeps the lantern burning, and what did they sacrifice to do it?',
            '- What does the marsh want in return for safe passage?',
            '- Who in the stilt villages still remembers the old vow, and are they glad or afraid of it?',
            '- What waits under the ice at the Frozen Causeway?',
            '- What did the Pale Choir sing before they were lost?',
            '- Is Brina\'s grandfather still himself?'
          ].join('\n')
        }
      ]
    }
  }
})
