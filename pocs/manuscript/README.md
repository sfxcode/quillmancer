# @sfxcode/quillmancer-manuscript

A one-way renderer from the Quillmancer story format to a Markdown book: the base of a manuscript that the author goes on
writing. Pure functions, no files, no game system.

> **Proof of concept.** It exists to find out whether a story draft makes a useful book skeleton. It is `private` and has
> no stable API.

```ts
import { renderBook } from '@sfxcode/quillmancer-manuscript'

const { markdown, chapters, warnings } = renderBook(draft)
```

## The book
| Chapter | Content |
|---|---|
| Overview | campaign description and the text for the protagonists |
| Background | the adventure entries: what led to the conflict |
| Adventure hooks | entries that draw the characters into something (links with the role `hook`) |
| Chapter N: Title | one chapter per session (the story format's sessions are the book's numbered chapters); its sections in the order of an evening's preparation |
| Places | a tree through `parent`, with rooms (read-aloud text as quotes) and rumors |
| Cast of characters, Organizations, Plotlines, Events, Notes | entries with fields, tags, conversations, connections |
| Secrets and clues | each secret with the entries that lead to it (links with the role `clue`, rumors that name it) |
| Set pieces | the encounters: place, difficulty and participants |
| Handouts | what the protagonists may be shown, from all entries in one place |
| Appendix A, B, C | tables (rolls and results), items, countdowns, lettered in this order when present |

- **Links:** `@[type:key]`, link targets and `ref:` field values become `[Name](#anchor)`. A ref that points to nothing is
  written as plain text and reported in `warnings`. Under an entry, "Appears in" lists the chapters (sessions) that use it.
- **Gaps for the author:** a place or person without a description, a secret without clues, an empty table and an
  unprepared session get `> **TODO:** …` (`gaps: false` leaves them out).
- **What the protagonists know** (`playerInfo`) is a separate quote under the GM text, so it can be lifted out as a handout.

## Neutral by design
The package knows no game system and takes no rules content: the book holds the story only, and the chapter prompt
forbids rules values (stat blocks, difficulty numbers, damage). Rule-based content is not part of it.

## Writing a chapter with a chat AI
The renderer leaves gaps; a chat AI can fill them one chapter at a time (a session is one chapter), so it fits in a chat:

```ts
import { chapterCorrectionPrompt, chapterPrompt, checkChapter, renderBook } from '@sfxcode/quillmancer-manuscript'

const book = renderBook(draft)
const prompt = chapterPrompt(book, 'session-1', { style: 'grim and quiet' }) // paste into a chat
const check = checkChapter(book, 'session-1', answer)                         // check.markdown replaces the chapter
const again = chapterCorrectionPrompt(check)                                  // empty when the answer is fine
```

The prompt carries the task, the names of the book (so links stay consistent) and the chapter. The AI must keep every
name, fact, anchor and link, replace the `TODO` marks and not invent named characters or places. The prompt forbids
rules values of any game system. The check
finds a wrong heading, `TODO` marks left, `@[ref]` syntax, lost anchors or links and links to nothing, and turns them into
a correction prompt (prompt-kit's `correctionPrompt`).

## Scripts
```
pnpm exec jiti pocs/manuscript/scripts/render.ts <answer.txt|draft.json> <out-dir> [--title "Name"] [--no-gaps]
```

Writes `<out-dir>/book.md` and `<out-dir>/chapters/NN-<id>.md`, one file per chapter, replacing what was there.
An unreadable or cut-off answer prints its findings and exits with code 1.

```
pnpm exec jiti pocs/manuscript/scripts/chapter.ts list|prompt|check <answer.txt|draft.json> [chapter-id] [chapter-answer.md]
```

`list` prints the chapter ids, `prompt` the prompt for one chapter, `check` prints a correction prompt and exits with code 1
when the answer has problems.

## Licence
MIT (see `LICENSE`).
