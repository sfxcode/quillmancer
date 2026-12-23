---
'@sfxcode/quillmancer-workshop-ui': minor
---

Review fixes for running and revising with an AI. The peer ranges on `@sfxcode/quillmancer-prompt-kit` and `@sfxcode/quillmancer-story-format` are raised to `>=0.9.0 <1.0.0` (the next core release; the module uses `correctionLoop`, `revisePrompt`, `applyDraftPatch`, `readPatch`, the `join` option and `stripFences`). `runRevision` no longer fails a patch for errors the story already had (they come back flagged `preexisting` and are not sent to the AI) and rejects a patch without changes. `runPrompt` and `runRevision` reset a runner with a `reset` function at the start of each run (`keepConversation: true` opts out) and join a continuation that re-opens a code fence. The prompt panel and the revise dialog take a `maxRounds` prop, abort on unmount, and the revise dialog refuses to overwrite a story that changed meanwhile, shows Discard after a failed or cancelled run and moves focus to the result. `describePatch` follows renames, and the IndexedDB storage retries once on a closing connection.

Pre-existing errors are matched by item identity instead of text, patch corrections follow the UI locale, a patch that changes nothing counts as no changes, continuation joining drops prose before a fence and accepts a restarted answer, and a throwing runner reset is returned as an error result.
