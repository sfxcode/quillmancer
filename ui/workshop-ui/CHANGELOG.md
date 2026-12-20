# @sfxcode/quillmancer-workshop-ui

## 0.3.1

### Patch Changes

- 440dbda: Patch release that publishes through npm trusted publishing, without a token.

## 0.3.0

### Minor Changes

- 5b89eda: The project is renamed from rpg-ai to Quillmancer. The packages move from `@sfxcode/rpg-ai-*` to `@sfxcode/quillmancer-*`;
  update your dependencies and imports. The story format id is now `quillmancer/story` (idea documents: `quillmancer/idea`,
  schema `$id`: `urn:quillmancer:story:v1`); a document with the old id gets an `unknownFormat` hint. The workshop stores
  its ideas and cache under `quillmancer-workshop` names, so ideas saved in the browser under the old names are not loaded.

## 0.2.3

### Patch Changes

- 06fba51: Clearer package descriptions and keywords (TTRPG, tabletop RPG, game master, campaign generator) so the packages can be found on npm. No code changes.

## 0.2.2

### Patch Changes

- 461768d: `WorkshopIdeaEditor` no longer reports an untouched new idea as changed. The editor compares its draft with the idea as it stands once the editor has settled, so a control that adjusts a value while it mounts (a number clamped into its range) does not count as a change by the user. A draft put in with `replace` still counts as unsaved.

## 0.2.1

### Patch Changes

- 9aafe1a: Fix the crash of the workshop components in setup ("useState is not defined"): `useWorkshopDraft` now imports `useState` from `#imports`, so the module works without an `imports.transform.include` entry in the application. A new test checks that every runtime file imports the Nuxt and Vue APIs it calls.
- 1d70ccc: `describeFormat(options, locale)` takes a locale (`'en'` by default, or `'de'`) and translates the explanations of the format section; keys, values and JSON shapes stay English. The workshop prompt passes its locale, so a German prompt no longer has an English "Format" block.

## 0.2.0

### Minor Changes

- 2da42be: New `WorkshopDraftPanel` shows the story that passed the check (save it with its idea, copy, download) and works on any page. `WorkshopPromptPanel` keeps a valid story for it (`useWorkshopDraft`), takes an optional `ideaId` and emits `checked` after every check. New `WorkshopStoryViewer` shows every item of the story with its links. `WorkshopIdeaList` shows a Story button for an idea with a saved story and emits `draft` (the story is kept for the draft panel).

### Patch Changes

- 935edb5: Saving a snapshot no longer fails with "structuredClone ... could not be cloned": the idea is copied with a JSON round trip, which also works on Vue reactive state. Starting an idea from an example copies the same way.

## 0.1.1

### Patch Changes

- 1a8ad6e: The idea editor copies ideas through a JSON round trip, so opening an idea no longer throws on Vue reactive proxies.
- f520f49: Export `buildPrompt` and `promptFileName` from `@sfxcode/quillmancer-workshop-ui/editor`, as the README already said.
- 0cef17f: `workshopCachePersister({ database })` and `createWorkshopIdbStorage(database)` let applications that share an origin keep their workshops apart; `clearWorkshopCache(database)` clears one of them.
