# The story format: specification

Format `quillmancer/story`, version 1.

This is the specification of the format. It does not depend on the TypeScript code of this package: a person can write a
valid draft from it, and any other implementation can read and check one. Three files back it up and a test keeps
them in step: the JSON Schema (`storySchema()`, shape only), the fixture drafts (`test/fixtures/drafts/`, section 14)
and this text. Where the schema cannot say it (refs that must resolve, clues per secret), this text does.

A campaign is one JSON object: entries (places, people, secrets …), encounters and sessions. The format is made to be
written by a chat AI and read by an application, so it is small, flat and forgiving: references are short text keys,
unknown keys are kept, and the reader repairs the usual slips (section 1).

Terms: the JSON object is a **draft**; it holds the **story** of a campaign (the root key is `campaign`, the name and
descriptions of the whole). Every entry has its type twice, in `type` and as the prefix of its `ref`; that is deliberate,
because a chat AI often gets one of the two wrong and the check can then tell which entry is meant (`refTypeMismatch`).

Words: **must** is an error when broken, **should** is a hint. A finding is `{ level, path, code }` (section 11): `error`
blocks an import, `hint` only informs. `path` is the JSON path of the place it is about, such as
`entries[3].links[0].target`; it is empty when the finding is about the whole answer.

## 1. Reading an answer

An answer comes as text. A reader finds the draft in it like this:

1. A leading byte order mark is dropped and line ends are made `\n`.
2. If the text holds several objects with a number `part` (and `parts`, the total), they are **parts**: sorted by `part`,
   the first brings the envelope and the campaign, and the lists `entries`, `encounters` and `sessions` are joined.
   A missing part is an error (`missingParts`); a merge is a hint (`partsMerged`).
3. Otherwise the object is the first complete one that holds a draft key (`campaign`, `entries`, `encounters`,
   `sessions`, `format` or `part`), so braces in a sentence before it do not count; without one it starts at the first
   `{`. If the answer holds more such objects, only the first is read (`severalObjects`; `readPatch` reads the last one with an `ops` list instead). Text before it (a sentence, a code fence line) is skipped with a hint
   (`textBeforeJson`); the object ends at its closing bracket, found by tracking strings and nesting, and text after it
   is skipped with a hint (`textAfterJson`).
4. An object that never closes is a **cut-off** answer (`truncated`, error): the AI ran out of room.
5. Strict JSON is tried first. If it fails, comments (`// …`, `/* … */`) and commas directly before `}` or `]` are
   removed (hints `commentsRemoved`, `trailingCommasRemoved`) and it is parsed again. If that fails too, the answer is
   `invalidJson` (error, with line and column in the parameters).
6. When there is no `{` at all, the answer has `noJsonObject` (error). A result that is not an object is `notAnObject`.
7. A cut-off answer with its continuation below it, each in its own code fence, is joined: a continuation that starts again
   at the cut line or repeats the last characters has that overlap dropped (`partsJoined`, hint).

## 2. Envelope

```json
{ "format": "quillmancer/story", "version": 1, "extensions": ["my-system"], "idea": "optional id of the idea",
  "campaign": {}, "entries": [], "encounters": [], "sessions": [] }
```

| Key | Meaning |
|---|---|
| `format` | `quillmancer/story`; another value is a hint (`unknownFormat`) and the draft is read as the story format anyway |
| `version` | `1`, `"1"` and `"1.0"` are all read; missing means the current version; a newer one is an error (`newerVersion`) |
| `extensions` | ids of the extensions the draft uses (section 12) |
| `idea` | id of the idea document the draft was written from (appendix) |
| `campaign` | required, an object (section 3) |
| `entries`, `encounters`, `sessions` | lists; a missing list is an empty list; a value that is not a list is an error (`notAList`) |

Other keys are kept and not checked.

## 3. campaign

| Key | Meaning |
|---|---|
| `name` | required |
| `description` | for the game master only |
| `playerDescription` | spoiler-free, for the players |

## 4. Refs

A **ref** names an entry or an encounter: `type:key`. The type is a letter followed by letters and digits, the key lower-case
letters, digits and dashes, starting with a letter or a digit: the pattern `^([a-z][a-zA-Z0-9]*):([a-z0-9][a-z0-9-]*)$`.
Examples: `place:grey-mill`, `npc:oswin`, `enc:cellar-door`.

