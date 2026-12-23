# @sfxcode/quillmancer-workshop-ui

## 0.4.0

### Minor Changes

- 4054924: Raise the `@pinia/colada` peer range to `^2.0.3`. Applications still on Pinia Colada 1.x must upgrade it.
- 2040a6a: The story viewer renders the Markdown of AI-written texts with Comark instead of a hand-rolled escape-and-replace function. Headings, lists, blockquotes, code, links and tables now render, not only bold and italic. Raw HTML and Comark component syntax stay plain text, images become their alt text, and only http(s) and mailto links are kept, so AI text cannot inject elements, components or scripts. `comark` is a new dependency of the module (pinned, built from the light `comark/core` entry without plugins). The sanitized tree is rendered with plain elements, so a host's prose components never apply and no `Suspense` boundary is needed. A text that makes the parser fail is shown as one plain paragraph.
- cfd77ee: Review fixes for running and revising with an AI. The peer ranges on `@sfxcode/quillmancer-prompt-kit` and `@sfxcode/quillmancer-story-format` are raised to `>=0.9.0 <1.0.0` (the next core release; the module uses `correctionLoop`, `revisePrompt`, `applyDraftPatch`, `readPatch`, the `join` option and `stripFences`). `runRevision` no longer fails a patch for errors the story already had (they come back flagged `preexisting` and are not sent to the AI) and rejects a patch without changes. `runPrompt` and `runRevision` reset a runner with a `reset` function at the start of each run (`keepConversation: true` opts out) and join a continuation that re-opens a code fence. The prompt panel and the revise dialog take a `maxRounds` prop, abort on unmount, and the revise dialog refuses to overwrite a story that changed meanwhile, shows Discard after a failed or cancelled run and moves focus to the result. `describePatch` follows renames, and the IndexedDB storage retries once on a closing connection.
  
  Pre-existing errors are matched by item identity instead of text, patch corrections follow the UI locale, a patch that changes nothing counts as no changes, continuation joining drops prose before a fence and accepts a restarted answer, and a throwing runner reset is returned as an error result.
- 4caf58d: Add revising by patch: `runRevision` and `describePatch` in the editor entry, and the optional `WorkshopReviseDialog` component (needs a `runner`) that previews a patch and hands the patched story on with Accept.
- d4d1301: Workshop UI: add `runPrompt`, which runs the prompt through an injected AI with the prompt kit's `correctionLoop` and the workshop's own answer check. The prompt panel's optional `runner` now drives it: a cancel button, a live list of rounds, and a clear note for `maxRounds`, `aborted` and `error`; a valid story goes the same way as a pasted answer. `PromptRunner` gets an optional second argument `{ round, signal }`.
- 5c2be11: The prompt panel shows the AI answer while it streams, rendered as Markdown with Comark (unterminated bold or code fences are closed on every frame, raw HTML and components stay text). `runPrompt` takes an optional `onPartial(textSoFar, { round })` and passes `ctx.onPartial` to a runner that can stream; the `PromptRunner` type gains that optional field. Runners without streaming work as before. The streaming box is labelled with its round (`Round N: answer so far`, `aria-busy`) and is emptied when a round ends, so the text of the round before never stays on screen.

### Patch Changes

- 2260718: Workshop UI: create idea ids without `crypto.randomUUID` in insecure contexts and close the IndexedDB connection when another tab needs the database, so clearing the cache no longer hangs. SRD: `xpBudgetPerCharacter` treats a non-finite level as 1 instead of throwing.
- 482a496: `storyOnlySection` takes optional `{ minClues, locale }` (default output unchanged); `summarizeIdea` tolerates blocks without text; JSDoc for `rowFor` overlap behaviour and previously undocumented exports.
- fb2b295: Keep a space between the kind of a change and its path in the patch preview of the revise dialog.
- 000641b: Add an `actions` slot to `WorkshopPromptPanel`, shown beside its copy, download and run buttons.
- 08fc2e0: Revise a reactive draft: `runRevision` works on one plain copy of the draft.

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
