---
'@sfxcode/quillmancer-story-format': minor
'@sfxcode/quillmancer-generators': minor
'@sfxcode/quillmancer-prompt-kit': minor
'@sfxcode/quillmancer-ruleset-srd': minor
'@sfxcode/quillmancer-ruleset-oracles': minor
'@sfxcode/quillmancer-workshop-ui': minor
---

The project is renamed from rpg-ai to Quillmancer. The packages move from `@sfxcode/rpg-ai-*` to `@sfxcode/quillmancer-*`;
update your dependencies and imports. The story format id is now `quillmancer/story` (idea documents: `quillmancer/idea`,
schema `$id`: `urn:quillmancer:story:v1`); a document with the old id gets an `unknownFormat` hint. The workshop stores
its ideas and cache under `quillmancer-workshop` names, so ideas saved in the browser under the old names are not loaded.