- Every entry has a ref; it must be unique in the draft and its prefix must be the entry's `type`.
- An **external ref** has a prefix that the application resolves itself, such as `creature:Wolf` for a creature of its
  catalogue. The name may hold spaces and capitals. It is not looked up in the draft.
- Wherever a ref is expected, a ref that points to nothing is an error (`unknownRef`).

## 5. Entries

An entry is an object:

| Key | Meaning |
|---|---|
| `ref` | required; a ref (section 4) |
| `type` | required; one of the entry types below |
| `name` | required |
| `parent` | ref of an entry of the **same type** (a tavern inside a village); never the entry itself |
| `tags` | list of words |
| `fields` | type-specific values, defined by the extension (section 12); a value that is exactly `ref:type:key` is a ref and must resolve, any other text is text, even when it starts with `ref:` |
| `links` | list of links (section 6) |
| `description` | for the game master |
| `playerInfo` | what the players may learn |

Entry types of the core:

| Type | What it is |
|---|---|
| `adventure` | the adventure itself: premise and frame |
| `place` | a location, from a region to a room |
| `npc` | a person |
| `faction` | a group with its own aims |
| `quest` | something the characters can set out to do |
| `secret` | something hidden that the story turns on; it should have clues (section 10) |
| `item` | an object of the story; no extra keys, the `description` says the rest |
| `clock` | a countdown that moves when time passes or the characters fail; fields `segments`, `filled` |
| `event` | something that happens at a time; field `when` |
| `note` | a note for the game master |
| `table` | a table to roll on; field `die`, key `rows` |

An extension may add types. A type that is neither core nor from an extension is an error (`unknownType`).

Texts (`description`, `playerInfo`, session and encounter texts) are plain text or light Markdown: paragraphs, lists, bold
and italics, no HTML. `@[type:key]` in a text mentions an entry or an encounter; a mention that points to nothing is an
error (`unknownMention`).

Some types carry extra keys:

- **places:** `rumors` (section 7) and `rooms`: `[{ "key", "name", "readAloud", "notes" }]`, `name` required.
- **npcs:** `conversations` (section 7).
- **clocks:** the core fields (in `fields`) `segments`, the number of segments, a whole number from 1, and `filled`, how many
  are filled now, a whole number from 0 up to `segments` (default 0). A wrong value is `invalidNumber`. What moves the clock
  belongs in the `description`.
- **events:** the core field `when`, free text (a date, a moment, "at midnight").
- **tables:** the core field `die`, free text such as `d6` or `d100`, and the key `rows`: `[{ "roll", "text" }]`, `text` required
  (`missingText`), `roll` a number or text such as `1-2`; mentions in `text` are checked. A table without a `die` is read in order.

The core fields are the same for every system; an extension may narrow one (for example to a few allowed segment counts).

## 6. Links

`links: [{ "target": "type:key", "role": "..." }]`. One direction is enough; the reader does not require the reverse. A link
may also be a plain ref string. `target` is a ref and must resolve. The `role` is free text; the core knows these:

| Role | Used for |
|---|---|
| `lives` | a person or group lives at a place |
| `works` | works at a place or for a person |
| `member` | belongs to a group |
| `leader` | leads a group or place |
| `host` | hosts at a place |
| `owner` | owns a place or an item |
| `hook` | draws the characters into something |
| `clue` | points to a secret (counts as a clue for it) |
| `seat` | the place where a group sits |
| `enemy` | opposes |
| `ally` | supports |
| `at` | takes place at, or is found at, a place |
| `target` | the goal or object of a plotline, plan or person |
| `patron` | gives the job: the person or group behind a plotline |

Roles are compared in lower case. Any other role is kept as free text and reported as a hint (`unknownRole`).

## 7. Rumors, conversations

**Rumors** on a place: `[{ "text", "truth", "source", "carrier" }]`. `text` is required. `truth` is `true`, `half` or `false`
(`unknownTruth` otherwise). `source` is the ref the rumor is about and counts as a clue for it; `carrier` is the ref of who
spreads it. Both must resolve.

**Conversations** on an npc: `[{ "title", "session", "place", "quest", "occasion", "goal", "opening", "topics", "ending",
"playerText" }]`, with `title` required and `topics` a list of `{ "topic", "answer", "withholds" }` (`topic` required).
`session` is a whole number from 1; `place` and `quest` are refs and must resolve (`unknownRef`); `@[…]` mentions in the
texts of a conversation are checked like any other mention.

