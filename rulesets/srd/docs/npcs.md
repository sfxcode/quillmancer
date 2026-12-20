# NPCs

The ruleset provides `npc.rules` for the engine's generator `npc.roll`: a person with a role, a name, traits, a want,
sometimes a secret, a hook and a stat block. The SRD has no roles, traits, wants or secrets, so these tables are our own
design: fourteen roles, twelve traits in six opposed pairs, twelve wants, six secrets and four hooks, with their words in
English and German. The stat block is an SRD creature.

```ts
import { npcGenerator, runGenerator } from '@sfxcode/quillmancer-generators'
import { createSrdRuleset, NPC_STAT_PREFIX, SRD_DATA } from '@sfxcode/quillmancer-ruleset-srd'

const input = { place: 'town', level: 5, traitCount: 2 }
const npc = runGenerator(npcGenerator, input, { ruleset: createSrdRuleset('en'), seed: 'market' })
// { id, name: 'Dorin Stoneford', gender: 'm', style: 'riverland', role: { id: 'smith', text: 'smith' },
//   traits: [{ id: 'bold', text: 'bold' }, { id: 'honest', text: 'honest' }], want: { id: 'pay-debt', text: '…' },
//   secret?: { … }, hook: '…', statBlock: 'creature:warrior-veteran', reasons: [] }

const german = runGenerator(npcGenerator, input, { ruleset: createSrdRuleset('de'), seed: 'market' })
if (german.role.id !== npc.role.id || german.traits.map(t => t.id).join() !== npc.traits.map(t => t.id).join()) throw new Error('same seed, same ids')

// The stat block is an SRD creature id: look it up in the data
const creature = SRD_DATA.creatures.find(c => c.id === npc.statBlock!.slice(NPC_STAT_PREFIX.length))
if (!creature) throw new Error('a stat block that is not an SRD creature')
```

## How it works

- **Ids and words:** the ids are the same in both languages; only the text changes. The prompt and the checker can use the
  ids, a German campaign gets German text.
- **Place:** `place` takes one of `hamlet`, `village`, `town`, `city`, `road`, `wilds`, `ruins`, `harbour`; each role lists
  where it is found. An unknown place leaves every role.
- **Traits:** two by default (`traitCount` from 1 to 3). A pair such as generous and miserly never meets in one NPC.
- **Wants:** each want suits roles with certain tags (trade, arms, crime, faith, lore, rule); a few suit everyone.
- **Stat block:** `creature:<id>`. Each role lists SRD creatures from weak to strong (a guard: `guard`, `guard-captain`; a
  scholar: `commoner`, `mage`, `archmage`). The NPC gets the strongest one whose XP is not above 1.5 times a moderate
  share of one character at `input.level` (default 1), or the weakest when none is. A scholar stays a commoner until the
  party could meet a mage.
- **Groups and rerolls:** `rollNpcs` and `rerollNpcPart` of the engine work on these rules; a new role redraws the want
  and the stat block.

## In a story

`npcToStory(npc, { ref?, place?, language? })` makes an `npc` entry of the story format: the name, a description (role,
traits, want, secret, hook in the language), a `statBlock` field `ref:creature:<name>` the SRD check accepts, and a
`lives` link to the place. `npcFacts(npcs, language)` gives one line per NPC for the prompt, so the AI writes the persons
it was given under their names.

```ts
import { npcFacts, npcToStory } from '@sfxcode/quillmancer-ruleset-srd'

const entry = npcToStory(npc, { ref: 'npc:market-smith', place: 'place:market' })
const lines = npcFacts([npc])
if (entry.type !== 'npc' || !lines[0]!.startsWith(npc.name)) throw new Error('story entry and fact line')
```
