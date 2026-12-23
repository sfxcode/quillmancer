# @sfxcode/quillmancer-workshop-ui

Nuxt UI module for the campaign workshop of the Quillmancer packages: collect an idea (settings and text blocks), keep
versions, and build a prompt from the rulesets that are installed. It knows no game system: an application registers
its rulesets (`WorkshopRuleset` of `@sfxcode/quillmancer-story-format`) and the components work with those.

> **Status:** work in progress. Built with the Nuxt module builder; the workspace uses the TypeScript source.

```ts
// nuxt.config.ts
export default defineNuxtConfig({ modules: ['@nuxt/ui', '@pinia/colada-nuxt', '@sfxcode/quillmancer-workshop-ui'] })

// plugins/workshop.ts (after the module's own plugin)
export default defineNuxtPlugin(() => { useWorkshop().register(myRuleset) })
```

## Components

`WorkshopRulesetPicker`, `WorkshopIdeaList` (with examples and a `row-meta` slot), `WorkshopIdeaEditor` (settings, blocks
in groups, a `block-editor` slot for the host's own text editor, `current()` and `replace()` for the host to change the
draft), `WorkshopPromptPanel` (the prompt, an optional `runner`, a checked `draft` event, keeps a valid story for the draft panel, an `actions` slot beside the buttons), `WorkshopStoryViewer` (every item of the checked story: list with search, detail with texts, rooms, rumours, conversations and clickable links; the texts render as safe Markdown through Comark, raw HTML and components stay text), `WorkshopDraftPanel` (the checked story: save it with its idea, copy, download; slots `actions` and `empty`, any page of the application) and `WorkshopSnapshotPanel`
(versions). The pure helpers are in `@sfxcode/quillmancer-workshop-ui/editor` (`blankIdea`, `buildPrompt`, …).

### Running the prompt

Pass a `runner` to `WorkshopPromptPanel` and the panel asks the AI itself: `(prompt, ctx?: { round, signal, onPartial? }) => Promise<string>`.
A runner that streams (the providers of the shell do) calls `ctx.onPartial(textSoFar)` and the panel shows the arriving answer
as Markdown (Comark with auto-close, raw HTML and components stay text, one update per animation frame) until the run ends;
the answer textarea receives the final text.
It shows a cancel button while running and a live list of rounds, sends findings back (or asks to continue a cut-off
answer) through the prompt kit's `correctionLoop`, and hands the last answer to the same check as a pasted one. A note
tells when the run stopped on `maxRounds`, was cancelled or failed. Without a `runner` nothing changes. Cost: one Run makes up to 3 AI calls (a wrong answer is sent back with its findings); the `maxRounds` prop of the panel and of the revise dialog lowers or raises that. A runner with a `reset` function is reset at the start of each run (`keepConversation: true` keeps it); the loop itself is one conversation. A continuation that re-opens a code fence is joined into one answer. `runRevision` ignores errors the story already had (flagged `preexisting`), and Accept refuses to overwrite a story that changed while the patch was prepared.

The same loop without the panel: `runPrompt({ prompt, runner, rulesets, locale?, maxRounds?, keepConversation?, signal?, onRound?, onPartial? })` from
`@sfxcode/quillmancer-workshop-ui/editor` returns `{ ok, draft?, answer, rounds, reason, error? }` with `reason` one of
`'valid' | 'maxRounds' | 'aborted' | 'error'`.

### Revising by patch

`WorkshopReviseDialog` (props `runner`, optional `draft`, `rulesetIds`, `locale`; event `draft`) revises the checked story
with a small patch instead of a whole new draft. It is shown only with a `runner` and a story (the one the prompt panel
left behind, or `draft`). The user writes a change request, optionally limits it to some items, and runs it; rounds are
listed live, a valid patch is previewed as added, removed and changed places with ref and path, findings and hints are
shown, and Accept hands the patched story on like a checked one (shared draft and `draft` event). Discard changes nothing.

Without the dialog: `runRevision({ draft, request, focus?, runner, rulesets?, locale?, maxRounds?, signal?, onRound?, strict?, stateless?, keepConversation? })`
from `@sfxcode/quillmancer-workshop-ui/editor` returns `{ ok, patch?, draft?, diff?, findings, answer, rounds, reason, error? }`;
`describePatch(draft, patch)` gives the preview list. The loop is a conversation: runners that keep it (the providers
proof of concept) work best; for a stateless function pass `stateless: true`. Errors the story already had are matched to the
patched story by the item's ref (not its list position), so a shifted old error stays `preexisting` and a new one fails the
patch; a patch that changes nothing (also a `set` to the same value) is not ok. The correction prompts use the run's
`locale`. A continuation may start with prose, re-open the fence or restart the whole answer. A `reset` that throws gives
`reason: 'error'` with `error` set and no rounds (also in `runPrompt`).

How a game system joins: [docs/building-a-ruleset.md](docs/building-a-ruleset.md).

## Storage

Ideas go through an `IdeaStorage` (`list`, `get`, `save(idea, id?, meta?)`, `remove`, `snapshots`). A record carries `meta`
for the host's own data (a status, a link to something made from the idea). The default keeps them in the Pinia Colada query
cache, and the cache persister writes that part to IndexedDB, so the workshop works without a backend. Add the
persister to the application's `colada.options.ts`:

```ts
import { workshopCachePersister } from '@sfxcode/quillmancer-workshop-ui/persist'
export default { plugins: [workshopCachePersister()] }
```

Applications that share an origin (two demos on one host) give each its own database: `workshopCachePersister({ database: 'my-app' })`.

The cache is the store here, so a cleared cache is a lost workshop: for data that must last, call
`useWorkshop().setStorage(...)` with a store of your own (a server, a database). An application's own persister leaves
the workshop out with `isWorkshopEntry`. Use the module client-side only (`ssr: false`).

`pnpm --filter @sfxcode/quillmancer-workshop-ui playground:build` builds the playground app in `playground/`.

## Markdown and streaming

Story texts and the streaming answer are rendered with Comark (`comark/core`, no plugins). Raw HTML, Comark components, attributes and frontmatter stay plain text; only an allowlist of plain tags and http(s)/mailto links is kept, and a host's `Prose*` components are not used. A text the parser cannot handle is shown as one plain paragraph. While a run streams, the answer so far is shown in a box labelled `Round N: answer so far` (`aria-busy`); it is cleared when the round ends and a continuation round shows only its own part.
