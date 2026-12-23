# @sfxcode/quillmancer-story-format

A system-neutral JSON format for roleplaying campaigns written by a chat AI – and the code that turns an AI's
answer into a checked draft your application can import.

A chat AI is good at writing a campaign but bad at writing valid data: it wraps JSON in prose, adds comments and
trailing commas, stops in the middle, invents references and misspells names. This package reads such answers
forgivingly, says precisely what is wrong (with JSON paths, in English or German), and gives you the texts to ask
the AI for a correction.

> **Status:** part of the core packages of `sfxcode/quillmancer`. ES module with bundled type declarations.
> Licence: MIT (see `LICENSE`).

## Who writes what
The application brings the facts (rules values, rolled names, catalogue entries); the AI writes only the story around them.
That is why the format holds places, people, secrets, clues and sessions, and leaves numbers of a game system to an
extension. A campaign here is the **story** of a campaign: the JSON object is called a draft, its root key `campaign`.

## Three layers
| Layer | Files | Import |
|---|---|---|
| Format: read, check, describe a draft | `format`, `read`, `check`, `schema`, `spec`, `migrate`, `findings`, `locales` | root |
| Idea: what the game master wants before a story exists | `idea`, `names`, `match`, `profile` | root |
| Workshop: contract for an editor, prompt building blocks, completeness | `workshop`, `completeness`, `workshopTools` | `@sfxcode/quillmancer-story-format/workshop` (the root exports it too) |

Only the first layer is the format. The others are optional helpers that use it.

## For language models
[`llms.txt`](llms.txt) is the index; [`llms-full.txt`](llms-full.txt) holds the specification, the story-only profile and
a valid example in one file to paste into a chat; [`story.schema.json`](story.schema.json) is the JSON Schema. The last
two are generated: `pnpm exec jiti packages/story-format/scripts/llms.ts` (a test fails when they are stale).

### Strict structured output
Providers' strict JSON modes (OpenAI-style `strict: true`, Anthropic and Gemini structured outputs) accept a smaller
JSON Schema. `storySchema({ ...options, strict: true })` (also committed as [`story.strict.schema.json`](story.strict.schema.json))
is the profile for them; pass it as the provider's response schema, e.g. `response_format: { type: 'json_schema',
json_schema: { name: 'story', strict: true, schema } }`. The reader takes the answer as it comes:

- Every object has `additionalProperties: false` and lists all its keys in `required`. A key the model has nothing for is
  `null`: an optional key is `{ "anyOf": [T, { "type": "null" }] }` (`anyOf`, not `type: [T, "null"]`, because every
  strict provider takes it, also for enums and unions).
- `readDraft` and `checkDraft` read a `null` object value as a missing key, at any depth (`stripNulls` does the same on
  its own). A `null` on a required key is still the error it was (`missingName`); a `null` in a list is still a wrong item.
- Keywords used: `type`, `properties`, `required`, `additionalProperties`, `items`, `anyOf`, `enum`, `pattern`, `minimum`,
  `description`, `title`. Left out: `$schema`, `$id`, `const` (a one-value `enum`), `oneOf` (`anyOf`: a ref or a
  `{ target }` object for links and participants), `allOf`/`if`/`then`, and `format`, `minLength`, `maxLength`. Providers
  that do not take `pattern` or `minimum` (some SDKs strip them) still get a draft that `checkDraft` judges.
- Limitation: `fields` is an open object per type in the lenient schema, which strict modes cannot express. In the strict
  profile it is one closed object with every field key declared for any type (`segments`, `filled`, `when`, `die` and
  the keys of `options.fields`), each nullable, with `enum` where every declaring type lists values and `string`
  where no type is declared. A field that no type declares cannot be written, and a key shared by types with different
  definitions is merged (a string unless all agree).
- Limitation: the rules across the draft (refs that resolve, clues per secret) stay with `checkDraft`, as ever.

## Editing by patch
Revise a long campaign with a small answer: a patch is `{ format: 'quillmancer/story-patch', version: 1, ops }` with the
operations `add`, `remove`, `replace`, `set`, `unset` (by ref and path) and `campaign`; the specification is section 11a of
[`docs/format.md`](docs/format.md).

```ts
const { patch } = readPatch(answer) // prose, fences and cut-off answers as with readDraft
const { draft, findings, applied } = applyDraftPatch(current, patch, { externalPrefixes: ['creature'] })
// draft is a copy; undefined when an operation failed (all or nothing, `partial: true` to skip bad ones).
// findings: the operations' errors, then checkDraft's on the result (a link to a removed entry shows up).
const changes = diffDrafts(before, after) // the smallest patch; apply(before, changes) equals after
```

Renaming an entry (`replace` with another ref) or removing one does not rewrite links and mentions: the check reports them.

## What it does

| Step | Function | Result |
|---|---|---|
| Describe the format for the AI | `describeFormat(options)`, `storySchema(options)` | Markdown for the prompt, JSON Schema |
| Read the answer | `readDraft(answer)` | the JSON object, findings, `truncated` |
| Join a cut-off answer | `joinContinuation(first, next)` | one text without the repeated overlap |
| Lift older versions | `upgradeDraft(data)` | the draft in the current version |
| Check it | `checkDraft(data, options)` | a normalised `StoryDraft` and findings |
| Edit by patch | `readPatch(answer)`, `applyDraftPatch(draft, patch, options)`, `diffDrafts(a, b)`, `patchSchema()` | a revised copy of the draft, findings (see "Editing by patch") |
| Restore fixed names | `fixNames(data, names)` | names in their exact spelling |
| Match names to a catalogue | `createMatcher(items).match(input)` | exact, fuzzy or candidates |
| Plan before writing | `normalizeIdea`, `checkIdea`, `ideaSkeleton` | the campaign idea as a second document |
| Word the findings | `findingText(f, locale)`, `findingLine(f, locale)` | readable messages |

## Quick start

```ts
import { checkDraft, findingLine, readDraft } from '@sfxcode/quillmancer-story-format'

