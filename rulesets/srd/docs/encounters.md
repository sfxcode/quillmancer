# Encounters on the XP budget

The ruleset provides `encounter.rules` for the engine's generator `encounter.roll`: who the party meets, spent from the
SRD's XP budget. The budget is the SRD's own table ("Combat Encounters", p. 201): XP per character by level and
difficulty, times the party's size. The creatures and their XP are the SRD's.

```ts
import { createRng, encounterGenerator, runGenerator } from '@sfxcode/quillmancer-generators'
import { createSrdRuleset, srdEncounterBudget, xpBudgetPerCharacter } from '@sfxcode/quillmancer-ruleset-srd'

// The SRD's example: a low-difficulty encounter for four level 1 characters has 50 x 4 = 200 XP
const budget = srdEncounterBudget({ level: 1, danger: 'low', partySize: 4 })
if (budget !== 200 || xpBudgetPerCharacter(5, 'high') !== 1100) throw new Error('the XP budget table')

const input = { level: 5, danger: 'moderate', partySize: 4, tags: ['undead'] } as const
const encounter = runGenerator(encounterGenerator, input, { ruleset: createSrdRuleset('en'), seed: 'crypt' })
// { id, creatures: [{ id: 'ghoul', name: 'Ghoul', count: 3, cost: 200 }, …], budget: 3000, spent: 2850,
//   reasons: ['tag:undead'], hook: 'They guard a thing they will not name.' }

if (encounter.spent! > encounter.budget! * 1.15) throw new Error('over budget')
const german = runGenerator(encounterGenerator, input, { ruleset: createSrdRuleset('de'), seed: 'crypt' })
if (german.creatures.map(c => c.id).join() !== encounter.creatures.map(c => c.id).join()) throw new Error('same seed, same creatures')
```

## How it works

- **Candidates:** a creature with at least 10 XP, at most the budget plus 15 %, and at least a thirtieth of it (a level 20
  party does not meet rats). The SRD gives no habitat for a creature, so the `place` of the input is ignored.
- **Tags:** `tags` filter by what the data has: the creature's `type` (`undead`, `dragon` …), its size (`large` …) and its
  own tags (`goblinoid`, `devil`, `dinosaur` …). A creature must have all of them; none left means the result is empty
  with the reason `none-fit`.
- **Lead:** the nearer a creature's XP is to half the budget, the likelier it leads. It takes 35 to 70 % of the budget
  in as many pieces as that buys (at most 20), the rest goes to up to three other kinds.
- **Solos:** huge and gargantuan creatures and swarms come alone and never follow.
- **Hooks:** one line from the language's list (`locales/en.ts`, `locales/de.ts`); names come from the data in the
  language, the creatures for the same seed are the same in both.

The weighting, the split of the budget and the solo rule are our own design; the table, the creatures and their XP are
the SRD's. `srd.encounter` and `srd.encounter-table` (a d100 table by challenge rating) stay as they were.
