# Building blocks

The draws behind generators, with their rules passed in. Each one draws from the rng it is given, in a fixed order;
the data, chances and texts are the caller's. All examples run as written (`rng = createRng('demo')`).

## Random helpers (`random.ts`)

| Function | What it does |
|---|---|
| `between(min, max, rng)` | a whole number in [min, max], either order of the bounds |
| `d100(rng)` | 1 to 100 |
| `chance(p, rng)` | true with probability p |
| `pick(list, rng)` / `pickOne(list, rng)` | one element; `pick` gives undefined for an empty list, `pickOne` throws |
| `weighted(list, rng)` / `weightedBy(list, weightOf, rng)` | one element by weight (`weight`, default 1); weights ≤ 0 or not a number never win |
| `weightedValue(list, rng)` | a value of `{ value, weight }`; weights ≤ 0 never win; no positive weight → even pick |
| `weightedDistinct(list, n, rng)` | up to n different values by weight, without putting back |
| `shuffle(list, rng)` / `sample(list, n, rng)` | a shuffled copy / n different elements |

## Tables (`table.ts`)

```ts
const rows = rangesByWeight([3, 1, 1])                  // [{ from: 1, to: 60 }, { from: 61, to: 80 }, { from: 81, to: 100 }]
rangesByWeight(weights, { size: 20, minimum: 2 })       // a d20 table, every row at least 2 wide
// rowFor(rows, n) returns the first matching row when rows overlap; checkRows reports the overlap.
// rangesByWeight throws a RangeError for a size or minimum below 1 or rows that cannot fit (rows × minimum > size).
rollTable(myRows, parseDice('d100')!, rng)              // { result, row }
checkRows([{ from: 1, to: 50 }, { from: 60, to: 100 }], parseDice('d100'))
// [{ code: 'gaps', gaps: [{ from: 51, to: 59 }] }]
```

## Composition (`composition.ts`)

- `rollFeatures(keys, chanceOf, rng, { only, skip, drawAlways })` – which features a place has, one chance each.
  `only` forces a choice, `skip` excludes what is there; `drawAlways` keeps drawing for decided keys so the draws
  after it do not depend on the choice.
- `splitByShares(total, parts, rng, { jitter = 0.2, minUnit = 2 })` – a total split into units by `share`, each
  share varied by ±jitter; units below `minUnit` join the largest.
- `drawToBudget(sources, options, rng)` – fills things up to a budget from weighted sources. Stops within
  `tolerance` below the budget, never goes more than `tolerance` above, at most `maxItems` and `attempts` draws;
  `accept` rejects duplicates, `onTake` marks a taken one.
- `retryWhile(value, taken, again, attempts)` – tries again while a value is taken (a name already used).

## Shop stock (`stock.ts`)

```ts
rollStock(candidates, { chanceOf: c => c.chance, target: 6, minimum: 2, capped: c => !!c.rare, cap: 1 }, rng)
```

Every candidate is rolled against its chance (d100 at or under it), the hits are shuffled, the capped class keeps
at most `cap` pieces, the shop shows up to `target`; below `minimum` it is filled with the likeliest of the rest
(never with capped ones). `locked` counts places already taken.

## Attributes (`attributes.ts`)

- `bestOf(roll, n, rng)` – the best of n rolls.
- `assignByPriority(values, priority, maxOf)` – the rolls best first onto the attributes in priority order, each
  under its maximum.
- `meetBounds(values, keys, boundsOf, roll, rng, { attempts, locked })` – values below their minimum are rolled again a few
  times, then lifted; returns `{ values, adjusted }` (`locked` keys are left alone).

## Names (`names.ts`)

`personName(input, rules, rng)`, `familyName(style, rng)`, `placeCore(style, rng)` and
`distinctSuggestions(create, count)` (several different suggestions at once). See [rulesets.md](rulesets.md) for
`NameRules` and `NameStyle`.

## Foraging (`foraging.ts`)

```ts
forage(candidates, outcome, hours, { yieldDie, poisonous, topChance: { great, critical }, maxHours }, rng)
// { kind: 'nothingHere' | 'failure' | 'fumbled' | 'found', hours, finds: [{ item, amount, mistakenFor? }] }
```

One draw per hour among `candidates` (`{ item, weight, chance, topTier }`); a critical success searches twice per
hour and doubles the yield; a fumble may bring home a poisonous look-alike (`mistakenFor`); top-tier items are only
found by one extra draw after a great or critical success. `outcome` is the result of the searcher's skill roll in
your system: `fumble`, `failure`, `success`, `great`, `critical`.

## Weather (`weather.ts`)

```ts
rollWeather(zone, season, yesterday, { aspects, band, modifier, adjust }, rng)
```

One d100 per aspect in `aspects` order, looked up in a percentile band (`[['cold', 30], ['mild', 80], ['warm', 100]]`,
see `lookupPercent`). `modifier` shifts a roll by yesterday's weather, `adjust` corrects a value by the aspects rolled
so far today – so days follow each other plausibly.

## Traps (`traps.ts`)

```ts
createTrap(input, rules, rng, type?)    // createTraps(input, rules, rng, count)
```

Steps: a type that fits the input (`candidates`, by weight), a trigger (`triggers`), values scaled to the input
(`scale`), a hint – always for a deadly trap, else at `hintShare` (default 0.5), a warning at `warningShare` (0.6)
or a way out – and a last touch (`finish`, e.g. an old trap that may fail). The trap's shape is entirely yours
(`TrapRules<T, I, K, G>`: trap, input, type key, trigger).

