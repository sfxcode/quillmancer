---
"@sfxcode/rpg-ai-workshop-ui": patch
"@sfxcode/rpg-ai-story-format": patch
---

Saving a snapshot no longer fails with "structuredClone ... could not be cloned": the idea is copied with a JSON round trip, which also works on Vue reactive state. Starting an idea from an example copies the same way.
