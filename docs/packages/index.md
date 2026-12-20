# Packages

Every package has an overview page (its README) and a page for each of its documents. The npm names are
`@sfxcode/quillmancer-<name>`.

## Core

One shared version.

| Package | What it does |
| --- | --- |
| [story-format](/packages/story-format/) | The system-neutral story format: tolerant reader, reference and link checks, findings with JSON paths. |
| [generators](/packages/generators/) | The generator engine: seeded randomness, dice, weighted draws, tables and generators that take their rules from a ruleset. |
| [prompt-kit](/packages/prompt-kit/) | Prompt building blocks, answer cleaning and correction prompts. |

## Rulesets

Each with its own version and licence.

| Package | What it does |
| --- | --- |
| [ruleset-srd](/packages/ruleset-srd/) | Reference ruleset from the System Reference Document 5.2.1, in English and German: creatures, equipment, goods and magic items. |
| [ruleset-oracles](/packages/ruleset-oracles/) | Oracle tables from Ironsworn (CC BY) as chain tables, with name styles and generators. |

## UI

| Package | What it does |
| --- | --- |
| [workshop-ui](/packages/workshop-ui/) | A Nuxt UI module for the campaign workshop. |

## Proofs of concept

Private, with no stable API.

| Package | What it does |
| --- | --- |
| [foundry](/packages/foundry/) | Converts a story draft one way to Foundry VTT source documents; a test tool for the format. |
| [manuscript](/packages/manuscript/) | Renders a story draft to a Markdown book and builds chapter prompts. |
