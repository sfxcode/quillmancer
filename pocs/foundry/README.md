# @sfxcode/quillmancer-foundry

A one-way converter from the Quillmancer story format to Foundry VTT source documents.

> **Proof of concept.** It exists to find out what the story format can and cannot express, not to be used or released.
> It is `private`, has no stable API, and is not part of the story format. Do not build on it or extend it (actors, items,
> a Foundry module) without a new decision.

```ts
import { convertToFoundry } from '@sfxcode/quillmancer-foundry'

const { journals, tables, warnings } = convertToFoundry(draft, { coreVersion: '13.341' })
// journals.folders, journals.documents  -> a JournalEntry pack
// tables.folders, tables.documents      -> a RollTable pack
```

## Script
Converts a draft, or a chat AI's answer with prose around the JSON, to one JSON file per document (not shipped):

```
pnpm exec jiti pocs/foundry/scripts/convert.ts <answer.txt|draft.json> <out-dir> [--core 13.341] [--root "Name"]
```

It writes `<out-dir>/journals/_source` and `<out-dir>/tables/_source` (folders included), replacing what was there, and
prints the warnings. Pack the folders with the Foundry CLI (`fvtt package pack`). An unreadable or cut-off answer prints
its findings and exits with code 1.

## What is converted
| Story format | Foundry |
|---|---|
| campaign | root `Folder` (one for journals, one for tables) |
| entry type (`place`, `npc`, …) | sub-folder of the root |
| entry | `JournalEntry` with pages: Overview (facts, `description`), Player info, Rooms, Rumors, Conversations, Links |
| `table` entry | `RollTable`: `die` becomes the formula, `roll` (`3`, `1-2`) the range and weight; rows without usable rolls run 1..n |
| encounter | `JournalEntry` in an Encounters folder |
| session | `JournalEntry` in a Sessions folder, one page per section |
| `@[type:key]`, `ref:` field values, link targets | `@UUID[JournalEntry.<id>]{Name}`; a ref that is not exported (`creature:Ghoul`) stays plain text |
| `fields`, `tags` | facts at the top of the Overview page |

Ids are derived from the refs (`foundryId`), so converting twice gives the same documents.

## What is not converted
Actors and items: their `system` data belongs to a Foundry game system, so each ruleset would need its own adapter. That
is the next step, after this ruleset-neutral part has been tried in Foundry.

## Status
The document shapes are written from Foundry's documented data model and checked for internal consistency (ids, folder
and link targets) against the real AI answers in `fixtures/model-answers`. They have **not** been imported into a running Foundry yet;
the first things to verify there are `coreVersion` and the table result type (`0` up to v12, `text` from v13).
