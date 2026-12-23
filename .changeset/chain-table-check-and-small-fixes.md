---
'@sfxcode/quillmancer-generators': minor
'@sfxcode/quillmancer-story-format': patch
---

Add `checkChainTables` and its `ChainFinding` type (unknown follow-up tables, unreadable dice and counts, gaps and overlaps) and `weightedByOrUndefined` for possibly empty lists to generators; suggest the nearest ref for an unknown `parent` and order equal match scores by code point in story-format. Add the optional `ChainStep.gaps` for chain replay over tables with gaps. `rangesByWeight` now throws a `RangeError` for every size below 1, even `size: 0` with empty weights (it used to return `[]`).
