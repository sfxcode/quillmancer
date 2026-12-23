# Architecture

Four small modules, all pure functions of strings. Nothing here knows a game system, a model or an API: the
application decides what to ask, and the user carries prompts and answers between the application and the AI.

## Building prompts (`sections.ts`, `text.ts`)

A prompt builder usually has many optional parts (wishes the user may leave empty, context that may be missing).
Instead of `if` around every part, the helpers drop empty parts themselves:

| Function | Behaviour |
|---|---|
| `joinBlocks(parts)` | the parts that have text, separated by one blank line |
| `bullets(items)` | a Markdown list; empty items drop out; empty when nothing is left |
| `section(heading, body, level = 2)` | `## heading` and its body (a list of parts is joined by line breaks); empty when the body is empty |
| `shortenAtWord(text, max, minRatio = 0.6)` | one context line: whitespace collapsed, cut at the last space before `max` (not before `minRatio × max`), ` …` when cut |
| `slugify(text, { replacements, fallback })` | lower case, the caller's transliterations, accents dropped, other characters as dashes; `fallback` (`prompt`) when nothing is left |
| `promptSize(prompt)` | `{ characters, words }` to show before the user copies a long prompt |

Language-specific behaviour comes from the caller: `slugify` takes `replacements` (e.g. a language's own letters
spelled out) applied after lower-casing and before accents are dropped.

## Taking an answer back (`answer.ts`)

Chat AIs answer in light Markdown; editor fields take HTML, plain-text fields take text.

1. `cleanAnswer(answer)` – normalises line endings, removes a surrounding code fence, turns an HTML answer into
   plain text (with entities decoded) and trims outer blank lines. AI-written HTML never reaches the editor, with one exception: the HTML that a custom
   `render` returns is used as is, so such a renderer must sanitise.
2. `markdownToHtml(markdown)` – paragraphs, single line breaks as `<br>`, headings as `<h3>`, bullet and numbered
   lists, quotes, bold and italics. Inline code becomes plain text, links become their text (no links from an AI
   into the application). Everything else is escaped. `markdownToHtml(markdown, { render })` uses your own
   `HtmlRenderer` (`(markdown) => string`, synchronous) instead; the package never imports a Markdown parser.
3. `markdownToText(markdown)` – the same answer for a plain-text field: marks and heading signs removed, list
   markers kept as `- `, paragraphs kept. Takes `{ renderText }` (a `TextRenderer`) as its own option, so an HTML and a text renderer cannot be mixed up.
4. `htmlWithAnswer(existing, html, mode)` / `textWithAnswer(existing, text, mode)` – `replace` the field or
   `append` the answer (after a blank line for text).

## Correcting an answer (`correction.ts`, `locales/`)

`correctionPrompt(input, locale = 'en')` turns a checker's results into the next prompt:

```ts
interface CorrectionInput {
  truncated?: boolean                          // the answer was cut off: ask to continue, nothing else
  errors: { path: string, text: string }[]     // JSON path and the worded problem
  names?: { path: string, input: string, label: string, candidates: string[] }[]
}
```

- A cut-off answer gets only the request to continue exactly where it ended, without repeating anything.
- Otherwise: the intro, one line per error (`` `path`: text ``), and a block of unknown names with the catalogue
  candidates to choose from. The AI is asked to output the complete JSON again, only the JSON.
- Empty input gives an empty string.

Texts come from `CORRECTION_TEXTS.en` / `.de`, or the caller passes its own `CorrectionTexts` object (`truncated`,
`intro`, `names`, `possible`, `quote`). The checker supplies the error texts in the same language.

`storyOnlySection({ minClues, locale })` reuses the same table for its clue rule (`clues`, optional in own tables; English
is the fallback). `minClues` defaults to 3 and should equal the checker's `minClues`; the rest of the block stays English.

## The correction loop (`correctionLoop.ts`)

`correctionLoop({ prompt, run, evaluate, buildCorrection?, maxRounds = 3, signal?, onRound? })` resolves to
`{ ok, result?, answer, rounds, reason, error? }`. Everything with side effects is injected: `run(prompt, { round, signal })`
calls the model (a conversation, since later prompts refer to the previous answer), `evaluate(answer)` returns
`{ ok, result?, findings, truncated? }`.

- Round 1 sends `prompt`; after a failed check `buildCorrection({ answer, findings, round, truncated })` words the next one.
  The default `defaultCorrection` uses `correctionPrompt` (English; findings may be strings or `{ path?, text }` objects).
- It stops at the first `ok` (`reason: 'valid'`). After `maxRounds` failed rounds: `'maxRounds'`; no extra correction is built.
- `truncated`: the next prompt is the continue request and the new part is appended to the answer before `evaluate` runs
  again; otherwise the new answer replaces the old. `rounds[i].answer` holds only the part of that round, `answer` the whole.
- `run`, `evaluate`, `buildCorrection` and `onRound` errors end the loop with `reason: 'error'` and `error`; an aborted signal
  (checked before and after each model call) ends it with `'aborted'`. Finished rounds stay in `rounds`.
- An invalid `maxRounds` (not an integer >= 1) throws a `RangeError` before anything runs.
- `onRound` gets each round plus `ok` after its check, for progress display.

## Revising by patch (`revise.ts`)

`revisePrompt` is pure: it joins the sections Task, Current draft, Focus, Valid refs, Patch format and Rules, then `extra`;
empty parts drop out. The draft and the refs are opaque strings and lists from the caller; the kit does not import the
format's package. The patch format is plain text, `DEFAULT_PATCH_SPEC` (id `quillmancer/story-patch`, version 1), and
`patchSpec` replaces it. `strict` appends the strict-mode note. Only the language rule uses the locale table
(`CorrectionTexts.patch.language`, optional; the instructions stay English).

`patchCorrection({ findings, truncated, locale? })` words the next prompt of a patch conversation (`CorrectionTexts.patch`,
English fallback): fix the PATCH, list the findings, or continue the same JSON object when cut off. Findings are formatted
like in `defaultCorrection` (shared internal helper). `patchCorrectionFor` (English) has the `buildCorrection` signature of
`correctionLoop`; `patchCorrectionForLocale(locale)` returns the same for `'en'`, `'de'` or own `CorrectionTexts`.
`correctionLoop`'s optional `join(answer, part)` replaces the plain concatenation of a cut-off answer with its continuation
(only then; a throw gives reason `'error'`); `stripFences(text)` removes a leading and a trailing code fence line for use in it. The checker (`evaluate`) is the caller's: read the patch with `readPatch`, apply it with
`applyDraftPatch`, and return its errors as findings.

## Why this split

The package holds what every AI feature of a roleplaying tool repeats; the prompts themselves (what to ask for a
village, a campaign, a character) stay in the application, because they carry its game system.