## 8. Encounters

```json
{ "ref": "enc:key", "name": "...", "place": "place:key", "difficulty": "easy", "notes": "...",
  "participants": [{ "target": "npc:key" }, { "target": "creature:Wolf", "count": 3, "name": "optional label" }] }
```

| Key | Meaning |
|---|---|
| `ref` | required; the prefix is `enc` (`invalidEncounterRef` otherwise); unique |
| `name` | required |
| `place` | ref of a place |
| `participants` | list of `{ target, count?, name? }`; `target` is a ref, `count` a whole number from 1 |
| `difficulty` | `easy`, `medium`, `hard` or `deadly`: a rough scale for the table, not the rules of any system; an application maps it to its own |
| `notes` | text; mentions are checked |

An encounter is not an entry, but it can be the target of a mention and of a session link.

## 9. Sessions

```json
{ "number": 1, "title": "...", "adventure": "adventure:key",
  "sections": { "opening": { "text": "...", "links": ["place:mill", "enc:mill-night"] } } }
```

`number` is a whole number from 1, unique (`invalidSessionNumber`, `duplicateSessionNumber`); `title` is required. `adventure`
is a ref and must resolve (`unknownRef`). `sections` holds the preparation of one evening; each section is `{ "text", "links" }`, the links are refs of
entries or encounters, and the text may mention. The core knows these eight sections, a method for preparing one evening;
any other section name is allowed and kept, and its text and links are checked like those of the known ones:

| Section | Content |
|---|---|
| `characters` | what the characters bring to the evening |
| `opening` | how it starts |
| `scenes` | the scenes in order |
| `secrets` | the secrets that may come out |
| `places` | the places that matter |
| `npcs` | the people that matter |
| `encounters` | the encounters that may happen |
| `rewards` | what the characters may win |

## 10. Rules across the draft

These go beyond the shape; a JSON Schema cannot say them.

- Every ref used must exist in the draft or have an external prefix: link targets, `parent`, rumor `source` and `carrier`,
  `ref:` field values, encounter `place` and participants, session links.
- A parent must have the same type as the entry and must not be the entry.
- A **secret** should have at least three clues: links with role `clue` pointing to it, and rumors with the secret as
  `source`. Fewer is a hint (`fewClues`), not an error. The number is an option of the checker.
