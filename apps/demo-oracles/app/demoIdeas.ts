import { createOraclesRuleset } from '@sfxcode/quillmancer-ruleset-oracles'

export const ORACLES_ID = createOraclesRuleset().id

// The first demo idea of the oracles demo: a solo journey over a frozen marsh
export const hollowmereIdea = {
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

// A second finished idea: a short, grim solo hunt with a bargain at its end, different in tone from the marsh journey
export const ashmoorIdea = {
  id: 'oracles-ashmoor',
  patch: {
    title: 'The Bone Toll of Ashmoor',
    premise: 'A lone hunter is paid to kill the toll-keeper of a rope bridge who takes one bone from every traveller, and learns at the far end that the bones are mending something in the gorge, that only one bone is still missing, and that it is the hunter\'s own.',
    tone: ['grim', 'folkloric', 'tense'],
    setting: 'Ashmoor, a narrow gorge in the Ironlands crossed by a single rope bridge, with a stone toll-house on the far rim and a village of bone-carvers on the near one, where the wind in the cleft sounds like someone counting',
    levelFrom: 1,
    levelTo: 2,
    groupSize: 1,
    sessions: 2,
    hoursFrom: 2,
    hoursTo: 3,
    detail: 'detailed',
    lethality: 'hard',
    reward: 'sparse',
    fixedNames: [
      'Ashmoor',
      'The Bone Toll',
      'Toll-keeper Hesk',
      'Odda Wren',
      'The Rope Bridge',
      'Carvers\' Row',
      'Bram Tallow',
      'The Gaunt Stair',
      'Asca',
      'The Unpaid'
    ],
    extensions: {
      [ORACLES_ID]: { peoples: ['ironlander', 'giant'] }
    }
  },
  blocks: [
    {
      key: 'plot',
      title: 'Plot',
      text: [
        '1. At Carvers\' Row, old Odda Wren counts out silver and asks the hunter to kill Toll-keeper Hesk before the new moon. She shows them the price of crossing: a jar of finger joints, cut clean by her carvers for travellers who cannot bear to let the keeper do it. Swear an iron vow to end the toll.',
        '2. Learn the toll from the near rim. The carvers live off it: they lodge stranded travellers, sell rope and salve, and take a fee for every cutting. Bram Tallow, Odda\'s apprentice, watches the hunter too closely, and something pale climbs the gorge walls at night.',
        '3. Cross the Rope Bridge. It does not sway in the wind and has never frayed. At the toll-house, Toll-keeper Hesk greets the hunter by a name no one has used since childhood, offers a fair crossing for one bone, and points at a scar on the hunter\'s hand: the toll is already owed.',
        '4. Climb down the Gaunt Stair to the gorge floor and see what the bones are for: a spine of bone rising from the dark, vertebra by vertebra, toward the underside of the bridge. One gap remains near the top.',
        '5. On the night of the new moon, when Hesk lowers the season\'s bones into the gorge, the voice of the gorge offers the bargain. Break the toll, pay the last bone, or take the keeper\'s place. Every choice has a price, and someone on the rim will pay it if the hunter does not.'
      ].join('\n')
    },
    {
      key: 'places',
      title: 'Key places',
      text: [
        '- Carvers\' Row: a single street of crooked houses on the near rim. Bone charms hang from every eave and click in the wind. The cutting-house at its end smells of tar and boiled linen.',
        '- The Rope Bridge: three hundred paces of tarred rope and grey planks over a drop no torch has ever lit to the bottom. It hums when someone crosses without paying.',
        '- The toll-house: a squat stone house on the far rim. Its walls are lined floor to ceiling with shelves of small bones, each tied with a knot of coloured thread, and Hesk\'s tally-staff leans by the door, notched along its whole length.',
        '- The Gaunt Stair: steps cut into the gorge wall below the toll-house, slick with spray, too narrow for two. Old rope rails, older handholds, and scratches that were not made by tools.',
        '- The gorge floor: a cold, dark cleft of black water and ash-grey stone, where the spine of bone rises toward the bridge and the wind never stops counting.'
      ].join('\n')
    },
    {
      key: 'background',
      title: 'Background',
      gmOnly: true,
      text: 'Long before the Ironlanders came, the giant Asca fell into the gorge and broke apart on its floor; Ashmoor is named for the grey dust of her bones, and her hunger never died. Forty years ago the old plank bridge failed and young Hesk Wren fell with it. His sister Odda climbed down after him and found him broken but breathing at the bottom. She made a bargain with the voice in the gorge: her brother\'s life and a bridge that never fails, in return for one bone from every soul who crosses, until Asca has a spine to climb by. Odda cut off her own little finger to seal it, and the gorge sent Hesk back up as its keeper, unageing and unable to leave the far rim. Carvers\' Row grew rich on the crossing, and Odda has kept the village from asking where the bones go. Now the spine is one bone short of complete, and when it is finished the bargain ends: Hesk is free to die, the bridge is no longer needed, Asca climbs out of the gorge, and the gorge claims the one who struck the bargain.'
    },
    {
      key: 'opponents',
      title: 'Opponents',
      text: [
        '- The Unpaid: the remains of those who tried to cross without paying, stripped of the bones they owed and thrown into the gorge. Long, limp, whispering things that climb the walls at night and pull at the living for what they lack.',
        '- Bram Tallow: Odda\'s apprentice cutter, quick with a knife and quicker with a lie. He believes the keeper never dies and wants to be the next one. He once sold a traveller a carved sheep\'s knuckle as a paid toll.',
        '- Toll-keeper Hesk: not a villain, but bound. He will not let anyone cross unpaid, and on the far rim he cannot be killed by iron while the bridge stands.',
        '- The gorge itself: wind that tears at the bridge, spray that freezes on the Gaunt Stair, and a voice in the dark that offers easy ways down.'
      ].join('\n')
    },
    {
      key: 'goal',
      title: 'Goal',
      text: 'Fulfil the vow to Odda Wren: end the Bone Toll by the new moon. The deeper goal is to understand the bargain before choosing how to end it, and to decide who pays the last price: the hunter, the keeper, the village or Odda herself.'
    },
    {
      key: 'people',
      title: 'Key people',
      text: [
        '- Odda Wren: head carver of Carvers\' Row, seventy winters old and missing her left little finger. Wants the toll ended before the new moon and hides that she began it.',
        '- Toll-keeper Hesk: grey-skinned, patient, courteous, still the age he was when he fell. Wants the last bone paid so that he can finally rest, and will not lie about anything the hunter asks him directly.',
        '- Bram Tallow: Odda\'s apprentice, twenty and hungry. Wants the keeper\'s place, believing it means a life without end, and will try to take the hunter\'s bone himself to win it.',
        '- Sefa Cord: a ropemaker who refuses to cut bones. Wants her son back, who tried to cross unpaid last spring and is now one of the Unpaid.',
        '- Asca: the voice in the gorge, slow and vast and almost gentle. Wants to be whole again and will bargain honestly, but never cheaply.'
      ].join('\n')
    },
    {
      key: 'rewards',
      title: 'Rewards',
      text: 'Odda\'s silver, if the hunter lives to claim it and still wants it. A carved charm from Sefa Cord that hums when something unseen is near. Hesk\'s tally-staff, which remembers every traveller who crossed and can name any one of them. The gratitude or the grudge of Carvers\' Row, depending on how the toll ends. Whatever the choice, it leaves a new vow behind: to warn the Ironlands of Asca, to free the keeper the hunter became, or to bring Odda\'s debt to its end.'
    },
    {
      key: 'secrets',
      title: 'Secrets',
      gmOnly: true,
      text: [
        '- The bones are building a spine for Asca, rising from the gorge floor toward the Rope Bridge, and it lacks a single bone. Clues: the empty knot on the toll-house shelves, the spine seen from the Gaunt Stair, Hesk\'s tally-staff with one notch never crossed out.',
        '- Odda Wren struck the bargain and paid the first bone herself. Clues: her missing little finger, the first entry in the cutting-house ledger written in her hand, the oldest bone on the toll-house shelves tied with the Wren family\'s blue thread.',
        '- The hunter owes the last bone. As a small child they were carried across the Rope Bridge in a storm, and Hesk let them pass on credit with a notch cut in their hand. Clues: the hunter\'s old scar, which matches the notches on the tally-staff, Hesk\'s greeting by their childhood name, the bridge that hums when they first step onto it.'
      ].join('\n')
    },
    {
      key: 'twists',
      title: 'Twists',
      gmOnly: true,
      text: [
        '- Toll-keeper Hesk is Odda Wren\'s younger brother. She has not crossed the Rope Bridge in forty years because she cannot bear to see him unchanged.',
        '- Odda did not hire the hunter by chance. She saw the scar, knew whose bone was missing, and wants the keeper dead before the spine can be finished, because the gorge will take her when it is.',
        '- Bram Tallow follows the hunter down the Gaunt Stair to cut the last bone from them himself, and the Unpaid follow Bram, because the sheep\'s knuckle Bram sold as a paid toll is what sent Sefa\'s son into the gorge.'
      ].join('\n')
    },
    {
      key: 'season',
      title: 'Season',
      text: 'Late autumn, the last weeks before snow closes the passes. Nights are long and frosty, the gorge wind rises after dusk, and spray freezes on the Gaunt Stair by morning. The new moon, when Hesk lowers the season\'s bones into the gorge, falls at the end of the second session.'
    },
    {
      key: 'timeline',
      title: 'Timeline',
      text: [
        '- Forty years ago: the old bridge fails, Hesk falls and Odda strikes the bargain. The Bone Toll begins.',
        '- When the hunter was a small child: they cross the Rope Bridge in a storm, unpaid, and Hesk notches their hand.',
        '- Last spring: Sefa Cord\'s son tries to cross unpaid and is taken by the gorge.',
        '- Three days ago: the hunter arrives at Carvers\' Row and Odda sees the scar.',
        '- Session 1: the vow, the cuttings, the Unpaid on the walls, and the crossing to the toll-house.',
        '- Session 2: the Gaunt Stair, the spine of bone, and the bargain on the night of the new moon.'
      ].join('\n')
    },
    {
      key: 'playerKnowledge',
      title: 'What the group knows',
      text: 'Ashmoor gorge is the only crossing for a week\'s travel in either direction, and everyone in the Ironlands knows its price: one bone, paid to the keeper on the far rim. Folk say the bridge has never broken and the keeper has never aged. The hunter has come to Carvers\' Row with winter close behind, little coin and an old scar on one hand they have never been able to explain.'
    },
    {
      key: 'oracle-questions',
      title: 'Questions for the oracles',
      text: [
        '- What does Asca want to do once she climbs out of the gorge?',
        '- Who in Carvers\' Row knows where the bones really go, and what keeps them silent?',
        '- What does the hunter remember of the night they first crossed the Rope Bridge?',
        '- What does Hesk remember of who he was before he fell?',
        '- What will the gorge accept in place of a bone, and from whom?',
        '- Does Odda Wren want to live, or only to be forgiven?'
      ].join('\n')
    }
  ]
}
