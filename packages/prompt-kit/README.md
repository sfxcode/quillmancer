# @sfxcode/quillmancer-prompt-kit

Small, system-neutral building blocks for tools that work with chat AIs: assemble a prompt from optional parts,
take the AI's answer back into a text or editor field, and ask the AI to correct or continue an answer.

It suits the "copy the prompt, paste the answer" workflow: the user talks to any chat AI they like, and the
application only builds prompts and reads answers – no API keys, no model calls.

> **Status:** part of the core packages of `sfxcode/quillmancer`. ES module with bundled type declarations.
> Licence: MIT (see `LICENSE`).

## What it does

| Area | Functions |
|---|---|
| Build a prompt | `section`, `bullets`, `joinBlocks` – empty parts drop out by themselves |
| Text helpers | `slugify` (file names), `shortenAtWord` (one context line), `promptSize` (characters, words) |
| Take an answer back | `cleanAnswer`, `markdownToHtml`, `markdownToText`, `htmlWithAnswer`, `textWithAnswer` |
| Correct an answer | `correctionPrompt` – errors with JSON paths, unknown names with candidates, or "continue" |
| Revise by patch | `revisePrompt` – asks for a patch instead of the whole draft; `patchCorrection` / `patchCorrectionFor` – correction wording for a patch conversation |
| Story only | `storyOnlySection({ minClues?, locale? })` – rules block for campaigns without a ruleset; `minClues` (default 3) should match your checker, `locale` (`en`/`de`) words the clue rule |
| Texts | `CORRECTION_TEXTS` in English and German, or your own `CorrectionTexts` |

## Quick start

```ts
import { bullets, joinBlocks, promptSize, section } from '@sfxcode/quillmancer-prompt-kit'

const prompt = joinBlocks([
  section('Task', 'Write a short village description.'),
  section('Wishes', [bullets(['gloomy', wish, 'a mill'])]),   // an empty `wish` drops out
  extraContext                                                  // '' or undefined drops out too
])
promptSize(prompt) // { characters, words } – show it before the user copies a long prompt
```

The user pastes the AI's answer back:

```ts
import { cleanAnswer, htmlWithAnswer, markdownToHtml } from '@sfxcode/quillmancer-prompt-kit'

const html = markdownToHtml(cleanAnswer(pasted))   // "**Mara** keeps the mill." → <p><strong>Mara</strong> keeps the mill.</p>
field.value = htmlWithAnswer(field.value, html, 'append')
```

The built-in Markdown handling is deliberately light (no dependencies). For full Markdown, pass your own renderer:
`{ render }` to `markdownToHtml` (type `HtmlRenderer`, returns HTML) or `{ renderText }` to `markdownToText` (type
`TextRenderer`, returns plain text). Both are synchronous and get the cleaned answer (`cleanAnswer`); they are not called
for an empty answer. The HTML of a custom renderer is used as is, so it must sanitise.

