# @sfxcode/quillmancer-ruleset-oracles

Oracle ruleset for the Quillmancer packages, built from the **oracle tables of Ironsworn** by Shawn Tomkin: a second
reference ruleset of a very different kind than the SRD 5.2.1 – no prices or creature levels, but chained tables for
names, places, characters, actions and themes.

Status: version `0.1.0`. Source pinned, the oracle tables imported and running on the engine as chain tables, with
name styles and generators.

## Documentation

- [docs/compared.md](docs/compared.md) – what this ruleset shows that the SRD 5.2.1 does not: chains, steps, rerolls.
- [docs/architecture.md](docs/architecture.md) – the import, the chain tables, "roll twice", the name styles.
- [docs/tables.md](docs/tables.md) – every table by key, with its size and rulebook page.
- [docs/npcs.md](docs/npcs.md) – NPCs from the role, goal and descriptor oracles.

The code examples here and in `docs/` run as tests (`test/docs.test.ts`).

## Sources

`sources.json` pins the data: the Datasworn package `@datasworn/ironsworn-classic` 0.0.10 (npm tarball with size,
SHA-256 and the registry's SHA-512 integrity). The tarball is not part of the repository:

```sh
node rulesets/oracles/scripts/fetch-sources.mjs
```

downloads it into `sources/` (git-ignored), stops when it differs from the pinned version and unpacks the data file.
The package is read as data only, never installed or run.

## Use

```ts
import { keptBefore, runGenerator } from '@sfxcode/quillmancer-generators'
import { characterOracleGenerator, createOraclesRuleset, settlementOracleGenerator } from '@sfxcode/quillmancer-ruleset-oracles'

const ruleset = createOraclesRuleset()
const village = runGenerator(settlementOracleGenerator, {}, { ruleset, seed: 'ironhold' })
// village.name, village.origin ("A feature of the landscape. …"), village.troubles, village.steps
const someone = runGenerator(characterOracleGenerator, { people: 'elf' }, { ruleset, seed: 'stranger' })
// Roll again from the goal on, keeping the role
const other = runGenerator(characterOracleGenerator, { people: 'elf', fixed: keptBefore(someone.steps, 1) }, { ruleset, seed: 'again' })
```

The ruleset provides `oracles.tables` (the oracle tables as the engine's chain tables) and `names` (name styles for
Ironlanders, elves, giants, varou and trolls; the engine's `names.person` runs on it). Generators: `oracles.roll` (any
table by key), `oracles.ask` (yes or no by the odds), `oracles.spark` (action and theme), `oracles.settlement`,
`oracles.character` and `oracles.place`. Every result lists its steps (table, roll, text); `fixed` with
`keptBefore(steps, index)` rolls again from a step. A "roll twice" row rolls its table twice below that row's band.

## Data

`node rulesets/oracles/scripts/import.ts` writes `data/oracles.json` from the pinned package: 35 tables
(1,067 rows) by key, as plain text, each with its rulebook page. Only tables marked CC BY 4.0 are taken; the import
stops on any other licence. Family names, the noble form and place names of the name styles are our own design over
the quick settlement name parts; Ironsworn gives people one name.

## Licence

- Code: MIT (see [LICENSE](LICENSE)).
- Data: CC-BY-4.0. The publisher makes the Ironsworn oracle tables available under CC BY 4.0, also for commercial
  works ([licence page](https://tomkinpress.com/pages/licensing)); every use carries the credit text in
  [ATTRIBUTION.md](ATTRIBUTION.md), exported as `ORACLES_ATTRIBUTION`.
- Only the oracle tables. The rulebook text and the parts of the data under the non-commercial licence (CC BY-NC-SA
  4.0: atlas, NPCs, setting truths) are not used.

## Languages

English. Ironsworn has no licensed German edition of its oracles, so the package ships no German table text; any
German words of our own would go into `src/locales/de.ts` like in the other packages.

## Design rules

- Only the game's CC BY 4.0 oracle tables, word for word; the import refuses any other licence.
- What the tables lack (family names, noble forms, place names for the name styles) is our own design, kept in
  `src/names.ts`.
- Imports only the generator engine (peer dependency); a boundary test in the host enforces this.
- Code, comments, tests and docs in English.
- Deterministic like the engine: every roll from the given rng, every result with its steps.

## Development

Tests live in `test/` and run with Vitest (`pnpm vitest run rulesets/oracles`). The import
(`scripts/import.ts`) needs the pinned package from `scripts/fetch-sources.mjs`; the data it writes is committed, so
the tests do not.