const answer = 'Here is your campaign:\n```json\n{ "format": "quillmancer/story", "version": 1, ... }\n```'

const read = readDraft(answer)
if (read.truncated) {
  // The AI stopped early: ask it to continue, then readDraft(joinContinuation(answer, continuation))
}
if (read.data) {
  const { draft, findings } = checkDraft(read.data, { externalPrefixes: ['creature'] })
  for (const f of [...read.findings, ...findings]) console.log(findingLine(f))
  // e.g. "campaign.name: Name or title is missing."
  if (draft && !findings.some(f => f.level === 'error')) importIntoYourApp(draft)
}
```

Text before the JSON, comments and trailing commas are repaired and reported as hints (`textBeforeJson`,
`commentsRemoved`, `trailingCommasRemoved`); broken references, missing names or duplicate refs are errors.

## The format in one minute

```json
{
  "format": "quillmancer/story",
  "version": 1,
  "extensions": ["my-system"],
  "campaign": { "name": "The Drowned Bell", "description": "for the game master", "playerDescription": "spoiler-free" },
  "entries": [
    { "ref": "place:mill", "type": "place", "name": "The Old Mill" },
    { "ref": "npc:mara", "type": "npc", "name": "Mara Venn", "links": [{ "target": "place:mill", "role": "works" }] }
  ],
  "encounters": [{ "ref": "enc:mill-night", "name": "Night at the mill", "place": "place:mill", "participants": [{ "target": "creature:Wolf", "count": 3 }] }],
  "sessions": [{ "number": 1, "title": "Arrival", "sections": { "opening": { "text": "...", "links": ["place:mill"] } } }]
}
```

Entries are referenced as `type:key`. Core types: `adventure`, `place`, `npc`, `faction`, `quest`, `secret`, `item`,
`clock`, `event`, `note`, `table`. An application adds its own through an **extension**. See
[docs/format.md](docs/format.md) for the full reference.

## Documentation

- [docs/format.md](docs/format.md) – the format: envelope, entries, refs, links, encounters, sessions, rules.
- [docs/architecture.md](docs/architecture.md) – how reading, upgrading, checking and matching work inside.
- [docs/extending.md](docs/extending.md) – writing an extension for your game system and application.
- [../../rulesets/srd/docs/walkthrough.md](../../rulesets/srd/docs/walkthrough.md) – a complete extension at work, from idea to checked campaign.

## Design rules

- System-neutral and own design: no game-system rules, world names, data or book text. Neutral names in tests.
- No imports from outside the package and no dependencies; a boundary test in the host enforces this.
- Code, comments, tests and docs in English; German only in `src/locales/de.ts`.
- Never throws on bad input: everything becomes a finding with a path, a code and parameters.

## Development

Tests live in `test/` and run with Vitest (`pnpm vitest run packages/story-format`).
