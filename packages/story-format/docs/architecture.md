# Architecture

The package is a pipeline of small, pure functions. None of them throws on bad input: every problem becomes a
`Finding` with a JSON path, so the application can show it, and a correction prompt can point the AI at it.

```
AI answer (text)
  │ readDraft ─────────── find the JSON, repair slips, detect a cut-off answer, merge parts
  │   └ joinContinuation  glue a cut-off answer and its continuation
  ▼
object
  │ fixNames ──────────── put fixed names back in their exact spelling (optional, before the check)
  │ checkDraft
  │   └ upgradeDraft ──── lift older format versions
  ▼
StoryDraft + findings ──── the application imports it; names of external refs go through createMatcher
```

## Layers

The package has three layers, each using only the ones above it: the **format** (reading, checking, schema and prompt text of
a draft), the **idea** (the document written before a story exists, with name matching) and the **workshop** (the contract
an editor uses to build the idea, its completeness and catalogue helpers). The workshop layer has its own entry,
`@sfxcode/quillmancer-story-format/workshop`; the root entry exports everything, so both import styles work.

## Findings (`findings.ts`, `locales/`)

```ts
interface Finding { level: 'error' | 'hint', path: string, code: MessageCode, params?: Record<string, string | number> }
```

- **error** blocks an import, **hint** only informs (a repaired comma, a free link role).
- `path` is a JSON path such as `entries[3].links[0].target`; empty for the whole answer.
- The text comes from `code` and `params` through `locales/en.ts` or `locales/de.ts` (`message`, `findingText`,
  `findingLine`). Both locales have the same keys; `MessageCode` is the key type, so a missing text is a type error.

## Reading (`read.ts`)

`readDraft(answer)` returns `{ data?, findings, truncated }`.

1. **Find the object.** The text is scanned from the first `{`, tracking strings and nesting, so brackets inside
   strings don't count. Text before or after it is a hint (`textBeforeJson`, `textAfterJson`).
2. **Parse strictly**, then, if that fails, again on a cleaned copy without comments (`//`, `/* */`) and without
   commas before a closing bracket – each repair a hint with its count. Anything else that is not JSON is an error
   with line and column (`invalidJson`).
3. **Cut-off answers.** When the first object never closes, the answer is `truncated` (an error) – the application
   asks the AI to continue (`correctionPrompt({ truncated: true })` in `@sfxcode/quillmancer-prompt-kit`).
4. **Pieces.** A cut-off answer with its continuation pasted below it (each in a code fence) is joined with
   `joinContinuation` and read again. The continuation often repeats the last line or the last characters; that
   overlap is dropped, whitespace at the seam is kept.
5. **Parts on purpose.** Objects with `part` and `parts` are merged: the first part brings the envelope and the
   campaign, the lists are concatenated (`partsMerged`; `missingParts` when some are absent).

## Checking (`check.ts`, `migrate.ts`)

`checkDraft(data, options)` returns `{ draft?, findings }`. In order:

1. **Version.** `upgradeDraft` lifts the draft step by step through `MIGRATIONS`; a newer version or one without a
   path is an error.
2. **Envelope.** Format id, campaign object, lists (missing ones become empty).
3. **Refs first.** All entry and encounter refs are collected before any link is checked, so links may point
   forward. A ref is `type:key` (`REF_PATTERN`), its prefix must equal the type, and it must be unique.
4. **Entries.** Known type (core plus `options.types`), name present, `parent` of the same type and not itself,
   link targets that resolve, roles (core plus `options.roles`), refs inside `fields` (`ref:` values), mentions
   `@[type:key]` in texts, rumor truths and sources.
5. **Clues.** Links with role `clue` to a secret and rumors with it as `source` are counted; fewer than
   `minClues` (default 3) is a hint.
6. **Encounters** (place and participants) and **sessions** (unique numbers, links in sections).

A target resolves when it names an entry, an encounter where one is allowed, or uses one of
`options.externalPrefixes`. External refs are the application's business: it matches their names itself.

## Fixed names (`names.ts`)

A game master's names must stay exactly as written; AIs translate them, drop special characters or change a letter.
`fixNames(data, names)` walks every text of the read object and replaces close variants (same spelling-neutral key,
or one edit away, longest names first) with the exact spelling, reporting each variant once (`nameFixed`). Plain
inflection endings are not treated as typos, and references (`npc:…`) are never touched.

## Matching names to a catalogue (`match.ts`)

`createMatcher(items, options)` builds an index of a catalogue (creatures, countries, gods …); `match(input, clues)`
answers `{ kind: 'exact' | 'fuzzy' | 'none', match?, candidates }`.

- **Normalisation:** lower case, accents and marks removed, ligatures split, punctuation as spaces.
- **Exact:** the name, an alias, or a choice the user made earlier (`remembered`).
- **Fuzzy:** `similarity` – edit distance (optimal string alignment) relative to the longer name, or containment
  of the shorter name in the longer one (from 4 letters; 3-letter names only as a whole word, scored lower). Shared
  `tags` add a ranking bonus.
- **Safety:** a fuzzy match needs `minScore` (0.8) **and** a lead of `margin` (0.05) over the second candidate;
  otherwise the result is `none` with candidates, and the user decides.
- Language-specific forms (plurals, inflections) come in through `variants`.

## Describing the format (`spec.ts`, `schema.ts`)

`describeFormat` and `storySchema` take the same `SpecOptions` (types with descriptions, fields per type, external
prefixes, extra roles, minimum clues, extension ids). The schema describes the shape only and allows unknown keys,
so a schema-valid draft is never refused for an extra key; the rules across the draft stay with `checkDraft`.

## Design decisions

- **Forgiving reader, strict checker.** Repairs are cheap and reported; anything that would change meaning is an
  error.
- **No exceptions.** An application gets findings, never a crash, from any input.
- **Neutral core, extensions for systems.** Everything a game system adds comes in through options; the package
  knows no system, world or book.
- **Paths everywhere.** Every finding points at its place, so corrections can be precise.
