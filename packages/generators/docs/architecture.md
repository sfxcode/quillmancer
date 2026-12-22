# Architecture

The package has two layers:

1. **The engine** – randomness, dice, tables, ids, and the contract between a generator and a ruleset.
2. **Generators and building blocks** – the draws of names, places, weather, traps, loot and more. Generators read
   their data from a ruleset by capability; building blocks take their rules as an argument.

A game system lives entirely in its ruleset: names, catalogues, chances, tables and texts. The package knows none.

## Randomness (`random.ts`)

- `type Rng = () => number` – a number in [0, 1), like `Math.random`.
- `createRng(seed)` – mulberry32; a text seed goes through `seedFrom` (FNV-1a), so `'Ashby'` is a seed too.
- Every function takes the rng as a parameter and draws in a documented, fixed order. Some draw on purpose even
  when the result is already decided (`rollFeatures` with `drawAlways`), so that a user's choice does not shift the
  draws that follow.
- Nothing in the package calls `Math.random`, except `randomIds` and `nextId` outside a seeded run (ids only).

### The seed contract

> Same seed + same input + same ruleset version → same output.

- A ruleset's `version` is part of the contract: change it when data or rules change results for the same seed.
- Refactorings never change results. The host keeps golden snapshots of every generator (see
  [testing.md](testing.md)), recorded **before** any code moves.

## Dice and tables (`dice.ts`, `table.ts`)

- `parseDice('2d6+1')` → `{ count: 2, sides: 6, bonus: 1 }`; `d%` is `d100`; a ruleset adds die letters through
  `dice: { letters: ['w'] }` (`3W6`). Limits: `DICE_LIMITS` (20 dice, 1000 sides).
- `diceDistribution` gives exact probabilities (used by `rowChance` to show "17 %" next to a row).
- Tables are rows with `from`–`to`. `checkRows` reports findings as codes – `notInteger`, `reversed`, `outOfRange`,
  `overlap`, `gaps` – that the caller words in its language. `rangesByWeight` builds rows from weights.
- `checkChainTables(tables, { dice? })` checks chain tables without rolling them: `unknownTable` (a follow-up names a table
  that does not exist, which `chainRoller` skips silently), `invalidDice`, `invalidCount` and `rows` (a `checkRows` finding
  with the table's `source`).

## Generators and rulesets (`generator.ts`)

```ts
interface Ruleset<P = Record<string, unknown>> { id: string, version: string, dice?: DiceOptions, provides: P }

interface Generator<I, O> {
  id: string
  needs: readonly string[]                              // capabilities the ruleset must provide
  generate: (input: I, context: GeneratorContext) => O
}

interface GeneratorContext { rng: Rng, ids: IdSource, ruleset: Ruleset, use: (capability) => value }
```

`runGenerator(generator, input, { ruleset, seed?, rng?, ids? })`:

1. Checks `generator.needs` against `ruleset.provides`; anything missing throws `MissingCapabilityError`
   (generator id, ruleset id, the missing names).
2. Uses the caller's `rng` (to chain generators on one stream) or creates one from `seed` (random seed if neither).
3. Sets up ids (below) and calls `generate`. `use(name)` returns `ruleset.provides[name]` – only for declared
   capabilities, so `needs` is always complete.

Capabilities are plain names with dots (`catalog.items`, `settlement.types`). The shapes this package knows are
listed in [rulesets.md](rulesets.md); a ruleset may provide any others for its own generators.

## Ids (`ids.ts`)

Generated things carry ids (a room, a trap, an item). They must be stable when a seed is: a preview and what is
saved later should be identical.

- `seededIds(rng)` and `randomIds()` are id sources (8 characters of `0-9a-z`).
- `runGenerator` gives each run an id source: the one passed in, or one seeded from `seed` **on its own stream**
  (`seed#ids`), so taking ids never shifts the draws of the result; a nested run without a seed inherits the outer
  run's ids.
- `nextId()` returns an id from the run in progress (`withIds` scopes it; runs are synchronous, so one scope at a
  time is enough). Host code deep inside a generator calls `nextId()` instead of threading an id source through
  every function. Outside a seeded run it falls back to one `Math.random` draw per id.

## The registry (`registry.ts`)

```ts
const registry = createRegistry([personNameGenerator, ...PLACE_GENERATORS])
registry.register(myGenerator)            // chainable; a duplicate id throws
registry.list()                           // ids in registration order
registry.runnable(ruleset)                // ids whose needs the ruleset provides
registry.run<O>('place.shop', input, { ruleset, seed })   // UnknownGeneratorError for an unknown id
```

A composite generator (a whole campaign, "what is in this place?") calls the generators it combines by name and
passes its own `rng`, so its results stay exactly what direct calls would give. Hosts that care about bundle size
can keep several small registries (one per area of their application) instead of one with everything.

## Built-in generators

| Id | Needs | Output |
|---|---|---|
| `names.person` | `names` | `{ name, gender, style }` |
| `place.settlement` | `names`, `settlement.types`, `settlement.features` | name, population, features with descriptions, leader |
| `place.shop` | `names`, `catalog.items`, `shop.kinds` | keeper and the day's stock with prices |
| `place.inn` | `names`, `inn.signs`, `catalog.items` | sign, keeper, guests, what is served |

They are deliberately small: a real system composes far more (buildings, people with attributes, possessions).
Those compositions belong to the system; the package gives them the mechanisms (see
[building-blocks.md](building-blocks.md)).

## Conformance (`conformance.ts`)

`checkConformance(ruleset, generators, samples)` checks a ruleset's data for the known capabilities and runs every
generator with sample inputs under several seeds. Details in [rulesets.md](rulesets.md#conformance).

## What stays out

- **System rules as code** – how a castle is garrisoned, which goods a country trades. Moving them would only
  relocate one system's rules into a neutral package.
- **Language handling** – sentence surgery, inflections, wording. Hosts build texts; the package decides which ones.
- **Async and I/O** – generators are synchronous, pure functions of input, ruleset and rng.
