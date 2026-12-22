# @sfxcode/quillmancer-generators

A system-neutral generator engine for roleplaying tools: seeded randomness, dice, weighted draws and tables, plus
generators that take their rules and data from a **ruleset**. The same code builds a village for any game system –
the system only supplies its names, catalogues, chances and texts.

```ts
import { NEUTRAL, runGenerator, settlementGenerator } from '@sfxcode/quillmancer-generators'

runGenerator(settlementGenerator, { type: 'village', home: 'riverland' }, { ruleset: NEUTRAL, seed: 'Ashby' })
// { name: 'Ashwick', type: 'village', population: 362,
//   features: [{ key: 'well', label: 'well', description: 'A stone well with a creaking winch.' }, …],
//   leader: { name: 'Fina Millwell', gender: 'f', style: 'riverland' } }
```

Same seed, same input, same ruleset version → the same village, every time.

> **Status:** part of the core packages of `sfxcode/quillmancer`. ES module with bundled type declarations.
> In the workspace the source is plain TypeScript (relative imports carry `.ts`, only erasable syntax), so Node with built-in
> type stripping runs it directly. Licence: MIT (see `LICENSE`).

## Concepts

- **Rng** – `() => number` in [0, 1). `createRng(seed)` gives a seeded one (mulberry32; text seeds via FNV-1a).
  Every draw goes through the rng a function receives; nothing uses `Math.random`.
- **Ruleset** – `{ id, version, dice?, provides }`. `provides` holds data and hooks by **capability** name
  (`names`, `catalog.items`, `shop.kinds` …). `version` changes whenever results for the same seed change.
- **Generator** – `{ id, needs, generate(input, context) }`. It declares the capabilities it `needs` and reads them
  with `context.use(name)`; using an undeclared one throws.
- **runGenerator** – checks the capabilities, creates the rng (from `seed`, or yours to chain generators on one
  stream) and the id source, and runs the generator.
- **Registry** – generators by id: which ones a ruleset can run, and `run(id, input, options)` by name.
- **Building blocks** – the draws behind the generators (foraging, weather, traps, loot, shop stock, attributes,
  chained tables, hearsay, …) take their rules as an argument, for rulesets that wrap them as generators of their own.

## Quick start

```ts
import { createRegistry, NEUTRAL, PLACE_GENERATORS, personNameGenerator } from '@sfxcode/quillmancer-generators'

const generators = createRegistry([personNameGenerator, ...PLACE_GENERATORS])
generators.runnable(NEUTRAL)        // ['names.person', 'place.settlement', 'place.shop', 'place.inn']
generators.run('place.inn', { guests: 2 }, { ruleset: NEUTRAL, seed: 7 })
// { name: 'The Golden Stag', keeper: { name: 'Dara Corrdotter', … }, guests: [], served: [{ name: 'stew', price: 3 }, …] }
```

Your own generator:

```ts
import { defineGenerator, pickOne, runGenerator } from '@sfxcode/quillmancer-generators'

const omen = defineGenerator<{ mood: 'good' | 'bad' }, string>({
  id: 'omen',
  needs: ['omens'],
  generate: (input, { rng, use }) => pickOne((use('omens') as Record<string, string[]>)[input.mood]!, rng)
})

const myRuleset = { id: 'my-system', version: '1', provides: { omens: { good: ['A white stag'], bad: ['A raven at noon'] } } }
runGenerator(omen, { mood: 'bad' }, { ruleset: myRuleset, seed: 42 })   // 'A raven at noon'
```

Run it with a ruleset that lacks `omens` and you get a `MissingCapabilityError` naming what is missing.

## Modules

| Module | Contents |
|---|---|
| `random` | `createRng`, `seedFrom`, `between`, `d100`, `chance`, `pick`, `pickOne`, `weighted`, `weightedBy`, `weightedByOrUndefined`, `weightedValue`, `weightedDistinct`, `shuffle`, `sample` |
| `dice` | `parseDice` (`2d6+1`, `d100`, `d%`, own letters such as `W`), `formatDice`, `rollDice`, `diceRange`, `diceDistribution` |
| `table` | `rowFor`, `rollTable`, `checkRows` (gaps, overlaps, range), `rowChance`, `rangePerResult`, `rangesByWeight` |
| `ids` | `randomIds`, `seededIds`, `nextId`, `withIds`, `currentIds` |
| `generator`, `registry` | `defineGenerator`, `runGenerator`, `missingCapabilities`, `MissingCapabilityError`, `createRegistry`, `UnknownGeneratorError` |
| `names` | `personName`, `familyName`, `placeCore`, `distinctSuggestions`, `personNameGenerator` |
| `places` | `settlementGenerator`, `shopGenerator`, `innGenerator`, `PLACE_GENERATORS` |
| `neutral` | `NEUTRAL`, `NEUTRAL_DATA`, `NEUTRAL_NAMES`, `NEUTRAL_STYLES` – a small ruleset of our own design |
| `conformance` | `checkRulesetData`, `checkGenerators`, `checkEncounterRules`, `checkNpcRules`, `checkConformance`, `validateRuleset` |
| building blocks | `forage`, `rollWeather`, `createTrap(s)`, `fillBudget`, `drawSingles`, `rollFeatures`, `splitByShares`, `drawToBudget`, `retryWhile`, `rollStock`, `bestOf`, `assignByPriority`, `meetBounds`, `chainRoller`, `checkChainTables`, `gatherHearsay`, `rollTruth`, `pickTeller`, `layersFrom`, `placeInRows`, `rollEncounter`, `rerollEncounterPart`, `encounterGenerator`, `rollNpc`, `rollNpcs`, `rerollNpcPart`, `npcGenerator`, `checkNpcRules` |

## Documentation

- [docs/architecture.md](docs/architecture.md) – the engine: rng, seed contract, context, capabilities, ids, registry.
- [docs/rulesets.md](docs/rulesets.md) – writing a ruleset: capabilities per generator, the neutral ruleset, conformance.
- [docs/building-blocks.md](docs/building-blocks.md) – every building block with its rules and an example.
- [docs/encounters.md](docs/encounters.md) – the encounter pipeline: steps, rerolls, three rulesets side by side, writing the rules.
- [docs/testing.md](docs/testing.md) – determinism, golden tests and conformance checks.
- [ruleset-srd](../../rulesets/srd/README.md) – a complete ruleset built on the engine: the SRD 5.2.1 in English and German.
- [ruleset-oracles](../../rulesets/oracles/README.md) – a ruleset of chained tables: the Ironsworn oracles, with rerolls from any step.

## For language models
[`llms.txt`](llms.txt) is the index; [`llms-full.txt`](llms-full.txt) holds this README and all docs in one file to paste
into a chat. It is generated: `pnpm exec jiti packages/generators/scripts/llms.ts` (a test fails when it is stale).

## Design rules

- System-neutral and own design: no game-system rules, world names, data or book text.
- No imports from outside the package and no dependencies; a boundary test in the host enforces this.
- Code, comments, tests and docs in English.
- Deterministic: every draw from the given rng, in a fixed order; a move or refactoring never changes a result.

## Development

Tests live in `test/` and run with Vitest (`pnpm vitest run packages/generators`). The examples in `docs/encounters.md` run as a test (`test/docs.test.ts`).