- A ref that is not valid is not registered: everything that points to it is unknown as well (each is its own finding).
- An entry whose `links`, `rumors` or `conversations` is not a list is `notAList` (a conversation's `topics` that is not a list is a hint only); an item of such a list that is not an object is
  `notAnObject`.

## 11. Findings

Every finding has a code. The codes are the contract; the wording of a message is the application's and its language.

| Code | Level | When |
|---|---|---|
| `noJsonObject` | error | no `{` in the answer |
| `textBeforeJson` | hint | text before the object was skipped |
| `severalObjects` | hint | the answer holds more than one story object; only the first was read |
| `textAfterJson` | hint | text after the object was skipped |
| `truncated` | error | the object never closes |
| `trailingCommasRemoved` | hint | commas before a closing bracket were removed |
| `commentsRemoved` | hint | comments were removed |
| `invalidJson` | error | not JSON, even after repair |
| `notAnObject` | error | the JSON (also when handed to `checkDraft` directly), a list item or an entry is not an object |
| `partsJoined` | hint | a cut-off answer and its continuation were joined |
| `partsMerged` | hint | the parts of an answer were merged |
| `missingParts` | error | a part of `parts` is missing |
| `unknownFormat` | hint | `format` is another value |
| `newerVersion` | error | `version` is newer than the reader knows |
| `unsupportedVersion` | error | `version` is older and has no migration path |
| `migrated` | hint | an older version was lifted to the current one |
| `missingCampaign` | error | no `campaign` object |
| `missingName` | error | a name or title is missing (campaign, entry, encounter, session) |
| `missingText` | error | a rumor has no text |
| `unknownTruth` | error | a rumor's `truth` is not `true`, `half` or `false` |
| `notAList` | error | a value that must be a list is not (a conversation's `topics` and a patch's `ops` aside: `topics` is a hint, see section 10) |
| `unknownType` | error | an entry's `type` is not known |
| `invalidRef` | error | an entry's ref is not `type:key` |
| `invalidEncounterRef` | error | an encounter's ref is not `enc:key` |
| `refTypeMismatch` | error | a ref's prefix is not the entry's type |
| `duplicateRef` | error | a ref is used twice |
| `unknownRef` | error | a ref points to nothing; the params may carry `nearest`, the closest ref of the draft, and the message then asks "Did you mean …?" |
| `unknownMention` | error | an `@[…]` mention points to nothing (`nearest` as for `unknownRef`); a hint in a rumor's `text` and a room's `readAloud` and `notes` |
| `unknownRole` | hint | a link role is not a core role |
| `parentTypeMismatch` | error | a parent has another type |
| `parentSelf` | error | an entry is its own parent |
| `parentCycle` | error | the chain of parents of an entry leads back to the entry |
| `fewClues` | hint | a secret has fewer clues than the minimum |
| `invalidNumber` | error | a number of a core key (clock `segments`, `filled`) is not a whole number in its range |
| `invalidSessionNumber` | error | a session number is not a whole number from 1 |
| `duplicateSessionNumber` | error | a session number is used twice |
| `missingKey` | hint | a room has no `name`, a conversation no `title` or a topic no `topic` (the JSON schema requires them) |
| `invalidConversationSession` | hint | a conversation's `session` is not a whole number from 1 |
| `unknownDifficulty` | hint | an encounter's `difficulty` is not `easy`, `medium`, `hard` or `deadly` |
| `invalidParticipantCount` | hint | a participant's `count` is not a whole number from 1 |
| `patchNotAnObject` | error | a patch or one of its operations (or an `entry`/`set` value that must be an object) is not an object |
| `patchUnknownOp` | error | an operation's `op` is none of `add`, `remove`, `replace`, `set`, `unset`, `campaign`, `replaceList` |
| `patchRefNotFound` | error | the `ref` (or `after`) of an operation matches no entry, encounter or session |
| `patchRefExists` | error | `add` or a renaming `replace` would use a ref that exists |
| `patchBadPath` | error | a `path` is empty, not a list of names, runs through a missing place, touches `ref`, or a `set` has no `value` |
| `patchReservedRef` | error | `add` of an entry whose ref starts with `session:` (reserved for the sessions list) |
| `notAPatch` | error | the answer or object read as a patch has no `ops` list (a whole draft, say): use `readDraft` for that |
| `patchIndexOutOfRange` | error | a list index in a `path` is beyond the end of the list |
| `patchRefRenamed` | hint | `replace` gave the entry a new ref; links and mentions to the old one were not rewritten |

Around the format, tools report more codes: `nameFixed` and the `idea…` codes (`ideaNotAnObject`, `ideaWrongFormat`,
`ideaLevelAdjusted`, `ideaNoTitle`, `ideaNoContent`, `ideaUnknownExtension`, `ideaUnknownCreature`) for names that
were matched and for the idea document. They are not about a draft.

## 11a. Editing by patch

Long campaigns are revised with a **patch** instead of a whole new draft: `{ "format": "quillmancer/story-patch", "version": 1,
"ops": [ … ] }`. Operations run in order; an item is addressed by its ref: an entry (`npc:priest`), an encounter
(`enc:ambush`) or a session (`session:3`, its `number`; the prefix `session` is reserved for this).

| Operation | Shape | Effect |
|---|---|---|
| add | `{ "op": "add", "entry": {…}, "after": "ref" }` | inserts the whole item after `after`; with `"first": true` at the start; else at the end |
| remove | `{ "op": "remove", "ref": "…" }` | removes the item |
| replace | `{ "op": "replace", "ref": "…", "entry": {…} }` | replaces the whole item in place |
| set | `{ "op": "set", "ref": "…", "path": ["rooms", "2", "readAloud"], "value": … }` | writes the value at the path |
| unset | `{ "op": "unset", "ref": "…", "path": ["summary"] }` | deletes the key, or the item at a list index |
| campaign | `{ "op": "campaign", "set": {…}, "unset": ["key"] }` | writes or deletes top-level `campaign` keys |
| replaceList | `{ "op": "replaceList", "list": "entries", "items": […] }` | replaces a whole list (what `diffDrafts` writes for duplicate refs or items without a ref); each item is checked like `add` (`patchReservedRef`, `invalidRef`, `invalidSessionNumber`, and its ref must belong to the list; an item without a ref is left to `checkDraft`); `diffDrafts` leaves `null` list items out |

- A **path** is a list of names inside the item; list indexes are written as strings (`"2"`) and count from 0. Every step
  but the last must exist; the last key of an object may be new. A `set` on a list index must hit an existing item
  (`patchIndexOutOfRange` otherwise, never an append: replace the list or the entry for that); `unset` on an index removes
  the item and shifts the rest. The `ref` (a session's `number`) is not a path target: use `replace`.
- `replace` keeps the ref unless `entry.ref` differs. That **renames** the entry (`patchRefRenamed`, hint; `patchRefExists`
  if the new ref is taken). Nothing pointing at the old ref is rewritten, neither links, `parent`, rumors nor `@[…]`
  mentions: the check that runs afterwards reports them (`unknownRef`, `unknownMention`). `remove` works the same.
- **All or nothing**: when one operation is an error the patch is refused and nothing changes. An option `partial`
  applies the operations that work. After a patch applied, the whole draft is checked (section 10) and its findings are
  appended; they do not refuse the patch.
- A `null` value counts as a missing key (also in a patch, see section 1), so `null` is no value: use `unset`.
- A patch with an empty `ops` list is allowed: nothing changes and `applied` is `0`. A patch without `ops` is `notAPatch`. `add` with both `first: true` and `after` is `patchBadPath`; an entry whose ref starts with `session:` cannot be added to `entries` (`patchReservedRef`), so a custom entry type named `session` is not addressable by patch.
- The envelope (`format`, `version`, `extensions`, `idea`) is not patched.
- `replaceList` was added without raising `PATCH_VERSION` (still 1): a reader of an older release reports `patchUnknownOp` for it, not `newerVersion`.
- `readPatch(text)` reads a patch out of an answer like `readDraft` does (prose, fences, trailing commas, `truncated`);
  a cut-off patch is never applied. Of several objects in the answer it reads the last one with an `ops` list (empty allowed: an example before the real patch is skipped, also when the real patch is `{"ops":[]}`, "nothing to change"); a draft (no `ops`) after it is skipped, and a draft alone gives `notAPatch`. When an object is cut off after the chosen one (an example, then the real patch cut off) the answer is `truncated` and gives no patch, so the continue flow runs; a cut-off object before a complete one changes nothing. `diffDrafts(before, after)` gives the patch between two drafts (a `null` value counts as missing and is written as `unset`; lists with duplicate refs or items without a ref are written whole with `replaceList`), and `patchSchema()`
  its JSON Schema (`strict: true` for structured-output modes, where `set` takes a string, a whole number, a boolean or a
  list of strings; structured values go through `replace`).

## 12. Extensions

An extension makes the format fit a game system or an application. It may add: entry **types** (`shop`, `journey`), link
**roles**, **external prefixes** (`creature`, `god`), and the **fields** of a type with their allowed values. A draft names
the extensions it uses in `extensions`. What an extension allows is added to the core; nothing in the core is removed.
Field values that are refs are written `ref:type:key`.

## 13. Versions

`version` is a whole number. A reader reads its own version and older ones: for each version below the current one there is a
migration that lifts a draft by one version, applied in a row before the check (`migrated`). A version without a migration
path is `unsupportedVersion`; a newer version than the reader knows is `newerVersion` and nothing is guessed. Version 1
is the first, so no migration exists yet.

## 14. Conformance: the files that back this text

- **Fixture drafts**, `test/fixtures/drafts/`: valid and invalid drafts and messy answers as plain files, and a
  `manifest.json` with the exact findings each must give (level, code, path). Another implementation can run them
  without the TypeScript code. The README there says how.
- **JSON Schema**, `storySchema()` (draft 2020-12): the shape of section 2 to 9. It is lenient where the reader is: unknown
  keys are allowed, so a schema-valid draft is never refused for an extra key. `storySchema({ strict: true })` is the
  strict form for providers' structured-output modes: every key required, an unused optional key written as `null`
  (the reader takes a `null` object value as a missing key), `fields` as one closed object.
- **Tests:** `test/spec.test.ts` reads this text: the entry types, link roles, rumor truths, session sections and
  difficulties in it must equal the schema's, every finding code of the package must be in section 11 with the level the
  fixtures show, and the worked example in section 16 must pass the check.

## 15. Neighbours

Read on 2026-12-11 and 2026-12-12; not exhaustive. The Campaign Builder page was read only in part.

| | What it covers | What it does not (as far as read) | What the story format adds or does differently |
|---|---|---|---|
| Datasworn | Rules data of Ironsworn-family games (oracles, moves, assets) as JSON, with a language-neutral schema as the source, one data package per game, homebrew in the same format | A campaign or story as an AI writes it; checking an answer | We use its oracle tables as a ruleset (the pinned package, licence in the repository's decisions); the story format has no rules data of its own |
| Foundry Campaign Builder, LLM import format | Campaign content for one tool, with a page that describes the import file to an LLM (consistent placeholder ids, `[]` instead of `null`) | No schema file, validator, finding format or version policy found; bound to the tool | A checker with findings and paths, correction prompts, version policy, tool-independent. It has concepts we lack: `arcs` (session ranges), `fronts` with `dangers` (from Dungeon World) and a relationship web (`storyWebs`) |
| 5e-schema | Draft-07 JSON Schema for 5e modules: module, chapter, encounter, participant by `creature_id` | Almost no story elements; no AI use; defects in its schema files (`requires` for `required`, a typo, ids without digits) | Story elements (secrets with clues, rumors with a truth, clocks, factions), refs by key, the system-neutral core with extensions |

Only the shape of the split in 5e-schema (module, chapter, encounter, participant) is worth a closer look for sessions
and encounters. The checker with findings and correction prompts is the part none of the three has.

## 16. A draft from this text alone

This is a complete draft that passes the check. Every key is from sections 2 to 9.

```json
{
  "format": "quillmancer/story",
  "version": 1,
  "campaign": { "name": "The Silent Bells", "description": "A village whose bells stopped ringing.", "playerDescription": "A quiet village by a ford." },
  "entries": [
    { "ref": "adventure:bells", "type": "adventure", "name": "The Silent Bells" },
    { "ref": "place:greyford", "type": "place", "name": "Greyford", "description": "A muddy village. The miller, @[npc:miller], has not been seen.",
      "links": [{ "target": "npc:miller", "role": "lives" }],
      "rumors": [{ "text": "Lights were seen in the crypt at night.", "truth": "true", "source": "secret:cellar", "carrier": "npc:miller" }] },
    { "ref": "npc:miller", "type": "npc", "name": "Oswin the Miller",
      "links": [{ "target": "place:greyford", "role": "works" }, { "target": "secret:cellar", "role": "clue" }] },
    { "ref": "faction:cult", "type": "faction", "name": "The Hollow Choir", "links": [{ "target": "secret:cellar", "role": "clue" }] },
    { "ref": "secret:cellar", "type": "secret", "name": "The cellar below the mill", "description": "The choir meets there." }
  ],
  "encounters": [
    { "ref": "enc:cellar", "name": "The cellar door", "place": "place:greyford", "difficulty": "medium",
      "participants": [{ "target": "npc:miller" }, { "target": "creature:Wolf", "count": 2 }], "notes": "See @[secret:cellar]." }
  ],
  "sessions": [
    { "number": 1, "title": "The first night", "sections": { "opening": { "text": "The party reaches @[place:greyford].", "links": ["place:greyford", "enc:cellar"] } } }
  ]
}
```

(`creature:Wolf` is an external ref: with the core alone it needs the application to resolve it, so the check is run with
`creature` as an external prefix.)

## Appendix: the idea document (`quillmancer/idea`)

Before a story exists, a game master writes down what they want: `title`, `premise`, `tone`, `setting`, a level range
(`levelFrom`/`levelTo`, abstract numbers the system shows in its own terms), `groupSize`, `sessions`, hours, `detail`,
`lethality`, `reward`, free building `blocks`, `wantedCreatures` and `fixedNames`. A system's own settings live under
`extensions[name]`. It is read leniently like a draft: only something that is not an object is an error; everything
else is a hint and a default.

## Using this package

`describeFormat(options)` writes sections 2 to 9 as Markdown for a prompt, and `storySchema(options)` as a JSON Schema,
both from the same options (an extension's types, roles, fields), so the prompt, the schema and the checks do not drift
apart. `readDraft(text)` does section 1, `checkDraft(object, options)` sections 2 to 10 and 13, and the idea functions
(`normalizeIdea`, `checkIdea`, `ideaSkeleton`) the appendix.
