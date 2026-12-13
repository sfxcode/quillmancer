# rpg-ai

Building blocks for AI-written roleplaying campaigns: a system-neutral story format, a generator engine and a prompt kit,
plus free rulesets, a Nuxt UI module and proofs of concept. Everything is plain TypeScript, English throughout.

> **Status:** work in progress, nothing is published to npm yet.

## Layout

| Folder | Packages | Versioning | Published |
| --- | --- | --- | --- |
| `packages/` | `story-format`, `generators`, `prompt-kit` (the core) | one shared version (the project version) | yes |
| `rulesets/` | `srd`, `oracles` | own version each | yes |
| `ui/` | `workshop-ui` (Nuxt UI module) | own version | yes |
| `pocs/` | `foundry`, `manuscript` | own version each | no (private) |
| `apps/` | Nuxt demo applications, one per ruleset (later) | – | no |
| `docs/` | VitePress documentation: guide, the package READMEs and docs, API reference | – | no |
| `fixtures/` | saved model answers used by the tests | – | no |

Package names are `@sfxcode/rpg-ai-<name>`. Every package has its own `README.md` and `docs/` folder; the VitePress site
collects them (`pnpm docs:sync`) and adds a guide and a generated API reference.

Dependency rules (checked by `pnpm guard`):

- a core package depends on nothing;
- a ruleset lists only `generators` and `story-format` as peer dependencies;
- the UI module may use the core packages;
- a proof of concept may use `story-format` and `prompt-kit`.

## Commands

```sh
pnpm install
pnpm test        # all unit tests and the guards
pnpm guard       # only the workspace guards (names, English only, package boundaries)
pnpm typecheck
pnpm lint
pnpm build           # compile the publishable packages into their dist folders
pnpm check:packages  # pack, publint, are-the-types-wrong and a clean consumer install of the tarballs
pnpm docs:dev         # this documentation site (VitePress), with live reload
pnpm docs:build       # collect the package docs, build the API reference and the site
```

Releases are described in [RELEASING.md](RELEASING.md).

## Licence

MIT for the code. A ruleset may carry the licence of its source text; see its `README.md` and attribution files.
