---
'@sfxcode/quillmancer-generators': patch
'@sfxcode/quillmancer-story-format': patch
---

Fix `rangesByWeight` hanging on a non-integer size (it now throws a `RangeError`), chain replay with table gaps (adds an optional `ChainStep.gaps`), `shuffle`, `sample` and ids for an rng that returns 1, `readDraft` reporting a cut-off answer after prose with braces as invalid JSON, and split answers whose `part` is a string.
