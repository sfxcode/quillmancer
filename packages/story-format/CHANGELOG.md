# @sfxcode/quillmancer-story-format

## 0.9.0

### Minor Changes

- b3e2fb8: Add `SpecOptions.extraTypes`, which adds entry types to the core types in `describeFormat` and `storySchema` (`types` still replaces them). `readDraft` merges split parts when prose with braces precedes part 1. `checkDraft` reports a `conversations[].topics` that is not a list as `notAList`. Add JSDoc to the public exports.
- a42bd39: Add editing by patch: `applyDraftPatch` (pure, all or nothing, ends with `checkDraft`), `diffDrafts`, `readPatch` and `patchSchema` (lenient and strict) for a small patch format (`add`, `remove`, `replace`, `set`, `unset`, `campaign`, addressed by ref). New finding codes `patchNotAnObject`, `patchUnknownOp`, `patchRefNotFound`, `patchRefExists`, `patchBadPath`, `patchIndexOutOfRange`, `patchRefRenamed`; `readJsonObject` is the reader of `readDraft` for any wanted object.
- 3eb799e: Review fixes for patches and reading.
  
  - `readPatch` now reads the last object with an `ops` list (empty allowed, so a real `{"ops":[]}` after an example wins; drafts after it are skipped), so an example before the real patch no longer wins. When a cut-off object follows the chosen one (an example, then the real patch cut off) the answer is `truncated` and gives no patch. The exported `readJsonObject` takes an optional `prefer` parameter for this choice. An object without an `ops` list, such as a whole draft, gives the new error `notAPatch` and no patch. `applyDraftPatch` of a patch with no operations is allowed (`applied` is 0); a patch without `ops` is `notAPatch`.
  - `diffDrafts` writes `null` values as `unset`, uses own keys only (`toString` and similar), and writes a list with duplicate refs or items without a ref whole with the new operation `replaceList` (new patch op, also in `patchSchema`; each item is checked like `add`; `diffDrafts` leaves `null` list items out). `replaceList` does not bump `PATCH_VERSION`: an older reader reports `patchUnknownOp`, not `newerVersion`. A missing list on both sides stays missing.
  - `applyDraftPatch` no longer adds an empty list key when an operation fails, checks a string `version`, rejects `first: true` together with `after`, rejects adding an entry whose ref starts with `session:` (new code `patchReservedRef`), and strips `null` object values from the input draft like `checkDraft`.
  - `checkDraft` reports a conversation `topics` that is not a list as a hint instead of an error.
  - `patchSchema({ strict: true })` no longer wraps already nullable `campaign.set` keys twice.
  - Split answers: a stray part number beyond the declared total no longer raises it ("missing 3 of 3").
  - `match.ts`: equal-score ties now sort by code point (uppercase before lowercase) instead of the runtime locale (earlier change, not documented before).
  - New finding codes: `notAPatch`, `patchReservedRef`; the `severalObjects` text no longer says "first".
- eb08d27: Add `storySchema({ strict: true })` (and the committed `story.strict.schema.json`), a strict structured-output profile of the JSON Schema for providers' strict JSON modes: every object closed, every key required, optional keys as `anyOf` with `null`. `readDraft` and `checkDraft` read a `null` object value as a missing key (new `stripNulls`), so strict answers check like the same draft without the unused keys.

### Patch Changes

- ce6ae9c: Add `checkChainTables` and its `ChainFinding` type (unknown follow-up tables, unreadable dice and counts, gaps and overlaps) and `weightedByOrUndefined` for possibly empty lists to generators; suggest the nearest ref for an unknown `parent` and order equal match scores by code point in story-format. Add the optional `ChainStep.gaps` for chain replay over tables with gaps. `rangesByWeight` now throws a `RangeError` for every size below 1, even `size: 0` with empty weights (it used to return `[]`).
- f3e245f: Report `null`, lists and other non-objects handed to `checkDraft` as `notAnObject` instead of throwing, and drop the hard-coded version from the package READMEs.
- f9596bf: Check mentions in rumor and room texts and the keys and values the JSON schema requires as hints (`missingKey`, `unknownDifficulty`, `invalidParticipantCount`, `invalidConversationSession`), and let the schema accept string participants.
- 3d7f2e3: Fix `rangesByWeight` hanging on a non-integer size (it now throws a `RangeError`), chain replay with table gaps (adds an optional `ChainStep.gaps`; the new API is noted in the minor changeset), `shuffle`, `sample` and ids for an rng that returns 1, `readDraft` reporting a cut-off answer after prose with braces as invalid JSON, and split answers whose `part` is a string.
- 08fc2e0: `applyDraftPatch` and the draft migration accept a reactive draft (a Vue proxy) instead of reporting `notAnObject`.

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

### Patch Changes

- 06fba51: Clearer package descriptions and keywords (TTRPG, tabletop RPG, game master, campaign generator) so the packages can be found on npm. No code changes.

## 0.7.0

### Minor Changes

- 1d70ccc: `describeFormat(options, locale)` takes a locale (`'en'` by default, or `'de'`) and translates the explanations of the format section; keys, values and JSON shapes stay English. The workshop prompt passes its locale, so a German prompt no longer has an English "Format" block.

## 0.6.1

### Patch Changes

- 935edb5: Saving a snapshot no longer fails with "structuredClone ... could not be cloned": the idea is copied with a JSON round trip, which also works on Vue reactive state. Starting an idea from an example copies the same way.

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
