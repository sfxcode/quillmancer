---
"@sfxcode/rpg-ai-story-format": minor
"@sfxcode/rpg-ai-generators": minor
"@sfxcode/rpg-ai-prompt-kit": minor
---

Breaking cleanup of the random helpers and stricter input handling, before the first release.

**Breaking, `generators`**

- `intBetween(rng, min, max)` is removed; use `between(min, max, rng)` (same result, `rng` last like every other draw).
- `weightedBy(list, rng, weightOf)` is now `weightedBy(list, weightOf, rng)`.
- `drawWeighted` is now `weightedValue`, `drawWeightedDistinct` is now `weightedDistinct`.
- `d100` moved from the weather module to `random` (still exported from the package).
- Weights that are zero, negative or not a number are never drawn, in every weighted helper alike.
- `rangesByWeight` returns no rows for no weights, splits evenly when no weight is usable and throws a `RangeError` when the rows do not fit (it used to loop forever).
- `chainRoller` throws on dice notation that cannot be read (it used to roll 1).
- `runGenerator` with only an `rng` now derives its ids from it (one extra draw), so such a run is reproducible; outputs of runs that pass only an `rng` change.
- `withIds` throws when `run` returns a promise; `bestOf` throws for `n < 1`; `meetBounds` throws for a locked key without a value; `pickTrapType` throws for an empty list; the neutral encounter rules throw for an unknown danger.
- Fixed: `checkRows` finds a row hidden inside a wide row, `nextId` is always 8 characters, `splitByShares` never gives a negative count, name and inn templates are filled in one pass (no `$` patterns, no template injection), a non-finite trait count or foraging time falls back to the default.

**`story-format`**

- New finding `parentCycle` (error) for a chain of parents that leads back to itself.
- A secret's clues count distinct sources (entries, rumors), not links.
- `readDraft` skips braces in the prose before the JSON, caps `parts` at 100 and reads long answers in linear time; the line and column of `invalidJson` refer to the answer as written.
- `normalizeName` keeps the marks of scripts other than Latin, Greek and Cyrillic (kana voicing marks), and matching looks at no more than 120 characters of the input.

**`prompt-kit`**

- `section` drops whitespace-only lines; `htmlWithAnswer` keeps a field that holds only an image.

When the version is bumped, raise the peer range of `generators` in `rulesets/srd` (it uses `between` and `weightedDistinct`) to the new core version.
