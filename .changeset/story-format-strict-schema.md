---
'@sfxcode/quillmancer-story-format': minor
---

Add `storySchema({ strict: true })` (and the committed `story.strict.schema.json`), a strict structured-output profile of the JSON Schema for providers' strict JSON modes: every object closed, every key required, optional keys as `anyOf` with `null`. `readDraft` and `checkDraft` read a `null` object value as a missing key (new `stripNulls`), so strict answers check like the same draft without the unused keys.
