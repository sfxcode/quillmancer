# Encounters

`encounter.roll` answers "who does the party meet here?" for any ruleset that provides `encounter.rules`. The engine owns
the order of the steps and the draws; the ruleset owns what a candidate is, what it weighs, what it costs and how many
come. The building block is described in [building-blocks.md](building-blocks.md#encounters-encountersts); this page shows
how the pieces fit and how three real rulesets use them.

```ts
import { createRng, encounterGenerator, NEUTRAL, rerollEncounterPart, rollEncounter, NEUTRAL_ENCOUNTERS, runGenerator } from '@sfxcode/quillmancer-generators'

const input = { level: 3, danger: 'moderate', partySize: 4, place: 'woods' } as const

// As a generator of a run: ids come from the run, the seed fixes everything
const encounter = runGenerator(encounterGenerator, input, { ruleset: NEUTRAL, seed: 'ash-road' })
// { id, creatures: [{ id, name, count, cost }, …], budget: 120, spent: 118, reasons: ['level-match'], hook: '…' }

if (encounter.spent! > encounter.budget! * 1.15) throw new Error('over budget')
if (JSON.stringify(runGenerator(encounterGenerator, input, { ruleset: NEUTRAL, seed: 'ash-road' })) !== JSON.stringify(encounter)) throw new Error('same seed, same encounter')

// As a plain function on your own rng; rerolls keep the other parts
const own = rollEncounter(input, NEUTRAL_ENCOUNTERS, createRng(7), { id: 'e1' })
const other = rerollEncounterPart(own, 'creature', input, NEUTRAL_ENCOUNTERS, createRng(8))
if (other.id !== own.id || other.creatures.slice(1).map(c => c.id).join() !== own.creatures.slice(1).map(c => c.id).join()) throw new Error('a reroll keeps the rest')
```

## What the pipeline does

1. **Candidates:** `rules.candidates(input)`. Empty means an empty encounter with the reason `none-fit`; with a budget,
   candidates that cost more than the budget plus the tolerance are dropped, and none left means `over-budget`.
2. **Lead:** one candidate by `weight`.
3. **Count:** `rules.count`, at least one, and with a budget at most what fits (default tolerance 15 %).
4. **Followers:** with a budget, up to three more kinds through `drawToBudget` for what is left, never the same kind twice;
   a `solo` never follows and has no followers, a `leader` brings `follower` kinds only. Without a budget only a leader
   brings one kind of follower.
5. **Hook:** one draw, also when there are no hooks (the creatures of two rulesets with and without hooks stay the same).

Rerolls (`'creature'`, `'count'`, `'hook'`) keep the id, the other parts and the budget; a creature that is not among the
candidates any more (another input) leaves the encounter as it is. Everything is plain data: `reasons` are codes, not
sentences, for hints and prompts.

## Three rulesets, three ways to say "how many"

| | Neutral (own design) | SRD 5.2.1 | Dice system (private) |
|---|---|---|---|
| Creature unit | invented threat points (10 × level) | XP of the stat block | none |
| Budget | party size × level × 10 × danger share | the SRD's XP budget per character (p. 201) × party size | none |
| Count | dice of the creature's group, clamped to the room | 35–70 % of the room, as many as that buys (at most 20) | the group dice of the creature's category (`1W6+1` packs, `1W6` herds, one for big beasts) |
| Place | places of the creature | ignored: the SRD has no habitat; `tags` filter by type, size and own tags | terrain words of the bestiary, widening grade window, natives of a country three times as likely |
| Danger | share of the budget (0.5, 1, 1.5) | the SRD's low, moderate and high column | moves the target grade (−1, 0, +2) |
| Roles | leader, follower, solo | huge creatures and swarms are solo | none |
| Typical result (level 5, moderate, party of four) | about four kinds, ten creatures | about three kinds, six creatures | one kind, about three creatures |

The last row is measured on 200 seeds of each rule object (the neutral and the dice-system fixture catalogue are small; the
SRD has 179 candidates for this input). The oracles ruleset does not take part: it has no creatures and no levels, and its
character and turning-point tables already answer "something happens" (`oracles.character`, `oracles.roll`).

## Writing the rules of your own system

- A budget system gives `cost` and `budget`; a dice system gives `count` and leaves both out. Give both or neither: `cost`
  without `budget` is ignored.
- Keep `weight` positive for what may be drawn; a weight of zero removes a candidate.
- Widen the window in `candidates` when too few fit (a grade-based dice system does); the engine never widens it.
- Return codes in `reasons` (`native`, `level-window`), not text, so the host words them in its language.
- Let `describe` return the id your catalogue uses for a `creature:` ref; the ruleset's story extension turns the result into
  a draft entry (see the SRD ruleset's `encounterToStory`).
- `checkConformance(ruleset, [encounterGenerator], { 'encounter.roll': inputs })` checks the rules on your sample inputs: whole
  counts of at least one, creatures from the candidates, the budget kept, the same seed the same result.
