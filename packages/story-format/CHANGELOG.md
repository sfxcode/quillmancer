# @sfxcode/quillmancer-story-format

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
