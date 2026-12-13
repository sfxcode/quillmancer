# Extending the story format

The story format is described three times: the checker (`checkDraft`), the JSON schema (`storySchema`) and the text an
AI reads (`describeFormat`). Tables in `packages/story-format/src/format.ts` keep them in step, and
`packages/story-format/test/parity.test.ts` fails when one of them forgets something. This page lists what to touch for
each kind of change.

## A ref key (a key that points to another entry)

1. Add the key to `REF_KEYS` in `format.ts`, under the object it sits in (`rumor`, `conversation`, `encounter`,
   `session`). The checker and the schema read the table, so the key is now checked (`unknownRef`, with the nearest ref
   when there is one) and typed as a ref in the JSON schema.
2. Describe it in the spec text, `describeFormat` in `spec.ts`, with the key written as `"key"`. The parity test looks
   for it.
3. Run `pnpm exec jiti packages/story-format/scripts/llms.ts` and update the golden prompts of the workshop UI with
   `pnpm exec vitest run ui -u` (the spec text is part of them).

A new kind of object that holds refs needs a new owner in `REF_KEYS`, a branch in `draftWith` in the parity test, and a
loop in `check.ts` that calls `checkRefKeys`.

## Text that may mention an entry

Add the key to `MENTION_KEYS` for its object. It is checked for `@[type:key]` mentions (`unknownMention`).

## An entry type, a field or a link role

These belong to a ruleset, not to the core: pass them as options (`types`, `fields`, `roles`, `externalPrefixes`) to
`checkDraft`, `describeFormat` and `storySchema`, usually through the `story` part of a `WorkshopRuleset`. The core only
holds the types every system shares (`CORE_TYPES`), their fields (`CORE_FIELDS`) and the link roles (`CORE_ROLES`).

## A new finding

1. Add the code and its message to `locales/en.ts` and `locales/de.ts` (the types force both).
2. Add a row to the findings table of `packages/story-format/docs/format.md`. A test fails when a code is not
   documented, or documented but unused.
3. Report it with `findings.error(path, code, params)` or `findings.hint(...)` and test the path and the code.

## A generator or a ruleset

A ruleset provides capabilities (`names`, `catalog.items`, `npc.rules`, …) and its generators declare what they need.
Pass the ruleset to `validateRuleset(ruleset, generators, samples)` in its tests: it checks the data, runs every
generator under several seeds (same seed, same result; no `NaN`, no `Math.random`), and checks encounter and npc rules.
See the [generators documentation](/packages/generators/rulesets) for the capabilities.

## Before you push

`pnpm test` runs the unit tests, the parity test, the guards and the conformance tests of every ruleset. Add a
changeset (`pnpm changeset`) for a change to a published package; a change to the checker that makes a draft invalid
that was valid before is a breaking change, so use `minor` while the packages are below 1.0.
