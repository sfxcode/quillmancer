# Architecture

The package has two halves: **data** made once from the SRD's PDFs by a script that is not shipped, and **code**
that turns the data into a ruleset for the generator engine and an extension for the story format.

```text
sources.json ──fetch-sources.mjs──▶ sources/*.pdf ──scripts/import.ts──▶ data/srd.json, data/en.json, data/de.json
                                                                                  │
                    src/data.ts (typed data, names by language) ◀─────────────────┘
                    src/catalog.ts, src/encounters.ts, src/loot.ts ──▶ src/ruleset.ts (createSrdRuleset)
                    src/story.ts (spec, matcher, checkSrdDraft)
                    src/locale.ts + src/locales/{en,de}.ts (our own words)
```

## Data: one record, two languages

`data/srd.json` holds the rules values of every entry by id (from the English edition): numbers in metric units
(weights in kg, prices in copper). `data/en.json` and `data/de.json` hold only names, by the same ids. So the values
exist once, and a language is a names file: `srdName(kind, id, lang)`.

The ids are slugs of the English names (`goblin-warrior`, `bag-of-holding`); they are stable as long as the pinned
edition is.

## The import

`scripts/import.ts` reads both editions with `pdftotext` (from poppler) in two layouts: in reading order (columns one
after the other, for stat blocks and item texts) and as printed (for tables). Each part has a parser
(`creatures.ts`, `equipment.ts`, `gear.ts`, `magicItems.ts`) that is told the edition's words by a vocabulary
(`scripts/locales/en.ts`, `de.ts`: headings, abbreviations, units, table titles), so the same parser reads both.

The two editions are then **paired** without a dictionary:

1. **Fingerprints** – language-neutral values: a creature's armour class, hit points and hit dice, challenge rating
   and scores; a weapon's dice, damage type, mastery, weight and price; armour values; an item's price and weight. A
   fingerprint that occurs once in each edition is a pair; a second pass uses a looser one (creatures without hit
   dice, where the editions print them differently).
2. **Similarity** – what is left in a bucket of the same fingerprint (magic items share rarity and kind) is paired
   by the numbers in the text (dice, bonuses, save DCs, charges) and its length; a pair must lead clearly, or be the
   last one left.
3. **Fixed pairs** – the cases that stay ambiguous are written down by hand in the vocabulary (`fixedPairs`), each
   checked against both editions.

An entry that cannot be paired fails the run, so the data is always complete in both languages. The unit tests
(`test/data.test.ts`) run the parsers on short excerpts and check the written data: counts per kind, known names in
both languages, sums and spot values.

## The ruleset

`createSrdRuleset(lang)` gives the engine a `Ruleset` whose capabilities come from the data and from our own design:

| Capability | Source |
|---|---|
| `creatures`, `magic.items`, `magic.values`, `coins` | the SRD, with the language's names |
| `catalog.items` | the SRD's goods with prices; who sells what and how likely it is in stock is ours (`src/catalog.ts`) |
| `names` | the engine's neutral name styles with our noble templates and epithets |
| `shop.kinds`, `settlement.types`, `settlement.features`, `inn.signs` | ours (`src/locales`) |

The engine's place generators (`place.settlement`, `place.shop`, `place.inn`, `names.person`) run on it unchanged;
the package adds `srd.encounter-table`, `srd.encounter` and `srd.loot`, built from the engine's building blocks.
`test/ruleset.test.ts` runs `checkConformance` in both languages.

## The story-format extension

`src/story.ts` describes the extension once (`srdStorySpec()`: the `creature:` prefix and three fields) and uses the
same description for the prompt, the schema and the check. `checkSrdDraft` runs the core check, then resolves every
creature name in the draft with `createMatcher` (spellings: both languages; variants: plurals) and checks the field
values. Its findings have their own message codes and texts in `src/locales`; `srdCorrectionInput` turns a result into
the input of prompt-kit's `correctionPrompt` without depending on prompt-kit.

## Boundaries

The package imports only the generator engine and the story format (both peer dependencies). Its code, tests and docs
are English; German appears only in `src/locales/de.ts`, `test/locales/de.ts`, `data/de.json` and the German
attribution, as the workspace's guard test enforces. A new language needs an official edition of the SRD in it: a
names file from the import, a vocabulary for the parsers, and a locale for our own words.
