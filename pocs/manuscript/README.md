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

## Obsidian vault export
`draftToVault(draft, options?)` turns a draft into `{ files: [{ path, content }], findings }`: one note per entry,
encounter and session, plus an index note. Pure and deterministic (no files, clock or randomness); English headings only.

```ts
import { draftToVault } from '@sfxcode/quillmancer-manuscript'

const { files, findings } = draftToVault(draft, { includeIndex: true, frontmatter: true, folders: { npc: 'People' } })
```

```
pnpm exec jiti pocs/manuscript/scripts/export-vault.ts <answer.txt|draft.json> <out-dir> [--force] [--no-index] [--no-frontmatter]
```

The script re-checks every path (`safeJoin`) and refuses to write outside `<out-dir>`; it refuses to overwrite existing
files unless `--force` (then nothing is written at all). To use the result, open `<out-dir>` in Obsidian
("Open folder as vault").

**Layout.** `<Campaign name>.md` (index, notes grouped by folder) at the root; `Places/`, `NPCs/`, `Factions/`, `Quests/`,
`Secrets/`, `Items/`, `Clocks/`, `Events/`, `Notes/`, `Tables/`, `Adventures/` per entry type (`TYPE_FOLDERS`; an unknown
type gets its title-cased plural, `caravanStop` becomes `Caravan stops`; override with `folders`), `Encounters/` and
`Sessions/Session NN.md`.

```markdown
---
ref: "place:chapel"
type: place
name: "The Chapel: Old"
tags:
  - place
parent: "[[Greyford]]"
---
Home of [[Anselm]].

## Rumors

- #rumor/half Lights in [[The Chapel Old]]. (told by [[Anselm]]; about [[The crypt]])
```

**Mapping.**
- `@[type:key]`, link targets, `parent`, rumor `source`/`carrier`, conversation `place`/`quest`/`session`, encounter
  `place`, session `adventure` and section links, and `ref:` field values become `[[Note name]]`. The mention syntax has
  no display text, so no `[[Name|text]]` alias is written.
- A ref that points to no note stays as written and is reported as a hint (`unknownMention`, `unknownLink`,
  `unknownParent`). External refs (`creature:Wolf`) are kept as text without a finding.
- Frontmatter: `ref`, `type`, `name`, `tags` (type plus entry tags, spaces become `-`), `parent`, and the entry's `fields`
  as properties (`field_` prefix if a name clashes). `aliases` is not written: the format has no alternate names. With
  `frontmatter: false` the same facts are a list at the top of the note.
- Body: description, players' knowledge as a quote, rooms as headings (read-aloud as a quote), rumors as a list with
  `#rumor/<truth>` tags, conversations and topics, table rows, encounter participants, `## Links` with the role.
- Names: illegal characters (`\ / : * ? " < > | # ^ [ ]`) become spaces, whitespace is collapsed, dots and spaces are
  trimmed, `..` never survives, Windows device names get `_` (`CON_`), at most 80 characters. One shared table gives every
  note a name that is unique case-insensitively across the vault (Obsidian links by name); a clash is solved by
  `Name (key)`, first come first served, and reported as a `renamedNote` hint. Links read the same table, so none dangle.

**Not exported.** `format`, `version`, `extensions`, `idea`, campaign keys other than `name`, `description` and
`playerDescription`, entry keys that the format does not define, and a session's backlinks (Obsidian shows them itself).

The output folder itself must be a directory: a file or a dangling symbolic link there is refused with a reason. When a
write fails halfway the script stops, lists the files already written and the ones not written, and exits non-zero; it
deletes nothing.

**Limitations.** The export script refuses to write through a symbolic link (a folder below the output folder, or a file,
also a dangling one) and to leave the output folder; the output folder itself may be a link. Before writing it checks the target, creates
folders one level at a time (each must be a real directory under the real output folder), checks the parent again right
before `open` (`O_NOFOLLOW`, plus `O_EXCL` without `--force`), and after writing compares the open file with its path (same
device and inode, real path under the real output folder). **Not prevented:** a process that swaps a folder for a symlink
in the short gap between the last check and `open` (Node has no `openat`); with `--force` the target is truncated at `open`,
so a redirected write may overwrite a file outside. **Detected:** such a swap is found after the write; the script then
stops with an "escaped the output directory" error that names the file, counts it as failed, and deletes nothing (check
where the file went). Note names lose Unicode format characters (bidi overrides, zero-width, BOM) and control
characters, are NFC, and avoid Windows device names (`CON`, `con .txt`, fullwidth `Ｃｏｎ`, `COM¹`) in the part before the
first dot. Folders that differ only in case (`NPCs`, `Npcs`) are one folder, the first spelling wins. Text is copied as Markdown; a literal `[[x]]` typed into a text is not checked. No import back.

## Licence
MIT (see `LICENSE`).
