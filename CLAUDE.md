# Quillmancer

pnpm workspace of system-neutral libraries for AI-written roleplaying campaigns. See `README.md` for the layout.

## Non-negotiables
- Everything is English: file names, code, comments, tests, docs. German only in a locale file `locales/de.ts` and the few
  files named in `test/guards/english.test.ts`.
- The workspace stays free of a forbidden name (files, text, lockfile, commit messages, authors, branches, history).
  `test/guards/names.test.ts` checks it. Never write the name, not even in a comment or a test; it is built from
  fragments only inside that guard.
- Package boundaries are fixed (`test/guards/boundaries.test.ts`): core packages depend on nothing; rulesets peer-depend
  on `generators` and `story-format` only; the UI module uses the core; proofs of concept use `story-format` and
  `prompt-kit`.
- Core packages share one version. Rulesets, the UI and proofs of concept version on their own.

## Commands
`pnpm test`, `pnpm guard`, `pnpm typecheck`, `pnpm lint`. Regenerate a package's `llms-full.txt` with
`pnpm exec jiti packages/<name>/scripts/llms.ts` after changing its README or docs (a test fails when it is stale).

## Git
Work on `develop`, release from `main`. Conventional Commits: `type(scope): subject`, imperative, lowercase, no trailing
period.


## Project Memory
When architectural decisions are made during conversation (technology choices,
pattern selections, trade-off resolutions), use the `save_decision` MCP tool
to record them. Query past decisions with `query_memory`, then `get_decisions`
for the full record of the ones you need. Relevant decisions are loaded into
context automatically at session start and before file edits; honor them.
Full documentation: `.claude/memory-instructions.md`
