# Architecture

Like the SRD package, two halves: **data** made once by a script that is not shipped, and **code** that hands the data
to the generator engine.

```text
sources.json ──fetch-sources.mjs──▶ sources/package/json/classic.json ──scripts/import.ts──▶ data/oracles.json
                                                                                                  │
          src/data.ts (typed tables) ◀────────────────────────────────────────────────────────────┘
          src/tables.ts (chain tables, "roll twice")   src/names.ts (name styles)
          src/generators.ts (oracles.*)  ──▶  src/ruleset.ts (createOraclesRuleset)
```

## The import

Datasworn publishes the Ironsworn data as one JSON file with a licence on every object. The import walks it, keeps
the tables of the oracle groups (action and theme, ask the oracle, character, name, place, settlement, turning point)
and checks that each one is CC BY 4.0 – the columns of a shared table (prefix and suffix, the odds) take their
parent's licence. Anything else stops the run, so a table under the non-commercial licence can never slip in.

Texts lose their Markdown: a link into the atlas keeps its label (`Barrier Islands`), bold labels their words. A row
that leads to another table (`Settlement Name` → `Landscape Feature` …) keeps that table's key; a row that says "Roll
twice" is marked `twice`. Keys come from the Datasworn ids (`settlement/name/landscape_feature` →
`settlement-name-landscape-feature`). `test/data.test.ts` checks the conversion on small inputs and the written file:
every table covers 1–100 without gaps, every follow-up exists, no Markdown is left.

## Chain tables

The engine's `chainRoller` walks named tables: a row may lead to a follow-up, every roll becomes a step (table, dice,
result, text, source), and results kept from an earlier roll (`fixed`) are used before new ones are drawn. That is all
the oracles need, with one addition made from data alone: a "roll twice" row leads to the table `<key>+twice`, which
rolls the same rows twice (once as a `before` table, once itself) on a smaller die that stops below the marker band –
`1d95` for Character Goal – so the marker cannot come up again and there are always exactly two results. `resultsOf`
drops the marker rows from a result list.

## Name styles

Ironsworn's name tables give one name and no gender. The styles use the same list for both genders: Ironlanders
draw from tables A and B (200 names), elves, giants, varou and trolls from theirs. Family names (`Solana Wolfmoor`),
the noble form (`{given} of {seat}`) and place names are our own design over the quick settlement name parts, so the
engine's `names.person` works with every rank.

## Generators

Each generator rolls through one `chainRoller`, so its result carries the steps of all its tables in order. Passing
`keptBefore(result.steps, i)` as `fixed` rolls again from step `i` and keeps everything before it – the same seed then
gives the same new chain, a different seed a different one. `test/ruleset.test.ts` runs `checkConformance` and checks
these properties.

## Boundaries

The generator engine is the only peer dependency. Code, tests and docs are English; there is no licensed German
edition of the oracles.
