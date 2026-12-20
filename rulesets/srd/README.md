# @sfxcode/quillmancer-ruleset-srd

Reference ruleset for the Quillmancer packages, built from the **System Reference Document 5.2.1 (SRD 5.2.1)**: a free,
complete second system next to the neutral example ruleset, with creatures, equipment, goods with prices and magic
items, in English and German.

Status: version `0.1.0`. Sources pinned, data imported, the ruleset runs the engine's generators in English and German,
and the story-format extension checks AI-written campaigns against the SRD.

## Documentation

- [docs/walkthrough.md](docs/walkthrough.md) – from idea to checked campaign: all four packages together, step by step.
- [docs/architecture.md](docs/architecture.md) – the import, the pairing of the editions, the ruleset and the extension.
- [docs/encounters.md](docs/encounters.md) – encounters on the SRD's XP budget, filtered by tags.
- [docs/npcs.md](docs/npcs.md) – NPCs with a role, traits, a want and an SRD creature as stat block.
- [docs/data.md](docs/data.md) – what each kind of entry holds, units, and what is not imported.

The code examples here and in `docs/` run as tests (`test/docs.test.ts`).

## Sources

`sources.json` pins both editions: download address, publication date, page count, size and SHA-256. The PDFs are not
part of the repository:

```sh
node rulesets/srd/scripts/fetch-sources.mjs
```

downloads them into `sources/` (git-ignored) and stops when a file differs from the pinned version.

## Use

```ts
import { runGenerator, shopGenerator } from '@sfxcode/quillmancer-generators'
import { createSrdRuleset, encounterGenerator, lootGenerator } from '@sfxcode/quillmancer-ruleset-srd'

const ruleset = createSrdRuleset('de')
const encounter = runGenerator(encounterGenerator, { cr: 3, type: 'undead' }, { ruleset, seed: 'crypt' })
const loot = runGenerator(lootGenerator, { budgetGp: 500 }, { ruleset, seed: 'hoard' })
const shop = runGenerator(shopGenerator, { kind: 'weaponsmith' }, { ruleset, seed: 'market' })
```

The ruleset provides `names`, `catalog.items`, `shop.kinds`, `settlement.types`, `settlement.features`, `inn.signs`
(the engine's place generators run on it) and `creatures`, `magic.items`, `magic.values`, `coins` for its own
generators: `srd.encounter-table` and `srd.encounter` (d100 tables of creatures near a challenge rating) and
`srd.loot` (a hoard by budget over magic items, gear and coins).

### Story-format extension

```ts
import { describeFormat, readDraft, storySchema } from '@sfxcode/quillmancer-story-format'
import { checkSrdDraft, srdCreatureNames, srdStorySpec, storyFindingLine } from '@sfxcode/quillmancer-ruleset-srd'

const prompt = describeFormat(srdStorySpec())    // plus srdCreatureNames('en') as the list of allowed creatures
const schema = storySchema(srdStorySpec())
const { data } = readDraft(answer)
const { draft, findings, creatures } = checkSrdDraft(data!, 'de')
const lines = findings.map(f => storyFindingLine(f, 'de'))      // core and extension findings, with JSON paths
```

A draft names SRD creatures as `creature:Name` (links, encounter participants, `@[creature:Name]` mentions) by their
English or German name; plurals and close spellings resolve with a hint, unknown names are errors with the closest
creatures. Fields: `npc.statBlock` (`ref:creature:Name`), `place.size` (hamlet, village, town, city) and
`item.rarity`. `creatures` maps every resolved name to its creature id; `srdCorrectionInput(result, lang)` gives
prompt-kit's `correctionPrompt` the errors and the unknown creatures to choose from.
`test/fixtures/example-campaign.json` is a complete example that checks without findings.

The generator engine and the story format are peer dependencies.

## Data

`node rulesets/srd/scripts/import.ts` regenerates `data/srd.json` (values by id; weights in kg, prices in
copper), `data/en.json` and `data/de.json` (names by id) from the pinned PDFs and lists every entry it cannot pair.

## Licence

- Code: MIT (see [LICENSE](LICENSE)).
- Data from the SRD 5.2.1: CC-BY-4.0. Every use carries the attribution statement of the edition it comes from:
  [ATTRIBUTION.md](ATTRIBUTION.md) (English), [ATTRIBUTION.de.md](ATTRIBUTION.de.md) (German). `SRD_ATTRIBUTION`
  exports the English statement for display.
- No other attribution to the SRD's publisher, and none of the game's product names or trademarks in names or
  descriptions; "SRD 5.2.1" is the name to use. A work may say it is "compatible with fifth edition" or "5E
  compatible".

## Languages

English is the package's language. The SRD's German names come from the official German edition, never from our own
translation, and live in one data file of their own. What the SRD does not have (shop kinds, settlement types and
features, inn signs, name templates) is our own design, worded in `src/locales/en.ts` and `src/locales/de.ts`.

## Design rules

- The SRD's data and names exactly as the editions print them: German names from the German edition, never our own
  translation; no rules text.
- What the SRD lacks is our own design, kept apart in `src/catalog.ts` and `src/locales`.
- Imports only the generator engine and the story format (peer dependencies); a boundary test in the host enforces
  this.
- Code, comments, tests and docs in English; German only in `src/locales/de.ts`, `test/locales/de.ts`,
  `data/de.json` and `ATTRIBUTION.de.md`.
- Deterministic like the engine: every roll from the given rng.

## Development

Tests live in `test/` and run with Vitest (`pnpm vitest run rulesets/srd`). The import
(`scripts/import.ts`) needs the pinned PDFs and `pdftotext`; the data it writes is committed, so the tests do not.