## Loot (`loot.ts`)

- `priceOf(item, rng)` – a price, or a draw within `price`–`priceTo`.
- `fillBudget(candidates, budget, maxFinds, rng, make)` – things laid out over a budget, several of one kind.
- `drawSingles(candidates, budget, maxFinds, rng, make)` – single pieces (magic items) within a budget.

How large the budget is and how it splits over goods, gear, magic and coins is the ruleset's.

## Chained tables (`chains.ts`)

```ts
const roller = chainRoller(tables, rng, { dice: { letters: ['w'] }, maxDepth: 8, fixed })
roller.rollNamed(tables.street)
roller.steps     // [{ title, dice, result, text, count?, source }]
roller.actions   // what the rows asked for (start a fight, show a person …), in order
```

A row may point to a follow-up table (inline, or `{ table: 'key' }`), carry a count (`'1d6'`) and actions. Named
tables may have `before` tables rolled first. `fixed` replays results of the first steps from an earlier roll
(`keptBefore(steps, index)` collects them), so the user can reroll only the end of a chain.

## Hearsay (`hearsay.ts`)

```ts
gatherHearsay(count, { sources, weightOf, local, fromSource, fromLocal, textOf, told, onTake, sourceShare }, rng)
rollTruth({ true: 0.5, half: 0.3 }, rng)                     // 'true' | 'half' | 'false'
pickTeller(people, p => p.hearsALot, p => used.get(p) ?? 0, rng, { silence: 0.2, penalty: 2 })
```

Texts come from story sources by weight (about 3 in 4 while both pools have some) or from local colour evenly, each
used once, never a text twice. The teller is chosen by weight, divided by `1 + penalty × times told`, and sometimes
nobody. The host builds the texts in `fromSource` / `fromLocal`.

## Graph layers (`graph.ts`)

```ts
layersFrom(['a', 'b', 'c', 'd'], ['a'], node => edges[node])   // Map { a → 0, b → 1, c → 1, d → 2 }
placeInRows(nodes, n => layer.get(n.id)!)                       // { columns, rows, width }
```

Breadth-first layers from the start nodes for a schematic map (rooms, roads); nodes not reached go one layer below
the deepest. No randomness.

## Encounters (`encounters.ts`)

```ts
const encounter = runGenerator(encounterGenerator, { level: 3, danger: 'moderate', partySize: 4, place: 'woods' }, { ruleset: NEUTRAL, seed: 'x' })
// { id, creatures: [{ id, name, count, cost? }], budget?, spent?, reasons: ['level-window'], hook? }
rerollEncounterPart(encounter, 'creature', input, NEUTRAL_ENCOUNTERS, rng)   // 'creature' | 'count' | 'hook'
```

Who the party meets. The ruleset provides `encounter.rules` (`EncounterRules<C>`): the candidates for the input, a
weight, optionally a `cost` per creature and a `budget` per input (both or neither), the `count` (a group dice or what
fits the room left), an optional `role` (`leader` brings followers only, `solo` comes alone and never follows) and hooks. The engine
owns the order: the lead by weight among the affordable, its count, followers through `drawToBudget` for what is left
(with a budget) or one kind of follower for a leader (without), then one draw for the hook, also without hooks.
`danger` is `low`, `moderate` or `high`; what each means is the ruleset's. An empty result has the reason `none-fit`
or `over-budget`. A reroll changes one part and keeps the rest; a lone creature never goes beyond the budget plus the
tolerance (default 15 %). `checkEncounterRules` checks the rules on sample inputs (`checkConformance` runs it for the
samples of `encounter.roll`).

## NPCs (`npcs.ts`)

```ts
const npc = runGenerator(npcGenerator, { place: 'town', traitCount: 2 }, { ruleset: NEUTRAL, seed: 'x' })
// { id, name, gender, style, role: { id, text }, traits: [{ id, text }], want, secret?, hook?, statBlock?, reasons }
rollNpcs(input, NEUTRAL_NPCS, NEUTRAL_NAMES, rng, 5, nextId)        // distinct names, spread roles
rerollNpcPart(npc, 'want', input, NEUTRAL_NPCS, NEUTRAL_NAMES, rng) // 'name' | 'role' | 'traits' | 'want' | 'secret' | 'hook' | 'statBlock'
```

A person the party meets. The ruleset provides `npc.rules` (`NpcRules`) and `names`. Roles, traits, wants and secrets are
entries: an `id` the checker and the prompt can use, the `text` a person reads (a ruleset words them per language),
an optional `weight`, `tags` and `excludes` (ids or tags the entry cannot go with: "generous" excludes "miserly"). The
engine owns the order of the draws: gender, role (one draw also when `input.role` fixes it), name from `names` with the
role's rank and archetype, distinct traits (default two, one to three; a contradicting one is set aside, so a small pool
gives fewer traits and the reason `traits-short` rather than a contradiction), want, one draw for the chance of a secret
(default 0.4) and then the secret, the stat block (an opaque reference the ruleset makes), one draw for the hook.
`input.tags` keeps the entries that carry all of them; when none does, the filter is dropped (`tags-ignored`).
`rollNpcs` keeps names distinct (a name already used is drawn again, up to 8 times) and a used role weighs
`1 / (1 + times used)`. A reroll keeps the rest; a new role redraws the want and the stat block and keeps name, traits
and secret. `checkNpcRules` checks the rules on sample inputs (`checkConformance` runs it for the samples of `npc.roll`).
