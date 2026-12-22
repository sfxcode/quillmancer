---
'@sfxcode/quillmancer-story-format': patch
---

Review fixes for patches and reading.

- `readPatch` now reads the last object with a non-empty `ops` list (else the last object), so an example before the real patch no longer wins. An object without an `ops` list, such as a whole draft, gives the new error `notAPatch` and no patch. `applyDraftPatch` of a patch with no operations is allowed (`applied` is 0); a patch without `ops` is `notAPatch`.
- `diffDrafts` writes `null` values as `unset`, uses own keys only (`toString` and similar), and writes a list with duplicate refs or items without a ref whole with the new operation `replaceList` (new patch op, also in `patchSchema`). A missing list on both sides stays missing.
- `applyDraftPatch` no longer adds an empty list key when an operation fails, checks a string `version`, rejects `first: true` together with `after`, rejects adding an entry whose ref starts with `session:` (new code `patchReservedRef`), and strips `null` object values from the input draft like `checkDraft`.
- `checkDraft` reports a conversation `topics` that is not a list as a hint instead of an error.
- `patchSchema({ strict: true })` no longer wraps already nullable `campaign.set` keys twice.
- Split answers: a stray part number beyond the declared total no longer raises it ("missing 3 of 3").
- `match.ts`: equal-score ties now sort by code point (uppercase before lowercase) instead of the runtime locale (earlier change, not documented before).
- New finding codes: `notAPatch`, `patchReservedRef`; the `severalObjects` text no longer says "first".
