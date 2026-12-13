# @sfxcode/rpg-ai-workshop-ui

## 0.2.0

### Minor Changes

- 2da42be: New `WorkshopDraftPanel` shows the story that passed the check (save it with its idea, copy, download) and works on any page. `WorkshopPromptPanel` keeps a valid story for it (`useWorkshopDraft`), takes an optional `ideaId` and emits `checked` after every check. New `WorkshopStoryViewer` shows every item of the story with its links. `WorkshopIdeaList` shows a Story button for an idea with a saved story and emits `draft` (the story is kept for the draft panel).

### Patch Changes

- 935edb5: Saving a snapshot no longer fails with "structuredClone ... could not be cloned": the idea is copied with a JSON round trip, which also works on Vue reactive state. Starting an idea from an example copies the same way.

## 0.1.1

### Patch Changes

- 1a8ad6e: The idea editor copies ideas through a JSON round trip, so opening an idea no longer throws on Vue reactive proxies.
- f520f49: Export `buildPrompt` and `promptFileName` from `@sfxcode/rpg-ai-workshop-ui/editor`, as the README already said.
- 0cef17f: `workshopCachePersister({ database })` and `createWorkshopIdbStorage(database)` let applications that share an origin keep their workshops apart; `clearWorkshopCache(database)` clears one of them.
