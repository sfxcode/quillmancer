import { SRD_EXTENSION } from '@sfxcode/quillmancer-ruleset-srd'

// A second finished idea for the SRD demo: a one-shot in the mountains, different in tone and shape from Saltmere
export const kestrelPassIdea = {
  id: 'srd-kestrel',
  patch: {
    title: 'The Ninth Lantern of Kestrel Pass',
    premise: 'A blizzard traps the party and a handful of strangers in a stone waystation at the top of Kestrel Pass. The beacon on the ruined tower above has gone dark, the lanterns along the road are dying one by one, and each night someone vanishes from a locked room. Before the last lantern fails, the party must find out who is taking the sleepers, and why.',
    tone: ['tense', 'claustrophobic', 'mysterious'],
    setting: 'Kestrel Waystation, a stone inn at the top of Kestrel Pass on the Salt Road, buried in a four-day blizzard. Eight iron lantern posts climb the road from the valley to the gate, and a half-collapsed tower on the crag above holds the Ninth Lantern',
    levelFrom: 3,
    levelTo: 4,
    groupSize: 4,
    sessions: 1,
    hoursFrom: 3,
    hoursTo: 4,
    detail: 'normal',
    lethality: 'normal',
    reward: 'normal',
    wantedCreatures: [
      { name: 'Wolf', role: 'a starving pack the storm has driven to the waystation walls; they follow the keeper\'s cold', count: 6 },
      { name: 'Bandit', role: 'deserters posing as hired guards of a salt trader', count: 3 },
      { name: 'Bandit Captain', role: 'Captain Verra Holt, who leads the deserters and wants the garrison pay in the cellar strongbox' },
      { name: 'Giant Spider', role: 'a brood-mother and her brood nesting in the old tunnel and the collapsed tower', count: 3 },
      { name: 'Wight', role: 'Keeper Osric Dane, the first lantern keeper, who died on the tower stair forty winters ago and is still bound by his oath' }
    ],
    fixedNames: [
      'Kestrel Pass',
      'Kestrel Waystation',
      'Keeper Osric Dane',
      'Captain Verra Holt',
      'Marta Finch',
      'Tobin Ashe',
      'Sister Ilka',
      'Jory Kell',
      'Hobb Larrow',
      'The Ninth Lantern',
      'The Salt Road'
    ],
    extensions: {
      [SRD_EXTENSION]: { settlement: 'hamlet', danger: 'moderate', magicItems: true }
    }
  },
  blocks: [
    {
      key: 'plot',
      title: 'Plot',
      text: [
        '1. The party climbs the Salt Road at dusk past six dark lantern posts and reaches Kestrel Waystation as the blizzard closes the pass behind them. Marta Finch, the innkeeper, offers them 100 gp to find Jory Kell and Hobb Larrow, who vanished from locked rooms on the last two nights.',
        '2. In the evening the party questions the stranded guests, searches the empty rooms and finds frost inside the locks and scratches on the cellar strongbox. Fetching wood brings the wolves down on the woodshed, where something warm glows under the logs.',
        '3. On the first night someone comes up through the cellar for whoever sleeps apart from the hearth. At midnight the seventh lantern goes out. Unless the party stops it, Tobin Ashe, the courier, is gone by morning, and the deserters use the alarm to try the strongbox.',
        '4. On the second day the party exposes Captain Verra Holt and her deserters, hears her bargain, follows the frozen footprints through the old tunnel and learns from the logbook and the posts how the Ninth Lantern must be lit.',
        '5. On the second night, before the eighth lantern dies at midnight, they carry its flame up to the collapsed tower, fight past the wolves and the spider brood and face Keeper Osric Dane on the lantern gallery.',
        '6. The ending depends on the oath: relight the lantern and let the keeper rest, destroy him and leave the road without a keeper, or accept his bargain and let a living hand take up the oath.'
      ].join('\n')
    },
    {
      key: 'places',
      title: 'Key places',
      text: [
        '- The Salt Road: the caravan road up Kestrel Pass. Eight iron posts carved with their numbers, one to eight from the valley up, carry storm lanterns that burn without oil while the Ninth Lantern burns.',
        '- Kestrel Waystation: thick stone walls, shuttered windows, a stable and a woodshed in a walled yard. The eighth lantern hangs at the gate.',
        '- The common room: one long hall around a great hearth, smoky and crowded. The guest rooms open off a cold corridor behind it.',
        '- The cellar: salt barrels, cold stores, the iron strongbox and a barred hatch to the old tunnel that everyone believes collapsed long ago.',
        '- The old tunnel: a low, icy passage up through the rock to the foot of the tower, recently cleared by someone who did not use a shovel. Webs thicken towards the far end.',
        '- The collapsed tower: a broken shell on the crag above the waystation. A stair winds up the inside wall to the lantern gallery, open to the storm.',
        '- The Ninth Lantern: a great brass beacon on the gallery that shows the valley the pass is kept. Its brass heart, the vessel that holds the flame, is missing.'
      ].join('\n')
    },
    {
      key: 'background',
      title: 'Background',
      gmOnly: true,
      text: 'Forty winters ago Keeper Osric Dane swore the keeper\'s oath: "No traveller lost on the Salt Road while I keep the light." In a blizzard the Ninth Lantern blew out while a salt caravan was still on the road. He climbed the tower stair to relight it and froze there; the caravan was lost below. The oath would not let him go. His successors kept the lantern lit, and as long as it burned he slept under the tower. Six days ago Captain Verra Holt and four deserters from the valley garrison arrived posing as a salt trader and her guards, following Tobin Ashe, a courier who lodged the garrison pay in the waystation strongbox. Two nights ago one of them, Jory Kell, climbed the tower and pried out the brass heart of the Ninth Lantern to sell it, then hid it in the woodshed. The lantern went dark, the keeper woke, and the road lanterns began to die from the valley upwards. Now the keeper walks every night, opens the doors with his old iron keys and carries those who sleep away from the fire through the old tunnel to the tower, where he lays them in a frozen sleep to keep them off the road. When the eighth lantern dies the road is fully dark, the sleepers in the tower will not wake again, and the keeper will come for everyone.'
    },
    {
      key: 'opponents',
      title: 'Opponents',
      text: [
        '- Keeper Osric Dane: a wight bound to his oath. He is not cruel; he is cold, tired and certain he is saving the travellers. He speaks little and remembers every name in his old logbook.',
        '- Captain Verra Holt and the deserters: three bandits and their captain, posing as a salt trader and her guards. They did not take anyone, but they let the disappearances cover their search for the garrison pay, and they think one of the guests killed Jory Kell.',
        '- The spider brood: a giant spider brood-mother and her young, nesting in the warm stone where the tunnel meets the tower.',
        '- The wolves: a starving pack that follows the keeper\'s cold to the walls and attacks anyone alone in the yard.'
      ].join('\n')
    },
    {
      key: 'goal',
      title: 'Goal',
      text: 'Light the Ninth Lantern before the eighth lantern dies at midnight on the second night. The party succeeds when the beacon burns and no one else vanishes. A full success also wakes the sleepers in the tower, returns the garrison pay to its owners and gives Keeper Osric Dane his rest.'
    },
    {
      key: 'people',
      title: 'Key people',
      text: [
        '- Marta Finch: innkeeper, practical and afraid. She keeps the logbook her predecessors started and lights the hearth every night, but she has never read its oldest pages. She wants her guests alive and her waystation open.',
        '- Captain Verra Holt: charming, quick and ruthless. Poses as a salt trader. Wants the garrison pay and a way down the pass before a patrol comes up. Will deal honestly if dealing is cheaper than fighting.',
        '- Tobin Ashe: a young courier who wears the strongbox key on a cord around his neck and sleeps alone behind a locked door because he trusts no one. He has seen one of the guards wear a garrison brand.',
        '- Sister Ilka: an elderly pilgrim who prays at the shutters facing the tower every night. She has heard the keeper\'s footsteps and thinks they are a saint\'s. A red herring and a witness.',
        '- Jory Kell and Hobb Larrow: the two missing. Jory was Verra\'s fourth man and the thief; Hobb was a pedlar who slept in the side room by the cellar stairs.',
        '- A family of salt carters with two children, who sleep by the hearth and are the next to go if the eighth lantern dies.'
      ].join('\n')
    },
    {
      key: 'rewards',
      title: 'Rewards',
      text: 'Besides payment, the party earns a standing welcome at Kestrel Waystation and the thanks of the valley garrison if the pay comes home. A party that lets the keeper rest hears his last words, a warning about the next storm on the Salt Road, a hook for later. The garrison will want to know where Captain Verra Holt went.'
    },
    {
      key: 'secrets',
      title: 'Secrets',
      gmOnly: true,
      text: [
        '- Keeper Osric Dane takes the sleepers through the old tunnel. Clues: frost inside the locks of rooms opened with a key no one has, a line in the logbook saying the first keeper\'s iron keys were lost with him, frozen bootprints in the cellar dust that lead to the barred hatch and end there.',
        '- The missing are alive in a frozen sleep in the tower. Clues: they left their boots and cloaks behind, Sister Ilka saw a tall figure carry someone "gently, like a child" towards the tower, Hobb Larrow\'s pipe lies in the tunnel unbroken, dropped by a sleeper, not lost in a struggle.',
        '- Jory Kell stole the brass heart of the Ninth Lantern and hid it before he was taken. Clues: soot and web on Jory\'s spare boots in the guards\' room, a single line of old tracks to the woodshed, the heart\'s faint glow under the logs at night.',
        '- Captain Verra Holt and her men are garrison deserters after the pay in the strongbox. Clues: the garrison brand on a guard\'s forearm, fresh scratches on the strongbox lock, Tobin Ashe\'s stolen courier seal in the captain\'s saddlebag.',
        '- The Ninth Lantern lights only with its brass heart in place and a flame carried by a living hand from the eighth lantern. Clues: the keeper\'s oath in the logbook, the carved numbers on the posts, Keeper Osric Dane himself if spoken to calmly.'
      ].join('\n')
    },
    {
      key: 'twists',
      title: 'Twists',
      gmOnly: true,
      text: [
        '- The first one taken was the thief. Captain Verra Holt believes a guest murdered Jory Kell, and she turns ugly when she learns he started all this.',
        '- If Tobin Ashe is taken on the first night, the strongbox key goes with him to the tower. The captain offers a truce: her blades against the wolves in exchange for the key.',
        '- The storm is the keeper\'s: it breaks within the hour once the Ninth Lantern burns again.',
        '- The keeper offers a bargain: he will wake the sleepers and rest if a living hand swears his oath and keeps the light. Marta Finch will offer to do it if no one else does.'
      ].join('\n')
    },
    {
      key: 'season',
      title: 'Season',
      text: 'Deep winter. The blizzard is four days old, the nights are fourteen hours long and the snow is chest-deep beyond the yard. No patrol can climb the pass until the storm breaks, and it breaks only when the Ninth Lantern burns.'
    },
    {
      key: 'timeline',
      title: 'Timeline',
      text: [
        '- Forty winters ago: Keeper Osric Dane dies on the tower stair; a salt caravan is lost on the road.',
        '- Six days ago: Tobin Ashe lodges the garrison pay in the strongbox. Captain Verra Holt and four deserters arrive behind him.',
        '- Four days ago: the blizzard closes the pass.',
        '- Two nights ago: Jory Kell steals the brass heart. The Ninth Lantern goes dark, the keeper wakes and takes Jory.',
        '- Last night: Hobb Larrow vanishes from the side room. Only the seventh and eighth lanterns still burn.',
        '- Day 1, dusk: the party arrives.',
        '- Night 1: the keeper comes for whoever sleeps apart from the hearth, Tobin Ashe unless the party prevents it. The seventh lantern dies at midnight. The deserters try the strongbox.',
        '- Night 2: the eighth lantern dies at midnight. If the Ninth Lantern is not lit by then, the sleepers in the tower never wake and the keeper comes into the common room for everyone.'
      ].join('\n')
    },
    {
      key: 'playerKnowledge',
      title: 'What the group knows',
      text: 'The party is crossing Kestrel Pass on the Salt Road, the only way over the mountains in winter. Carters in the valley swear that the lanterns along the pass never need oil and that the beacon on the tower above Kestrel Waystation has burned every night for forty years. A blizzard is coming down the peaks, and the waystation is the only shelter for a day in either direction.'
    },
    {
      key: 'srd-encounters',
      title: 'Key encounters',
      text: [
        '- The woodshed: four wolves rush whoever fetches wood. A short, sharp opener of 200 XP, a low challenge for the group; the wolves flee when two fall and rejoin the pack.',
        '- The night visit: Keeper Osric Dane, a wight, at a guest\'s door. Alone he is 700 XP, under the moderate budget of 900 XP at level 3. He does not fight to the end here; he withdraws into the tunnel when hurt or when a bright fire is raised against him.',
        '- The deserters: Captain Verra Holt, a bandit captain, and three bandits in the cellar or the guards\' room, 525 XP. A fair fight for the group, and one that should end in a parley, a surrender or a deal.',
        '- The old tunnel: one giant spider of the brood hunting in the webs, 200 XP, with Hobb Larrow\'s pipe and the keeper\'s footprints as the reward for pressing on.',
        '- The Ninth Lantern, the finale: Keeper Osric Dane on the lantern gallery, two giant spiders on the stair and four wolves in the tower yard. At level 3 that is 1,300 XP, hard but below the high budget of 1,600; at level 4 add a third giant spider and two more wolves for 1,600 XP against a moderate budget of 1,500. One character must carry the eighth lantern\'s flame up the stair while the others hold. When the brass heart is set and lit, the wolves scatter, the spiders retreat and the keeper stops to ask who will keep the light. Speaking his oath back to him ends the fight at any time.'
      ].join('\n')
    },
    {
      key: 'srd-rewards',
      title: 'Rewards',
      text: [
        '- Marta Finch\'s payment: 100 gp from the waystation purse.',
        '- The garrison pay in the strongbox: 250 gp in army coin. Returned, it earns a 50 gp finder\'s fee and the garrison\'s goodwill; kept, it makes the party wanted.',
        '- Captain Verra Holt\'s purse: 35 gp and a potion of healing (common).',
        '- The spider nest: the remains of a salt trader from the lost caravan, with 20 gp in old coin and a potion of climbing (common).',
        '- The lantern gallery: Keeper Osric Dane\'s hand lantern, a lantern of revealing (uncommon), given freely if he is laid to rest.'
      ].join('\n')
    }
  ]
}
