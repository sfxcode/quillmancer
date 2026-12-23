---
'@sfxcode/quillmancer-workshop-ui': minor
---

Workshop UI: add `runPrompt`, which runs the prompt through an injected AI with the prompt kit's `correctionLoop` and the workshop's own answer check. The prompt panel's optional `runner` now drives it: a cancel button, a live list of rounds, and a clear note for `maxRounds`, `aborted` and `error`; a valid story goes the same way as a pasted answer. `PromptRunner` gets an optional second argument `{ round, signal }`.
