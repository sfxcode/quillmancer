---
'@sfxcode/quillmancer-story-format': minor
---

Review fixes for patches and reading.

- `readPatch` now reads the last object with an `ops` list (empty allowed, so a real `{"ops":[]}` after an example wins; drafts after it are skipped), so an example before the real patch no longer wins. When a cut-off object follows the chosen one (an example, then the real patch cut off) the answer is `truncated` and gives no patch. The exported `readJsonObject` takes an optional `prefer` parameter for this choice. An object without an `ops` list, such as a whole draft, gives the new error `notAPatch` and no patch. `applyDraftPatch` of a patch with no operations is allowed (`applied` is 0); a patch without `ops` is `notAPatch`.
- `diffDrafts` writes `null` values as `unset`, uses own keys only (`toString` and similar), and writes a list with duplicate refs or items without a ref whole with the new operation `replaceList` (new patch op, also in `patchSchema`; each item is checked like `add`; `diffDrafts` leaves `null` list items out). `replaceList` does not bump `PATCH_VERSION`: an older reader reports `patchUnknownOp`, not `newerVersion`. A missing list on both sides stays missing.
- `applyDraftPatch` no longer adds an empty list key when an operation fails, checks a string `version`, rejects `first: true` together with `after`, rejects adding an entry whose ref starts with `session:` (new code `patchReservedRef`), and strips `null` object values from the input draft like `checkDraft`.
- `checkDraft` reports a conversation `topics` that is not a list as a hint instead of an error.
- `patchSchema({ strict: true })` no longer wraps already nullable `campaign.set` keys twice.
- Split answers: a stray part number beyond the declared total no longer raises it ("missing 3 of 3").
- `match.ts`: equal-score ties now sort by code point (uppercase before lowercase) instead of the runtime locale (earlier change, not documented before).
- New finding codes: `notAPatch`, `patchReservedRef`; the `severalObjects` text no longer says "first".