Parsers such as [Comark](https://comark.dev) (`parseMarkdown`) are async. Clean the pasted answer first, parse it, then
pass a synchronous renderer that closes over the result and checks that it was handed the text it parsed:

```ts
import { cleanAnswer, markdownToHtml } from '@sfxcode/quillmancer-prompt-kit'
import type { HtmlRenderer } from '@sfxcode/quillmancer-prompt-kit'

const cleaned = cleanAnswer(pasted)
const { nodes } = await parseMarkdown(cleaned)      // async, outside of the renderer
const html = sanitize(renderNodesToHtml(nodes))     // your renderer and sanitiser

const render: HtmlRenderer = (markdown) => {
  if (markdown !== cleaned) throw new Error('the renderer got a different text than the one that was parsed')
  return html
}
field.value = htmlWithAnswer(field.value, markdownToHtml(cleaned, { render }), 'append')
```

When a JSON answer has errors (found by your checker, e.g. `@sfxcode/quillmancer-story-format`):

```ts
import { correctionPrompt } from '@sfxcode/quillmancer-prompt-kit'

correctionPrompt({
  errors: [{ path: 'entries[0].links[0].target', text: 'place:mill does not exist' }],
  names: [{ path: 'encounters[0].creatures[0]', input: 'Giant Ratt', label: 'creature', candidates: ['Giant Rat'] }]
})
```

```
Your JSON answer for the campaign import has errors. Correct only these places and then output the complete JSON
again – only the JSON, without explanation.

- `entries[0].links[0].target`: place:mill does not exist

These names do not exist in the catalogue. Use exactly one of the names given or leave the place out:
- `encounters[0].creatures[0]`: "Giant Ratt" (creature) – possible: Giant Rat
```

`correctionPrompt({ truncated: true, errors: [] })` asks the AI to continue where it stopped instead.

To drive an answer to a valid result, `correctionLoop` repeats ask, check, correct. Model call and checker are injected, so
the kit stays free of providers and of the checker's package:

```ts
import { correctionLoop } from '@sfxcode/quillmancer-prompt-kit'

const out = await correctionLoop({
  prompt,
  run: (p, { signal }) => askModel(p, signal),                 // your conversation with the AI
  evaluate: (answer) => { const d = readDraft(answer); return { ok: d.ok, result: d.draft, findings: checkDraft(d).errors, truncated: d.truncated } },
  maxRounds: 3,                                                // default 3, integer >= 1
  onRound: info => showProgress(info.round)
})
out.reason // 'valid' | 'maxRounds' | 'aborted' | 'error'; out.rounds is the history, out.result the checked value
```

It stops at the first `ok`, never makes more than `maxRounds` calls and does not throw for `run`/`evaluate` errors. A
truncated answer gets the continue request and the new part is appended before the next check. Plain concatenation breaks
when the continuation starts with a code fence, splits a string or repeats the last line; pass `join?: (answer, part) => string`
(used only for a continuation; if it throws the loop ends with reason `'error'`). `stripFences(text)` removes a leading
code fence line (with or without a language tag such as `json`) and a trailing code fence line and trims nothing else:

```ts
join: (answer, part) => answer + stripFences(part)
```

## Revising by patch

For a long draft, ask for a patch instead of the whole draft. `revisePrompt({ request, draft?, refs?, focus?, patchSpec?, strict?, locale?, extra? })`
builds the prompt: the task, the draft (or excerpt), the valid refs, the patch format in compact text, and the rules (one
JSON object, `set`/`unset` for small edits, `replace` for large ones, no `null`, keep refs and mentions valid). `draft` is an
opaque string: send the whole draft, or only the focused entries plus the `refs` list, which saves tokens. `strict: true`
adds the note that `set` takes only strings, whole numbers, booleans or lists of strings and structured values need
`replace`. `patchSpec` replaces the built-in format text (`DEFAULT_PATCH_SPEC`), so a format change needs no kit release.
`locale: 'de'` only adds the rule to write new text in German; the instructions stay English.

```ts
import { correctionLoop, patchCorrectionFor, revisePrompt } from '@sfxcode/quillmancer-prompt-kit'

const out = await correctionLoop({
  prompt: revisePrompt({ request: 'Make the priest a villain.', draft: excerpt, refs, focus: ['npc:priest'] }),
  run: (p, { signal }) => askModel(p, signal),
  evaluate,                          // your checker: readPatch, then applyDraftPatch from story-format; findings = its errors
  buildCorrection: patchCorrectionFor
})
```

`patchCorrectionFor` asks the model to fix its PATCH (not to resend a draft) and lists the findings; for a cut-off answer it
asks to continue the same JSON object. `patchCorrection({ findings, truncated, locale? })` is the same with a language, and `patchCorrectionForLocale(locale)`
(`'en'`, `'de'` or own `CorrectionTexts`) returns a ready `buildCorrection` for that language.

## Documentation

- [docs/architecture.md](docs/architecture.md) – the modules and the rules they follow.
- [docs/recipes.md](docs/recipes.md) – complete flows: a field prompt, a JSON import with a correction loop.
- [../../rulesets/srd/docs/walkthrough.md](../../rulesets/srd/docs/walkthrough.md) – prompt, answer and correction loop with all four packages.

## For language models
[`llms.txt`](llms.txt) is the index; [`llms-full.txt`](llms-full.txt) holds this README and all docs in one file to paste
into a chat. It is generated: `pnpm exec jiti packages/prompt-kit/scripts/llms.ts` (a test fails when it is stale).

## Design rules

- System-neutral and own design: no game-system rules, names or data.
- No imports from outside the package and no dependencies; a boundary test in the host enforces this.
- Code, comments, tests and docs in English; German only in `src/locales/de.ts`.
- Answers are treated as text: AI-written HTML is never passed into an editor, links are reduced to their text.

## Development

Tests live in `test/` and run with Vitest (`pnpm vitest run packages/prompt-kit`).
