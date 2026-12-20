# NPCs from the oracles

The ruleset provides `npc.rules` for the engine's generator `npc.roll`, built from three Ironsworn oracles: the role
(`character-role`), the goal (`character-goal`) and the descriptor (`character-descriptor`). Names come from the name
oracles by people (`ironlander`, `elf`, `giant`, `varou`, `troll`).

```ts
import { npcGenerator, runGenerator } from '@sfxcode/quillmancer-generators'
import { createOraclesRuleset, ORACLE_NPCS } from '@sfxcode/quillmancer-ruleset-oracles'

const npc = runGenerator(npcGenerator, { people: 'elf', traitCount: 2 }, { ruleset: createOraclesRuleset(), seed: 'wayfarer' })
// { id, name, gender, style: 'elf', role: { id: 'guide', text: 'Guide' }, traits: [{ id: 'wary', text: 'Wary' }, …],
//   want: { id: 'find-a-person', text: 'Find a person' }, reasons: [] }

if (npc.style !== 'elf' || npc.secret || npc.statBlock) throw new Error('an oracle NPC has a name style and no secret or stat block')
if (!ORACLE_NPCS.roles({}).some(r => r.id === npc.role.id)) throw new Error('a role of the oracle')
```

## How it works

- **Odds:** a d100 row weighs its range width, so the engine's pipeline rolls the tables with the odds of the dice (a
  warrior, rows 5 wide, comes five times in a hundred).
- **Ids:** the id is the row's text in lower case with dashes (`hot-tempered`, `find-a-person`).
- **"Roll twice":** the goal oracle's row of that name is left out; an NPC has one want.
- **Opposed descriptors:** the oracle has words that say the opposite (Passive and Active, Generous and Stingy). A list of
  our own, `OPPOSED_DESCRIPTORS`, keeps such a pair out of one NPC.
- **What is missing:** no secret, no hook and no stat block, because the oracles have nothing of that kind. The older
  `oracles.character` generator stays for rolling the same tables as a chain with rerolls from a step.
- **Rank:** the oracles give no rank; a few roles are set by us (a leader is noble, a trader or priest middle, a vagrant or
  outcast unfree), the rest are common folk.
