# Fixture drafts

Drafts of the story format as plain files, with the findings each one must give. They do not depend on the TypeScript
code: any implementation of the format can read them and compare.

- `valid/` – drafts that are read and checked without errors.
- `invalid/` – a valid draft (`valid/full-campaign.json`) with one defect each.
- `messy/` – answers as text, the way a chat AI hands them over: JSON with prose around it, trailing commas, comments, cut
  off, no JSON at all, not JSON, links by name instead of by ref. They are written by hand after the slips that
  chat answers show; they are not recorded answers.
- `manifest.json` – every case: `file`, `description` and `expect`, the exact list of findings.

## How to use a case

1. Read the file as text and find the JSON object in it (the reader strips a code fence and sentences around it).
2. Parse it; check it against the format with the default options (core types, core link roles, three clues per secret).
3. Collect the findings of both steps. They must equal `expect` as a set: each has a `level` (`error` or `hint`), a `code`
   and a `path` (the JSON path of the place it is about, empty when the finding is about the whole text).

Findings of reading, with the path left empty: `noJsonObject`, `textBeforeJson`, `textAfterJson`, `truncated`,
`trailingCommasRemoved`, `commentsRemoved`, `invalidJson`. All the others come from the check.

A defect often has knock-on findings (a ref that is not valid makes every link to it unknown); the list holds all of them.

## Real answers

Answers a real AI gave, kept as they came, belong in a `real/` folder next to these, with a case in the manifest. None
are in here yet. Add one whenever a chat answer shows a slip these files do not cover.
