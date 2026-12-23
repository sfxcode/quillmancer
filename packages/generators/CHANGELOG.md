# @sfxcode/quillmancer-generators

## 0.9.0

### Minor Changes

- ce6ae9c: Add `checkChainTables` and its `ChainFinding` type (unknown follow-up tables, unreadable dice and counts, gaps and overlaps) and `weightedByOrUndefined` for possibly empty lists to generators; suggest the nearest ref for an unknown `parent` and order equal match scores by code point in story-format. Add the optional `ChainStep.gaps` for chain replay over tables with gaps. `rangesByWeight` now throws a `RangeError` for every size below 1, even `size: 0` with empty weights (it used to return `[]`).

### Patch Changes

- 3d7f2e3: Fix `rangesByWeight` hanging on a non-integer size (it now throws a `RangeError`), chain replay with table gaps (adds an optional `ChainStep.gaps`; the new API is noted in the minor changeset), `shuffle`, `sample` and ids for an rng that returns 1, `readDraft` reporting a cut-off answer after prose with braces as invalid JSON, and split answers whose `part` is a string.

## 0.8.1

### Patch Changes

- 440dbda: Patch release that publishes through npm trusted publishing, without a token.

## 0.8.0

### Minor Changes

- 5b89eda: The project is renamed from rpg-ai to Quillmancer. The packages move from `@sfxcode/rpg-ai-*` to `@sfxcode/quillmancer-*`;
  update your dependencies and imports. The story format id is now `quillmancer/story` (idea documents: `quillmancer/idea`,
  schema `$id`: `urn:quillmancer:story:v1`); a document with the old id gets an `unknownFormat` hint. The workshop stores
  its ideas and cache under `quillmancer-workshop` names, so ideas saved in the browser under the old names are not loaded.

## 0.7.1

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

### Minor Changes

- c7763a6: A stricter checker, findings that help a correction, and a conformance harness that collects everything.
  
  **Breaking, `story-format`**
  
  - `checkDraft` now checks the refs the format promises: `sessions[].adventure` and the `place` and `quest` of an npc's `conversations` must resolve (`unknownRef`), `@[…]` mentions in conversation texts are checked (`unknownMention`), and a `conversations` value that is not a list is `notAList`. A draft that passed before with such a dangling ref now has errors.
  - The JSON schema holds an entry's `ref` to the checker's shape (lower-case key, no spaces).
  
  **Breaking, `generators`**
  
  - The conformance checks (`checkRulesetData`, `checkGenerators`, `checkEncounterRules`, `checkNpcRules`, `checkConformance`) take an options object `{ seeds, tolerance, nameSeeds }` as their last argument instead of a seeds list.
  - `checkGenerators` reports every thrown error (one per message) and every bad value (`badValue`: `NaN`, an infinite number, `undefined` in a list) instead of stopping at the first; name styles are sampled with 32 seeds instead of 8. Rulesets that passed before may now report findings.
  
  **New**
  
  - `story-format`: `unknownRef` and `unknownMention` carry `nearest`, the closest ref of the draft, and the message asks "Did you mean …?" (English and German), so a correction prompt can fix a typo directly. New hint `severalObjects` when an answer holds more than one story object. `REF_KEYS` and `MENTION_KEYS` declare the ref and text keys once; the checker and the schema read them and a parity test keeps them and the spec text in step (it found that the spec text left out the conversation `quest`).
  - `generators`: `validateRuleset(ruleset, generators, samples)` runs every check and returns `{ ok, findings }`; `pickHook` replaces two copies of the hook draw. Rerolling the role of an npc redraws traits and a secret the new role does not offer, and rerolling the lead of an encounter draws the followers again when the new lead cannot have them.
  
  **Fixes**
  
  - `story-format`: a workshop condition with `is` holds for a multi-choice setting when any chosen value is wanted; an empty translation falls back to English.
  
  `prompt-kit` has no changes of its own; it is bumped with the other two as one fixed group.
