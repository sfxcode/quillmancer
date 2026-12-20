<p align="center"><img src="assets/logo.svg" alt="Quillmancer logo" width="96"></p>

# Quillmancer

**Write tabletop RPG (TTRPG) campaigns with any chat AI.** An open-source TypeScript toolkit for game masters and tool
builders: a JSON story format that turns a chat AI's answer into a checked, importable campaign, generators (dice,
random tables, villages, encounters), prompt building blocks, free rulesets (D&D-compatible SRD 5.2.1 and Ironsworn
oracles) and a Nuxt module with a campaign workshop (idea editor, versions, prompt builder, story viewer). It works with
any game system: a ruleset supplies the names, catalogues and rules. Everything is plain TypeScript, English throughout.

> **Status:** early (0.x). The packages are on npm under `@sfxcode/quillmancer-*`; the core is at 0.7, so a minor release may
> still break.

[Documentation and demos](https://sfxcode.github.io/quillmancer) · [Getting started](https://sfxcode.github.io/quillmancer/guide/getting-started)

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

Package names are `@sfxcode/quillmancer-<name>`. Every package has its own `README.md` and `docs/` folder; the VitePress site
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
