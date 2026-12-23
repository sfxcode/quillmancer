# @sfxcode/quillmancer-ruleset-oracles

## 0.2.2

### Patch Changes

- 75daea8: Checked against the 0.9.0 core release (generators and story-format); the peer range `>=0.5.0 <1.0.0` already admits it, so no code change.

## 0.2.1

### Patch Changes

- 440dbda: Patch release that publishes through npm trusted publishing, without a token.

## 0.2.0

### Minor Changes

- 5b89eda: The project is renamed from rpg-ai to Quillmancer. The packages move from `@sfxcode/rpg-ai-*` to `@sfxcode/quillmancer-*`;
  update your dependencies and imports. The story format id is now `quillmancer/story` (idea documents: `quillmancer/idea`,
  schema `$id`: `urn:quillmancer:story:v1`); a document with the old id gets an `unknownFormat` hint. The workshop stores
  its ideas and cache under `quillmancer-workshop` names, so ideas saved in the browser under the old names are not loaded.

## 0.1.1

### Patch Changes

- 06fba51: Clearer package descriptions and keywords (TTRPG, tabletop RPG, game master, campaign generator) so the packages can be found on npm. No code changes.
