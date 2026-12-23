# Contributing

The repository is a pnpm workspace. Work on `develop`; releases come from `main`.

```sh
pnpm install
pnpm test        # all unit tests and the guards
pnpm guard       # only the workspace guards
pnpm lint
pnpm typecheck
pnpm build       # compile the publishable packages
pnpm check:packages
pnpm docs:dev    # this site, with live reload
pnpm demo:srd:dev  # a demo app (also demo:oracles:dev, demo:fantasy:dev); copy the app's .env.example to .env for an AI
```

## Rules

- **English only.** File names, code, comments, tests and documentation are English. German is allowed only in a
  locale file `locales/de.ts` and in the few files the guard lists.
- **Package boundaries** are fixed; see [How the packages fit](/guide/packages).
- **Generated files.** A package's `llms-full.txt` is generated from its README and docs: after changing them run
  `pnpm exec jiti packages/<name>/scripts/llms.ts` (a test fails when it is stale).
- **Documentation.** Each package keeps its own `README.md` and `docs/` folder. This site copies them
  (`pnpm docs:sync`), so write links relative to the file; do not edit the copies under `docs/packages/`.
- **Changesets.** A change to a published package needs one: `pnpm changeset`. See [Releasing](/guide/releasing).
- **Commits** follow Conventional Commits: `type(scope): subject`.

## Evaluating the prompt

A change to a prompt is a guess until you measure it. `pnpm eval` sends the workshop prompt to a model, reads the answer the
way the workshop does and counts what it took: how many answers are usable on the first try, how many need the correction
request, and which parts of the format go wrong most.

```sh
pnpm eval                                  # plan only: lists the prompts, sends nothing
pnpm eval --yes --model claude-sonnet-5-5  # runs them (needs ANTHROPIC_API_KEY; the calls cost money)
pnpm eval --score fixtures/model-answers/claude-sonnet-5-5 --rulesets srd   # scores saved answers, no call
pnpm eval --report evals/results/<run>.json                                  # prints a finished run again
```

Options: `--rulesets neutral,srd,oracles`, `--locales en,de`, `--variants default,english-format`, `--repeat 3`,
`--max-rounds 3`. A variant changes the prompt in one way so that two runs can be compared; add one in
`scripts/eval/cases.ts`. Results are written to `evals/results/` (not committed). One run is a sample: repeat it a few
times before you trust a difference.

## Browser smoke test

`pnpm test:e2e` starts the playground of `workshop-ui` and drives it in Chrome (Playwright, the Chrome that is installed,
no download). It checks that the page loads without console errors, that a new idea is not reported as changed, and that
the prompt tab builds a prompt. CI runs it on Node 24 and keeps the traces of a failure.
