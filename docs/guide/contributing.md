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
