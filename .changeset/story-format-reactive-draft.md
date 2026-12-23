---
'@sfxcode/quillmancer-story-format': patch
---

`applyDraftPatch` and the draft migration accept a reactive draft (a Vue proxy) instead of reporting `notAnObject`.
