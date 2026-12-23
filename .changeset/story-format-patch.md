---
'@sfxcode/quillmancer-story-format': minor
---

Add editing by patch: `applyDraftPatch` (pure, all or nothing, ends with `checkDraft`), `diffDrafts`, `readPatch` and `patchSchema` (lenient and strict) for a small patch format (`add`, `remove`, `replace`, `set`, `unset`, `campaign`, addressed by ref). New finding codes `patchNotAnObject`, `patchUnknownOp`, `patchRefNotFound`, `patchRefExists`, `patchBadPath`, `patchIndexOutOfRange`, `patchRefRenamed`; `readJsonObject` is the reader of `readDraft` for any wanted object.
