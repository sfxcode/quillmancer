---
"@sfxcode/rpg-ai-story-format": minor
"@sfxcode/rpg-ai-generators": minor
"@sfxcode/rpg-ai-prompt-kit": minor
---

`checkDraft` now checks the refs the format spec promises: `sessions[].adventure` and the `place` and `quest` of an npc's `conversations` must resolve (`unknownRef`), `@[…]` mentions in conversation texts are checked (`unknownMention`), and a `conversations` value that is not a list is `notAList`. A draft that passed before with such a dangling ref now has errors.

Also in `story-format`: the JSON schema now holds an entry's `ref` to the same shape as the checker (lower-case key, no spaces), a workshop condition with `is` holds for a multi-choice setting when any chosen value is wanted, and an empty translation falls back to English.

`generators` and `prompt-kit` have no changes of their own; they are bumped with `story-format` as one fixed group.
