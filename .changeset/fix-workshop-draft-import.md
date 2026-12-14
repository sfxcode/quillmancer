---
'@sfxcode/rpg-ai-workshop-ui': patch
---

Fix the crash of the workshop components in setup ("useState is not defined"): `useWorkshopDraft` now imports `useState` from `#imports`, so the module works without an `imports.transform.include` entry in the application. A new test checks that every runtime file imports the Nuxt and Vue APIs it calls.
