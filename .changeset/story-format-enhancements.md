---
'@sfxcode/quillmancer-story-format': minor
---

Add `SpecOptions.extraTypes`, which adds entry types to the core types in `describeFormat` and `storySchema` (`types` still replaces them). `readDraft` merges split parts when prose with braces precedes part 1. `checkDraft` reports a `conversations[].topics` that is not a list as `notAList`. Add JSDoc to the public exports.
