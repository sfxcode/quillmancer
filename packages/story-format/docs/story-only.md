# Story-only profile

A campaign story with no ruleset: the core types of the format, nothing else.

| Allowed | Not allowed |
|---|---|
| the 11 core entry types, the core link roles, `enc:` encounters as narrative text, sessions with sections | ref prefixes beyond the core types and `enc`, `extensions`, `fields` on entries, `rules` on encounters, stat blocks |

## Pieces

- `describeStoryOnly()` (story-format): the format description for the prompt, core only.
- `storyOnlySection()` (prompt-kit): the prompt block with the rules above, put after the facts.
- `checkStoryOnlyDraft(answer)` (story-format): the normal `checkDraft` with no options, plus `outside`, a list of what the
  profile does not allow (`extensions`, `fields`, `rules`, `externalRef`) with its path. These are not findings, so the
  finding-code table does not change.
- `attachCredits(draft, sources)` (story-format): adds one `note:credits` entry with a line per source. A source is
  `{ name, text }`; the text is the credit the licence asks for, word for word. A source package exports its own
  (`ORACLES_CREDIT` in ruleset-oracles, whose text is checked against its `ATTRIBUTION.md`).

## Run

`rulesets/oracles/test/storyOnly.test.ts` runs the loop: facts from the oracle generators (settlement and its
trouble, a nearby place, three people, a spark as the turning point), the prompt, a stand-in answer (written by code, not
by a model), the story-only check with no ruleset loaded, and the credits. The oracle tables have no separate "turning
point" table, so the spark and the settlement troubles serve as turning points.

Only CC-BY or CC0 sources may be added, and never the non-commercial parts (as with Ironsworn).

## Not yet measured

The story-only prompt has not been run against a chat AI yet; its saved answers still have to be collected.
